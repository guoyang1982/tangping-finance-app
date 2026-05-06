export type WorkStatus = 'working' | 'semiRetired' | 'retired'

export interface FamilyMember {
  id: string
  name: string
  currentAge: number
  plannedFireAge: number
  plannedPensionStartAge: number
  /**
   * 当前或平均全职工作收入（年）
   */
  annualWorkIncome: number
  /**
   * 养老金（以今日购买力计，年），可由 pensionEngine 折算后写入
   */
  annualPension: number
  /**
   * 在家庭总支出中的大致分摊比例，用于未来做更细的支出分配（当前模拟按家庭总支出统一处理，可选字段）
   */
  expenseShare?: number
}

export interface FamilyTangPingConfig {
  members: FamilyMember[]
  /**
   * 家庭当前可用于躺平的资产总额
   */
  currentAssets: number
  /**
   * 家庭当前平均年支出（以今日购买力计，通常来自历史记账）
   */
  baseAnnualSpending: number
  /**
   * 年通胀率假设（例如 0.02）
   */
  inflationRate: number
  /**
   * 投资年化收益率假设（名义），简单模型下可以与通胀分离
   */
  investmentReturnRate: number
  /**
   * 家庭躺平判定模式
   * - all: 所有成员都不再工作还能撑住
   * - primaryOnly: 只要主力成员可以停工即可（primaryMemberIds 需要同时提供）
   */
  mode: 'all' | 'primaryOnly'
  /**
   * 主力成员 id 列表，仅在 mode === 'primaryOnly' 时使用
   */
  primaryMemberIds?: string[]
  /**
   * 用于模拟的最大年龄上限（防止无限循环），例如 100 岁
   */
  maxAge?: number
}

export interface YearlySnapshot {
  yearIndex: number
  calendarAgeByMember: Record<string, number>
  totalIncome: number
  totalSpending: number
  assetsEndOfYear: number
}

export interface FamilyTangPingResult {
  /**
   * 是否存在一个年龄点，满足判定模式下「可以停止工作且资产不会在寿命内耗尽」
   */
  canEverFire: boolean
  /**
   * 在满足条件的情况下，最早的家庭躺平起始年龄（按家庭成员中最小年龄计）
   */
  earliestFireStartAge?: number
  /**
   * 在选择 earliestFireStartAge 躺平后，资产耗尽时家庭中最小年龄（若从不耗尽则为 undefined）
   */
  depletionAgeIfFireAtEarliest?: number
  /**
   * 按年滚动的模拟快照，便于在 UI 中画图或调试
   */
  timeline: YearlySnapshot[]
}

function getMemberWorkStatusAtAge(member: FamilyMember, age: number): WorkStatus {
  if (age >= member.plannedFireAge) return 'retired'
  return 'working'
}

function isFamilyInFireMode(
  cfg: FamilyTangPingConfig,
  agesByMember: Record<string, number>,
): boolean {
  if (cfg.mode === 'all') {
    return cfg.members.every((m) => {
      const age = agesByMember[m.id]
      if (age == null) return false
      return age >= m.plannedFireAge
    })
  }
  const primaryIds = cfg.primaryMemberIds ?? []
  if (!primaryIds.length) return false
  return primaryIds.every((id) => {
    const m = cfg.members.find((x) => x.id === id)
    if (!m) return false
    const age = agesByMember[id]
    if (age == null) return false
    return age >= m.plannedFireAge
  })
}

function simulateFromAge(
  cfg: FamilyTangPingConfig,
  startAgesByMember: Record<string, number>,
): { timeline: YearlySnapshot[]; depletionAge?: number } {
  const maxAge = cfg.maxAge ?? 100
  let assets = cfg.currentAssets
  const timeline: YearlySnapshot[] = []

  // 简化假设：家庭总支出按通胀率逐年增长
  let annualSpending = cfg.baseAnnualSpending

  for (let year = 0; year < maxAge; year++) {
    const ages: Record<string, number> = {}
    let totalIncome = 0

    for (const m of cfg.members) {
      const baseAge = startAgesByMember[m.id]
      const age = (baseAge ?? m.currentAge) + year
      ages[m.id] = age

      const workStatus = getMemberWorkStatusAtAge(m, age)
      if (workStatus === 'working') {
        totalIncome += Math.max(0, m.annualWorkIncome)
      }
      if (age >= m.plannedPensionStartAge) {
        totalIncome += Math.max(0, m.annualPension)
      }
    }

    const totalSpending = annualSpending
    const investmentReturn = Math.max(0, assets) * cfg.investmentReturnRate
    const netChange = investmentReturn + totalIncome - totalSpending
    assets += netChange

    timeline.push({
      yearIndex: year,
      calendarAgeByMember: ages,
      totalIncome,
      totalSpending,
      assetsEndOfYear: assets,
    })

    if (assets <= 0) {
      const minAge = Math.min(...Object.values(ages))
      return { timeline, depletionAge: minAge }
    }

    annualSpending *= 1 + cfg.inflationRate
  }

  return { timeline, depletionAge: undefined }
}

export function evaluateFamilyTangPing(cfg: FamilyTangPingConfig): FamilyTangPingResult {
  if (!cfg.members.length) {
    return {
      canEverFire: false,
      timeline: [],
    }
  }

  const baseAges: Record<string, number> = {}
  for (const m of cfg.members) {
    baseAges[m.id] = m.currentAge
  }

  const minCurrentAge = Math.min(...cfg.members.map((m) => m.currentAge))
  const candidateStartAges = new Set<number>()
  candidateStartAges.add(minCurrentAge)
  for (const m of cfg.members) {
    candidateStartAges.add(m.plannedFireAge)
  }

  const sortedCandidates = Array.from(candidateStartAges).sort((a, b) => a - b)

  let chosenStartAge: number | undefined
  let chosenTimeline: YearlySnapshot[] = []
  let chosenDepletionAge: number | undefined

  for (const startAge of sortedCandidates) {
    const agesAtStart: Record<string, number> = {}
    for (const m of cfg.members) {
      const delta = startAge - minCurrentAge
      agesAtStart[m.id] = m.currentAge + delta
    }

    if (!isFamilyInFireMode(cfg, agesAtStart)) {
      continue
    }

    const { timeline, depletionAge } = simulateFromAge(cfg, agesAtStart)

    if (depletionAge === undefined) {
      chosenStartAge = startAge
      chosenTimeline = timeline
      chosenDepletionAge = undefined
      break
    }

    if (chosenStartAge === undefined) {
      chosenStartAge = startAge
      chosenTimeline = timeline
      chosenDepletionAge = depletionAge
    }
  }

  if (chosenStartAge === undefined) {
    const { timeline } = simulateFromAge(cfg, baseAges)
    return {
      canEverFire: false,
      timeline,
    }
  }

  return {
    canEverFire: chosenDepletionAge === undefined,
    earliestFireStartAge: chosenStartAge,
    depletionAgeIfFireAtEarliest: chosenDepletionAge,
    timeline: chosenTimeline,
  }
}

