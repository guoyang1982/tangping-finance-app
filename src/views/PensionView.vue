<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { calculatePension, type PensionInput, type PensionBreakdown } from '../services/pensionEngine'

const cityOptions: Array<{ label: string; value: string; defaultSocialAvgSalary: number }> = [
  { label: '北京', value: '北京', defaultSocialAvgSalary: 14000 },
  { label: '上海', value: '上海', defaultSocialAvgSalary: 13800 },
  { label: '深圳', value: '深圳', defaultSocialAvgSalary: 13500 },
  { label: '广州', value: '广州', defaultSocialAvgSalary: 12000 },
]

const form = reactive<PensionInput>({
  city: '上海',
  contributionYearsSoFar: 10,
  contributionPlan: 'untilRetire',
  extraContributionYears: 5,
  baseSalary: 12000,
  retireAge: 60,
  currentAge: 30,
  inflationRate: 0.03,
  socialAvgSalaryNow: 13800,
  socialAvgSalaryGrowth: 0.05,
  accountInterestRate: 0.06,
  personalAccountBalance: undefined,
})

const submitted = reactive({
  hasSubmitted: false,
})

const STORAGE_KEY = 'tangping_pension_profile_v1'

function loadFromStorage() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const saved = JSON.parse(raw) as PensionInput
    Object.assign(form, saved)
    submitted.hasSubmitted = true
  } catch {
    // ignore corrupted storage
  }
}

function persistToStorage(value: PensionInput) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  } catch {
    // ignore quota errors
  }
}

const breakdown = computed<PensionBreakdown | null>(() => {
  try {
    if (!submitted.hasSubmitted) return null
    return calculatePension(form)
  } catch {
    return null
  }
})

watch(
  () => form.city,
  (nextCity) => {
    const found = cityOptions.find((c) => c.value === nextCity)
    if (found) {
      form.socialAvgSalaryNow = found.defaultSocialAvgSalary
    }
  },
  { immediate: true },
)

function onSubmit() {
  const safeYears = Math.max(0, form.contributionYearsSoFar)
  const safeBase = Math.max(0, form.baseSalary)
  if (!form.city.trim() || !safeYears || !safeBase) return
  submitted.hasSubmitted = true
  persistToStorage({ ...form })
}

function onReset() {
  submitted.hasSubmitted = false
  loadFromStorage()
}

loadFromStorage()
</script>

<template>
  <div class="pension-root">
    <section class="card">
      <header class="card-header">
        <div>
          <h2>养老金测算</h2>
          <p class="subtitle">
            根据城市、缴费年限和缴费基数，估算退休后每月可领取的养老金，并折算为今日购买力。
          </p>
        </div>
      </header>

      <div class="content">
        <form class="left" @submit.prevent="onSubmit">
          <h3>参数设置</h3>
          <div class="form-row">
            <label>
              城市
              <select v-model="form.city">
                <option
                  v-for="city in cityOptions"
                  :key="city.value"
                  :value="city.value"
                >
                  {{ city.label }}
                </option>
              </select>
            </label>
          </div>
          <div class="form-row two-cols">
            <label>
              已缴费年限（年）
              <input v-model.number="form.contributionYearsSoFar" min="0" type="number" />
            </label>
            <label>
              月缴费基数（¥）
              <input v-model.number="form.baseSalary" min="0" step="100" type="number" />
            </label>
          </div>

          <div class="form-row">
            <label>
              未来缴费计划
              <select v-model="form.contributionPlan">
                <option value="untilRetire">持续缴到退休</option>
                <option value="extraYears">再缴若干年后停止</option>
                <option value="stop">立即停止缴费</option>
              </select>
            </label>
          </div>

          <div v-if="form.contributionPlan === 'extraYears'" class="form-row">
            <label>
              再缴费年数
              <input v-model.number="form.extraContributionYears" min="0" type="number" />
            </label>
          </div>
          <div class="form-row two-cols">
            <label>
              当前年龄
              <input v-model.number="form.currentAge" min="16" max="70" type="number" />
            </label>
            <label>
              预计退休年龄
              <input v-model.number="form.retireAge" min="40" max="75" type="number" />
            </label>
          </div>
          <div class="form-row">
            <label>
              年通胀率假设
              <div class="inline-input">
                <input
                  v-model.number="form.inflationRate"
                  min="0"
                  max="0.08"
                  step="0.005"
                  type="number"
                />
                <span class="suffix">%</span>
              </div>
            </label>
          </div>

          <div class="form-row two-cols">
            <label>
              当前社平工资（可选）
              <input
                v-model.number="form.socialAvgSalaryNow"
                min="0"
                step="100"
                type="number"
                placeholder="例如：14000"
              />
            </label>
            <label>
              社平工资年增长率
              <div class="inline-input">
                <input
                  v-model.number="form.socialAvgSalaryGrowth"
                  min="0"
                  max="0.1"
                  step="0.005"
                  type="number"
                />
                <span class="suffix">%</span>
              </div>
            </label>
          </div>

          <div class="form-row">
            <label>
              个人账户余额（可选，元）
              <input
                v-model.number="form.personalAccountBalance"
                min="0"
                step="1000"
                type="number"
                placeholder="如已知可填写，例如：430000"
              />
            </label>
          </div>

          <div class="form-actions">
            <button class="btn-secondary" type="button" @click="onReset">
              重置为上次测算
            </button>
            <button class="btn-primary" type="submit">
              重新测算
            </button>
          </div>
        </form>

        <section class="right">
          <h3>测算结果</h3>
          <p class="hint">
            结果为简化模型，仅用于个人规划参考，实际金额以社保机构计算为准。
          </p>

          <div v-if="breakdown" class="results-grid">
            <div class="result-card">
              <div class="label">基础养老金（月）</div>
              <div class="value">
                ¥{{ breakdown.basicPensionMonthly.toFixed(0) }}
              </div>
            </div>
            <div class="result-card">
              <div class="label">个人账户养老金（月）</div>
              <div class="value">
                ¥{{ breakdown.personalAccountPensionMonthly.toFixed(0) }}
              </div>
            </div>
            <div class="result-card highlight">
              <div class="label">合计养老金（月，名义）</div>
              <div class="value">
                ¥{{ breakdown.totalPensionMonthly.toFixed(0) }}
              </div>
            </div>
            <div class="result-card highlight subtle">
              <div class="label">折算为今日购买力（月）</div>
              <div class="value">
                ¥{{ breakdown.realPensionMonthly.toFixed(0) }}
              </div>
              <div class="meta">
                假设年通胀 {{ ((form.inflationRate ?? 0.03) * 100).toFixed(1) }}%，
                距离退休约 {{ Math.max(0, form.retireAge - form.currentAge) }} 年。
              </div>
            </div>
          </div>

          <div v-else class="empty-state">
            <p>请在左侧填写完整信息后，点击「重新测算」查看结果。</p>
          </div>
        </section>
      </div>
    </section>
  </div>
</template>

<style scoped>
.pension-root {
  display: flex;
  height: 100%;
}

.card {
  flex: 1;
  border-radius: 18px;
  padding: 18px 20px 16px;
  background: radial-gradient(circle at top left, rgba(31, 41, 55, 0.85), rgba(15, 23, 42, 0.9));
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
  color: #9ca3af;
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
  background: rgba(15, 23, 42, 0.95);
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

.form-row label {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
}

input {
  border-radius: 8px;
  border: 1px solid rgba(75, 85, 99, 0.9);
  background: rgba(15, 23, 42, 0.95);
  padding: 6px 8px;
  color: #e5e7eb;
  font-size: 12px;
}

input:focus {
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

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}

.btn-primary {
  border-radius: 999px;
  border: none;
  background: linear-gradient(135deg, #22c55e, #16a34a);
  color: #022c22;
  font-size: 12px;
  padding: 6px 14px;
  cursor: pointer;
}

.btn-secondary {
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.7);
  background: transparent;
  color: #e5e7eb;
  font-size: 12px;
  padding: 6px 12px;
  cursor: pointer;
}

.right {
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.95);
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

.results-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 10px;
}

.result-card {
  border-radius: 12px;
  padding: 10px 10px 8px;
  background: rgba(15, 23, 42, 0.98);
  border: 1px solid rgba(55, 65, 81, 0.9);
}

.result-card.highlight {
  border-color: rgba(34, 197, 94, 0.7);
  background: radial-gradient(circle at top left, rgba(22, 163, 74, 0.2), rgba(15, 23, 42, 0.98));
}

.result-card.highlight.subtle {
  border-style: dashed;
}

.label {
  font-size: 11px;
  color: #9ca3af;
  margin-bottom: 4px;
}

.value {
  font-size: 18px;
  font-weight: 600;
}

.meta {
  margin-top: 4px;
  font-size: 11px;
  color: #9ca3af;
}

.empty-state {
  margin-top: 12px;
  font-size: 12px;
  color: #9ca3af;
}
</style>

