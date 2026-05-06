<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import {
  calculateFireProgress,
  deriveLifestyles,
  effectiveAnnualPensionForWithdrawal,
} from '../services/fireEngine'
import { accounts, transactions } from '../store/ledger'
import {
  calculatePension,
  type PensionBreakdown,
  type PensionInput,
} from '../services/pensionEngine'
import {
  evaluateFamilyTangPing,
  type FamilyTangPingConfig,
  type FamilyMember as EngineFamilyMember,
} from '../services/tangpingFamilyEngine'
import FireProgressCard from '../components/FireProgressCard.vue'

const form = reactive({
  baseAnnualSpending: 120000,
  annualPension: 36000,
  /**
   * 个人模式下的养老金起领年龄（可选），优先从养老金测算页推导。
   */
  pensionStartAge: null as number | null,
  safeWithdrawalRate: 0.035,
  inflationRate: 0.02,
  currentFireAssets: 300000,
  currentAge: 30,
  targetFireAge: 55,
})

type EngineMemberWithRole = EngineFamilyMember & { isPrimary?: boolean }

const lifestyleMode = ref<'auto' | 'custom'>('auto')
const familyMode = ref<'single' | 'family'>('single')
const familyMembers = ref<EngineMemberWithRole[]>([])

const customLifestyles = reactive({
  lean: 80000,
  standard: 120000,
  fat: 180000,
})

const lifestyles = computed(() => {
  if (lifestyleMode.value === 'auto') {
    return deriveLifestyles(form.baseAnnualSpending)
  }
  return {
    lean: {
      label: 'lean',
      annualSpending: customLifestyles.lean,
    },
    standard: {
      label: 'standard',
      annualSpending: customLifestyles.standard,
    },
    fat: {
      label: 'fat',
      annualSpending: customLifestyles.fat,
    },
  }
})

const STORAGE_KEY = 'tangping_fire_profile_v1'
const FAMILY_STORAGE_KEY = 'tangping_family_members_v1'

const hasFamilyMembers = computed(() => familyMembers.value.length > 0)

const totalNetWorth = computed(() =>
  accounts.value.filter((a) => a.isActive).reduce((sum, a) => sum + a.balance, 0),
)

const ledgerDerivedAnnualSpending = computed(() => {
  if (!transactions.value.length) return 0
  const byMonth = new Map<string, number>()
  for (const tx of transactions.value) {
    if (tx.type !== 'expense') continue
    const ym = tx.occurredAt.slice(0, 7) || '未知'
    byMonth.set(ym, (byMonth.get(ym) ?? 0) + tx.amount)
  }
  const months = Array.from(byMonth.values())
  if (!months.length) return 0
  const avgMonthly = months.reduce((sum, v) => sum + v, 0) / months.length
  return avgMonthly * 12
})

const pensionFromProfile = computed(() => {
  if (typeof window === 'undefined') return { annual: 0, retireAge: null as number | null }
  try {
    const raw = window.localStorage.getItem('tangping_pension_profile_v1')
    if (!raw) return { annual: 0, retireAge: null }
    const saved = JSON.parse(raw) as PensionInput
    const breakdown: PensionBreakdown = calculatePension(saved)
    // 使用折算为今日购买力的金额，更贴近真实体感
    return {
      annual: breakdown.realPensionMonthly * 12,
      retireAge: saved.retireAge ?? null,
    }
  } catch {
    return { annual: 0, retireAge: null }
  }
})

const familyAnnualPension = computed(() => {
  if (familyMode.value !== 'family' || !familyMembers.value.length) return 0
  return familyMembers.value.reduce((sum, m) => sum + Math.max(0, m.annualPension), 0)
})

const effectiveAnnualPension = computed(() => {
  if (familyMode.value === 'family' && familyAnnualPension.value > 0) {
    return familyAnnualPension.value
  }
  return form.annualPension
})

function loadFromStorage() {
  if (typeof window === 'undefined') return
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const saved = JSON.parse(raw) as Partial<typeof form>
    Object.assign(form, saved)
  } catch {
    // ignore
  }
}

function persistToStorage() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(form))
  } catch {
    // ignore
  }
}

function loadFamilyMembers() {
  if (typeof window === 'undefined') return
  try {
    const raw = window.localStorage.getItem(FAMILY_STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as { members?: EngineMemberWithRole[] }
    if (Array.isArray(parsed.members)) {
      familyMembers.value = parsed.members
      if (parsed.members.length) {
        familyMode.value = 'family'
      } else {
        familyMode.value = 'single'
      }
    }
  } catch {
    // ignore
  }
}

watch(
  () => ({ ...form }),
  () => {
    persistToStorage()
  },
  { deep: true },
)

onMounted(() => {
  loadFromStorage()
  loadFamilyMembers()
  const annualFromLedger = ledgerDerivedAnnualSpending.value
  if (annualFromLedger > 0 && (!form.baseAnnualSpending || form.baseAnnualSpending <= 0)) {
    form.baseAnnualSpending = Math.round(annualFromLedger)
  }
  const netWorth = totalNetWorth.value
  if (netWorth > 0 && (!form.currentFireAssets || form.currentFireAssets <= 0)) {
    form.currentFireAssets = Math.round(netWorth)
  }
  const pension = pensionFromProfile.value
  if (pension.annual > 0 && (!form.annualPension || form.annualPension <= 0)) {
    form.annualPension = Math.round(pension.annual)
  }
  if (pension.retireAge != null && (form.pensionStartAge == null || form.pensionStartAge <= 0)) {
    form.pensionStartAge = pension.retireAge
  }
})

const effectivePensionStartAge = computed(() => {
  if (familyMode.value === 'family' && familyMembers.value.length) {
    const ages = familyMembers.value
      .map((m) => m.plannedPensionStartAge)
      .filter((v) => typeof v === 'number' && Number.isFinite(v)) as number[]
    if (ages.length) {
      return Math.min(...ages)
    }
  }
  if (form.pensionStartAge != null && form.pensionStartAge > 0) {
    return form.pensionStartAge
  }
  const fromProfile = pensionFromProfile.value.retireAge
  if (fromProfile != null && fromProfile > 0) return fromProfile
  return form.targetFireAge
})

const effectiveCurrentAge = computed(() => {
  if (familyMode.value === 'family' && familyMembers.value.length) {
    const ages = familyMembers.value
      .map((m) => m.currentAge)
      .filter((v) => typeof v === 'number' && Number.isFinite(v)) as number[]
    if (ages.length) {
      return Math.min(...ages)
    }
  }
  return form.currentAge
})

const effectiveTargetFireAge = computed(() => {
  if (familyMode.value === 'family' && familyMembers.value.length) {
    const source =
      familyMembers.value.some((m) => m.isPrimary) &&
      familyMembers.value.filter((m) => m.isPrimary).length > 0
        ? familyMembers.value.filter((m) => m.isPrimary)
        : familyMembers.value
    const targets = source
      .map((m) => m.plannedFireAge)
      .filter((v) => typeof v === 'number' && Number.isFinite(v)) as number[]
    if (targets.length) {
      return Math.min(...targets)
    }
  }
  return form.targetFireAge
})

/** 与 fireEngine 一致，供各档「目标本金」卡片使用（起领年龄晚于躺平年龄时不扣养老金） */
const pensionForWithdrawalOnCards = computed(() =>
  effectiveAnnualPensionForWithdrawal(
    effectiveAnnualPension.value,
    effectivePensionStartAge.value,
    effectiveTargetFireAge.value,
  ),
)

const fireProgress = computed(() =>
  calculateFireProgress({
    baseAnnualSpending: form.baseAnnualSpending,
    annualPension: effectiveAnnualPension.value,
    pensionStartAge: effectivePensionStartAge.value,
    safeWithdrawalRate: form.safeWithdrawalRate,
    inflationRate: form.inflationRate,
    currentFireAssets: form.currentFireAssets,
    currentAge: effectiveCurrentAge.value,
    targetFireAge: effectiveTargetFireAge.value,
  }),
)

const yearsToTarget = computed(() =>
  Math.max(0, fireProgress.value.yearsToTarget),
)

const lifestyleText = computed(() => {
  const p = fireProgress.value.progress
  if (p >= 1) return '你已经具备标准档躺平条件，更多取决于你的选择与生活方式。'
  if (p >= 0.7) {
    return `再坚持大约 ${yearsToTarget.value.toFixed(0)} 年，维持当前储蓄节奏，就有机会达到标准档躺平。`
  }
  if (p >= 0.4) {
    return `你已经在通往躺平的路上，继续提高储蓄率或优化支出结构，可以显著缩短达成时间。`
  }
  return '目前距离躺平还有不小差距，可以先聚焦减少不必要支出和建立稳定的长期储蓄计划。'
})

const familyResult = computed(() => {
  let members: EngineMemberWithRole[]
  let mode: FamilyTangPingConfig['mode'] = 'all'
  let primaryIds: string[] | undefined

  if (familyMode.value === 'family' && familyMembers.value.length) {
    members = familyMembers.value
    const primaries = members.filter((m) => m.isPrimary)
    if (primaries.length) {
      mode = 'primaryOnly'
      primaryIds = primaries.map((m) => m.id)
    }
  } else {
    members = [
      {
        id: 'me',
        name: '我',
        currentAge: form.currentAge,
        plannedFireAge: form.targetFireAge,
        plannedPensionStartAge: form.targetFireAge,
        annualWorkIncome: 0,
        annualPension: form.annualPension,
      },
    ]
  }

  const cfg: FamilyTangPingConfig = {
    members,
    currentAssets: form.currentFireAssets,
    baseAnnualSpending: form.baseAnnualSpending,
    inflationRate: form.inflationRate,
    investmentReturnRate: 0.04,
    mode,
    primaryMemberIds: primaryIds,
    maxAge: 100,
  }
  return evaluateFamilyTangPing(cfg)
})
</script>

<template>
  <div class="fire-root">
    <section class="card">
      <header class="card-header">
        <div>
          <h2>躺平资金测算</h2>
          <p class="subtitle">
            基于年生活支出、养老金与安全提取率，估算达到躺平所需的本金与进度。
          </p>
        </div>
      </header>

      <div class="content">
        <form class="left" @submit.prevent>
          <h3>参数设置</h3>

          <div class="form-row two-cols" v-if="!hasFamilyMembers">
            <label>
              当前年龄
              <input v-model.number="form.currentAge" min="18" max="70" type="number" />
            </label>
            <label>
              目标躺平年龄
              <input v-model.number="form.targetFireAge" min="30" max="80" type="number" />
            </label>
          </div>

          <div class="form-row">
            <label>
              标准档年生活支出（¥，以今日币值计）
              <input
                v-model.number="form.baseAnnualSpending"
                min="0"
                step="1000"
                type="number"
              />
            </label>
          </div>

          <div v-if="!hasFamilyMembers">
            <div class="form-row">
              <label>
                预计每年可领取养老金（¥，名义，单人）
                <input
                  v-model.number="form.annualPension"
                  min="0"
                  step="1000"
                  type="number"
                />
              </label>
            </div>
            <div class="form-row two-cols">
              <label>
                养老金起领年龄（单人，可选）
                <input
                  v-model.number="form.pensionStartAge"
                  min="0"
                  max="100"
                  type="number"
                  placeholder="默认等于养老金页的退休年龄"
                />
              </label>
            </div>
          </div>
          <p v-if="familyMode === 'family' && familyAnnualPension" class="hint inline-hint">
            当前家庭总养老金约 ¥{{ familyAnnualPension.toFixed(0) }}/年（来自设置页成员配置）。
          </p>

          <div class="form-row two-cols">
            <label>
              安全提取率
              <div class="inline-input">
                <input
                  v-model.number="form.safeWithdrawalRate"
                  min="0.02"
                  max="0.05"
                  step="0.0025"
                  type="number"
                />
                <span class="suffix">%</span>
              </div>
              <span class="help-text">常见区间为 3%–4%，越高意味着更激进的假设。</span>
            </label>
            <label>
              年通胀假设
              <div class="inline-input">
                <select v-model.number="form.inflationRate">
                  <option :value="0.015">1.5%</option>
                  <option :value="0.02">2.0%</option>
                  <option :value="0.025">2.5%</option>
                  <option :value="0.03">3.0%</option>
                </select>
              </div>
            </label>
          </div>

          <div class="form-row">
            <label>
              当前可用于 FIRE 的资产（¥）
              <input
                v-model.number="form.currentFireAssets"
                min="0"
                step="10000"
                type="number"
              />
            </label>
          </div>

          <div class="form-row mode-toggle" v-if="!hasFamilyMembers">
            <span>计算范围</span>
            <div class="segmented">
              <button
                type="button"
                :class="{ active: familyMode === 'single' }"
                @click="familyMode = 'single'"
              >
                只看自己
              </button>
              <button
                type="button"
                :class="{ active: familyMode === 'family' }"
                @click="familyMode = 'family'"
              >
                家庭（含主力）
              </button>
            </div>
          </div>

          <div class="form-row mode-toggle" v-else>
            <span>计算范围</span>
            <div class="segmented">
              <button type="button" class="active" disabled>
                家庭（含主力，已根据设置自动启用）
              </button>
            </div>
          </div>

          <div class="form-row mode-toggle">
            <span>生活档位</span>
            <div class="segmented">
              <button
                type="button"
                :class="{ active: lifestyleMode === 'auto' }"
                @click="lifestyleMode = 'auto'"
              >
                自动（按标准档推导）
              </button>
              <button
                type="button"
                :class="{ active: lifestyleMode === 'custom' }"
                @click="lifestyleMode = 'custom'"
              >
                自定义三档
              </button>
            </div>
          </div>

          <div v-if="lifestyleMode === 'custom'" class="form-row three-cols">
            <label>
              精简档年支出
              <input
                v-model.number="customLifestyles.lean"
                min="0"
                step="1000"
                type="number"
              />
            </label>
            <label>
              标准档年支出
              <input
                v-model.number="customLifestyles.standard"
                min="0"
                step="1000"
                type="number"
              />
            </label>
            <label>
              富足档年支出
              <input
                v-model.number="customLifestyles.fat"
                min="0"
                step="1000"
                type="number"
              />
            </label>
          </div>
        </form>

        <section class="right">
          <h3>躺平进度</h3>
          <p class="hint">
            以标准档生活为默认目标，可对比精简/富足档的所需本金与进度差异。
          </p>

          <div class="cards">
            <FireProgressCard
              label="lean"
              :annual-spending="lifestyles.lean.annualSpending"
              :annual-pension="pensionForWithdrawalOnCards"
              :safe-withdrawal-rate="form.safeWithdrawalRate"
              :current-assets="fireProgress.currentAssets"
              :years-to-target="fireProgress.yearsToTarget"
            />
            <FireProgressCard
              label="standard"
              :annual-spending="lifestyles.standard.annualSpending"
              :annual-pension="pensionForWithdrawalOnCards"
              :safe-withdrawal-rate="form.safeWithdrawalRate"
              :current-assets="fireProgress.currentAssets"
              :years-to-target="fireProgress.yearsToTarget"
            />
            <FireProgressCard
              label="fat"
              :annual-spending="lifestyles.fat.annualSpending"
              :annual-pension="pensionForWithdrawalOnCards"
              :safe-withdrawal-rate="form.safeWithdrawalRate"
              :current-assets="fireProgress.currentAssets"
              :years-to-target="fireProgress.yearsToTarget"
            />
          </div>

          <div class="summary">
            <div class="summary-line">
              <span>距离目标年龄</span>
              <span>{{ yearsToTarget.toFixed(0) }} 年</span>
            </div>
            <div class="summary-line">
              <span>为在目标年龄前达成所需建议月储蓄</span>
              <span>
                ¥{{ fireProgress.requiredMonthlySaving.toLocaleString('zh-CN', { maximumFractionDigits: 0 }) }}
              </span>
            </div>
            <p class="hint hint--formula">
              公式：
              （标准档目标本金
              ¥{{ fireProgress.targetPrincipal.toLocaleString('zh-CN', { maximumFractionDigits: 0 }) }}
              − 当前资产
              ¥{{ fireProgress.currentAssets.toLocaleString('zh-CN', { maximumFractionDigits: 0 }) }}）÷（距离目标年龄
              {{ yearsToTarget.toFixed(0) }} 年 × 12 个月）≈ 建议月储蓄。
            </p>
            <div class="summary-line">
              <span>简单家庭现金流模拟</span>
              <span v-if="familyResult.canEverFire">
                最早可在约 {{ familyResult.earliestFireStartAge ?? form.targetFireAge }} 岁长期躺平
              </span>
              <span v-else>
                按当前假设，长期完全躺平会在约
                {{ familyResult.depletionAgeIfFireAtEarliest ?? form.targetFireAge }} 岁前耗尽资产
              </span>
            </div>
          </div>

          <div class="text-feedback">
            {{ lifestyleText }}
          </div>
        </section>
      </div>
    </section>
  </div>
</template>

<style scoped>
.fire-root {
  display: flex;
  height: 100%;
}

.card {
  flex: 1;
  border-radius: 18px;
  padding: 18px 20px 16px;
  background: radial-gradient(circle at top left, rgba(30, 64, 175, 0.9), rgba(15, 23, 42, 0.96));
  box-shadow:
    0 18px 45px rgba(15, 23, 42, 0.9),
    0 0 0 1px rgba(148, 163, 184, 0.25);
  display: flex;
  flex-direction: column;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 12px;
  margin-bottom: 12px;
}

.subtitle {
  margin: 0;
  font-size: 12px;
  color: #c7d2fe;
}

.content {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 4fr);
  gap: 16px;
  flex: 1;
  min-height: 0;
}

.left {
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.96);
  border: 1px solid rgba(55, 65, 81, 0.9);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
}

.left h3 {
  margin: 0 0 10px;
  font-size: 14px;
}

.form-row {
  display: flex;
  margin-bottom: 8px;
}

.two-cols {
  gap: 10px;
}

.three-cols {
  flex-direction: column;
  gap: 6px;
}

.form-row label {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
}

input,
select {
  border-radius: 8px;
  border: 1px solid rgba(75, 85, 99, 0.9);
  background: rgba(15, 23, 42, 0.96);
  padding: 6px 8px;
  color: #e5e7eb;
  font-size: 12px;
}

input:focus,
select:focus {
  outline: none;
  border-color: #22c55e;
  box-shadow: 0 0 0 1px rgba(34, 197, 94, 0.7);
}

.inline-input {
  display: flex;
  align-items: center;
  gap: 4px;
}

.suffix {
  font-size: 12px;
  color: #9ca3af;
}

.help-text {
  font-size: 11px;
  color: #9ca3af;
}

.mode-toggle {
  align-items: center;
  justify-content: space-between;
}

.segmented {
  display: inline-flex;
  border-radius: 999px;
  padding: 2px;
  background: rgba(15, 23, 42, 0.9);
  box-shadow: 0 0 0 1px rgba(75, 85, 99, 0.9);
}

.segmented button {
  border: none;
  background: transparent;
  color: #9ca3af;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11px;
  cursor: pointer;
}

.segmented button.active {
  background: linear-gradient(135deg, #22c55e, #4ade80);
  color: #022c22;
  font-weight: 600;
}

.right {
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.96);
  border: 1px solid rgba(55, 65, 81, 0.9);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
}

.right h3 {
  margin: 0 0 6px;
  font-size: 14px;
}

.hint {
  margin: 0 0 10px;
  font-size: 11px;
  color: #9ca3af;
}

.hint--formula {
  margin-top: 4px;
  font-size: 10px;
  color: #6b7280;
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
  margin-bottom: 10px;
}

.summary {
  margin-top: 4px;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.9);
  border: 1px dashed rgba(148, 163, 184, 0.6);
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
}

.summary-line {
  display: flex;
  justify-content: space-between;
}

.text-feedback {
  margin-top: 6px;
  font-size: 12px;
  color: #e5e7eb;
}
</style>

