export interface PensionInput {
  city: string
  /**
   * 已缴费年限（年）
   */
  contributionYearsSoFar: number
  /**
   * 未来缴费计划：
   * - 'stop'：立即停止缴费
   * - 'extraYears'：再缴若干年
   * - 'untilRetire'：持续缴到退休年龄（默认）
   */
  contributionPlan?: 'stop' | 'extraYears' | 'untilRetire'
  /**
   * 当 contributionPlan 为 'extraYears' 时，再缴费的年数
   */
  extraContributionYears?: number
  /**
   * 当前月缴费基数（以当前币值计）
   */
  baseSalary: number
  retireAge: number
  currentAge: number
  /**
   * 预期年通胀率，例如 0.03 表示 3%
   */
  inflationRate?: number
  /**
   * 当前社平工资（用户可选输入，不填则按城市默认基准 + 增长率推算）
   */
  socialAvgSalaryNow?: number
  /**
   * 社平工资年增长率，例如 0.05 表示 5%
   */
  socialAvgSalaryGrowth?: number
  /**
   * 个人账户记账利率（年），例如 0.06 表示 6%
   */
  accountInterestRate?: number
  /**
   * 已知的个人账户累计余额（元）。如提供则直接使用，否则按 8% 缴费 + 记账利率推算。
   */
  personalAccountBalance?: number
}

export interface PensionBreakdown {
  basicPensionMonthly: number
  personalAccountPensionMonthly: number
  totalPensionMonthly: number
  /**
   * 按今日购买力折算后的月养老金
   */
  realPensionMonthly: number
  /**
   * 退休时个人账户累计余额（元）
   */
  personalAccountBalance: number
}

/**
 * 一个更贴近社保结构但仍然可解释的养老金估算引擎（简化版）。
 *
 * - 基础养老金：[(社平工资_退休时 + 指数化工资) / 2] × 缴费年限 × 1%
 *   这里用当前缴费基数近似指数化工资。
 * - 个人账户养老金：个人账户余额 ÷ 计发月数（随退休年龄变化）
 * - 个人账户余额：可直接传入，或按 8% 缴费 + 记账利率年金终值推算。
 */
export function calculatePension(input: PensionInput): PensionBreakdown {
  const base = Math.max(0, input.baseSalary)
  const retireAge = Math.max(0, input.retireAge)
  const currentAge = Math.max(0, input.currentAge)
  const yearsToRetire = Math.max(0, retireAge - currentAge)

  const inflation = input.inflationRate ?? 0.03
  const socialBase = input.socialAvgSalaryNow ?? 14000
  const socialGrowth = input.socialAvgSalaryGrowth ?? 0.05
  const accountInterestRate = input.accountInterestRate ?? 0.06

  const socialAvgSalaryAtRetire = socialBase * Math.pow(1 + socialGrowth, yearsToRetire)

  const paidYears = Math.max(0, input.contributionYearsSoFar ?? 0)
  const plan = input.contributionPlan ?? 'untilRetire'
  let effectiveYears = paidYears
  if (plan === 'extraYears') {
    const extra = Math.max(0, input.extraContributionYears ?? 0)
    effectiveYears = paidYears + extra
  } else if (plan === 'untilRetire') {
    effectiveYears = paidYears + yearsToRetire
  }

  const indexedAvgSalary = base
  const basicPensionMonthly = ((socialAvgSalaryAtRetire + indexedAvgSalary) / 2) * effectiveYears * 0.01

  let personalAccountBalance: number
  if (input.personalAccountBalance != null) {
    personalAccountBalance = Math.max(0, input.personalAccountBalance)
  } else {
    const annualContribution = base * 0.08 * 12
    if (accountInterestRate > 0 && effectiveYears > 0) {
      personalAccountBalance =
        annualContribution * ((Math.pow(1 + accountInterestRate, effectiveYears) - 1) / accountInterestRate)
    } else {
      personalAccountBalance = annualContribution * effectiveYears
    }
  }

  const ageToDivisor: Record<number, number> = {
    55: 170,
    56: 164,
    57: 158,
    58: 152,
    59: 145,
    60: 139,
    61: 132,
    62: 125,
    63: 117,
    64: 109,
    65: 101,
    66: 93,
    67: 84,
    68: 75,
    69: 65,
    70: 56,
  }
  let divisor: number
  if (retireAge in ageToDivisor) {
    divisor = ageToDivisor[retireAge as keyof typeof ageToDivisor]!
  } else if (retireAge < 55) {
    divisor = ageToDivisor[55]!
  } else {
    divisor = ageToDivisor[70]!
  }
  const personalAccountPensionMonthly = divisor > 0 ? personalAccountBalance / divisor : 0

  const totalPensionMonthly = basicPensionMonthly + personalAccountPensionMonthly
  const realPensionMonthly =
    yearsToRetire > 0 ? totalPensionMonthly / Math.pow(1 + inflation, yearsToRetire) : totalPensionMonthly

  return {
    basicPensionMonthly: Number(basicPensionMonthly.toFixed(2)),
    personalAccountPensionMonthly: Number(personalAccountPensionMonthly.toFixed(2)),
    totalPensionMonthly: Number(totalPensionMonthly.toFixed(2)),
    realPensionMonthly: Number(realPensionMonthly.toFixed(2)),
    personalAccountBalance: Number(personalAccountBalance.toFixed(2)),
  }
}

