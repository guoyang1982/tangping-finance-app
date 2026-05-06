<script setup lang="ts">
import { computed } from 'vue'
import { transactions } from '../store/ledger'
import IncomeExpenseTrendChart from '../components/IncomeExpenseTrendChart.vue'
import CategoryPieChart from '../components/CategoryPieChart.vue'
import { categories } from '../store/categories'
import { calculateFireProgress, deriveLifestyles } from '../services/fireEngine'
const summary = computed(() => {
  const map = new Map<string, { income: number; expense: number }>()

  for (const tx of transactions.value) {
    const ym = tx.occurredAt.slice(0, 7) || '未知'
    if (!map.has(ym)) {
      map.set(ym, { income: 0, expense: 0 })
    }
    const bucket = map.get(ym)!
    if (tx.type === 'income') {
      bucket.income += tx.amount
    } else {
      bucket.expense += tx.amount
    }
  }

  const rows = Array.from(map.entries())
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([ym, v]) => ({
      month: ym,
      income: v.income,
      expense: v.expense,
      saving: v.income - v.expense,
      savingRate: v.income > 0 ? (v.income - v.expense) / v.income : 0,
    }))

  return rows
})

const categoryStats = computed(() => {
  const map = new Map<string, number>()
  for (const tx of transactions.value) {
    if (tx.type !== 'expense') continue
    const key = tx.category || '未分类'
    map.set(key, (map.get(key) ?? 0) + tx.amount)
  }
  return Array.from(map.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount)
})

const spendingBaseline = computed(() => {
  if (!transactions.value.length) {
    return null
  }
  const byMonth = new Map<string, number>()
  for (const tx of transactions.value) {
    if (tx.type !== 'expense') continue
    const ym = tx.occurredAt.slice(0, 7) || '未知'
    byMonth.set(ym, (byMonth.get(ym) ?? 0) + tx.amount)
  }
  const months = Array.from(byMonth.values())
  if (!months.length) return null
  const avgMonthly = months.reduce((sum, v) => sum + v, 0) / months.length
  const annual = avgMonthly * 12
  const lifestyles = deriveLifestyles(annual)
  return {
    avgMonthly,
    annual,
    lifestyles,
  }
})

function getCategoryTag(name: string): string {
  const cat = categories.value.find((c) => c.name === name)
  return cat?.tag ?? 'none'
}

const rigidSpending = computed(() => {
  if (!transactions.value.length) return null
  const byMonth = new Map<string, number>()
  for (const tx of transactions.value) {
    if (tx.type !== 'expense') continue
    if (getCategoryTag(tx.category) !== 'rigid') continue
    const ym = tx.occurredAt.slice(0, 7) || '未知'
    byMonth.set(ym, (byMonth.get(ym) ?? 0) + tx.amount)
  }
  const months = Array.from(byMonth.values())
  if (!months.length) return null
  const avgMonthly = months.reduce((sum, v) => sum + v, 0) / months.length
  return {
    avgMonthly,
    annual: avgMonthly * 12,
  }
})

const fireWhatIf = computed(() => {
  if (!spendingBaseline.value || !rigidSpending.value) return null
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem('tangping_fire_profile_v1')
    if (!raw) return null
    const profile = JSON.parse(raw) as {
      annualPension?: number
      safeWithdrawalRate?: number
      inflationRate?: number
      currentFireAssets?: number
      currentAge?: number
      targetFireAge?: number
    }
    const baseConfig = {
      baseAnnualSpending: spendingBaseline.value.annual,
      annualPension: profile.annualPension ?? 0,
      safeWithdrawalRate: profile.safeWithdrawalRate ?? 0.035,
      inflationRate: profile.inflationRate ?? 0.02,
      currentFireAssets: profile.currentFireAssets ?? 0,
      currentAge: profile.currentAge ?? 30,
      targetFireAge: profile.targetFireAge ?? 60,
    }
    const current = calculateFireProgress(baseConfig)
    const leanConfig = {
      ...baseConfig,
      baseAnnualSpending: rigidSpending.value.annual,
    }
    const lean = calculateFireProgress(leanConfig)
    const deltaYears =
      current.yearsToTarget > 0 && lean.yearsToTarget >= 0
        ? current.yearsToTarget - lean.yearsToTarget
        : 0
    return {
      current,
      lean,
      deltaYears,
    }
  } catch {
    return null
  }
})
</script>

<template>
  <div class="analytics-root">
    <section class="card">
      <header class="card-header">
        <div>
          <h2>收支分析</h2>
          <p class="subtitle">
            按月查看收入、支出与储蓄率，并按类别查看消费结构。
          </p>
        </div>
      </header>

      <div class="content">
        <section class="block">
          <h3>按月收支趋势</h3>
          <IncomeExpenseTrendChart
            v-if="summary.length"
            :points="summary.map((s) => ({ label: s.month, income: s.income, expense: s.expense }))"
          />
          <div v-if="summary.length" class="table">
            <div class="table-head">
              <span>月份</span>
              <span>收入</span>
              <span>支出</span>
              <span>结余</span>
              <span>储蓄率</span>
            </div>
            <div
              v-for="row in summary"
              :key="row.month"
              class="table-row"
            >
              <span>{{ row.month }}</span>
              <span>¥{{ row.income.toFixed(2) }}</span>
              <span>¥{{ row.expense.toFixed(2) }}</span>
              <span
                :class="{
                  positive: row.saving >= 0,
                  negative: row.saving < 0,
                }"
              >
                ¥{{ row.saving.toFixed(2) }}
              </span>
              <span>
                {{ (row.savingRate * 100).toFixed(1) }}%
              </span>
            </div>
          </div>
          <p v-else class="empty-hint">还没有足够的流水数据，用一段时间后再来看趋势。</p>
        </section>

        <section class="block">
          <h3>消费结构（按类别）</h3>
          <CategoryPieChart v-if="categoryStats.length" :items="categoryStats" />
          <div v-if="categoryStats.length" class="table">
            <div class="table-head">
              <span>类别</span>
              <span>支出</span>
            </div>
            <div
              v-for="row in categoryStats"
              :key="row.category"
              class="table-row"
            >
              <span>{{ row.category }}</span>
              <span>¥{{ row.amount.toFixed(2) }}</span>
            </div>
          </div>
          <p v-else class="empty-hint">暂无支出记录。</p>
        </section>

        <section class="block">
          <h3>躺平支出基准（近 12 个月）</h3>
          <div v-if="spendingBaseline" class="fire-baseline">
            <div class="baseline-row">
              <span>平均月支出</span>
              <span>¥{{ spendingBaseline.avgMonthly.toFixed(2) }}</span>
            </div>
            <div class="baseline-row">
              <span>折算年支出（标准档基准）</span>
              <span>¥{{ spendingBaseline.annual.toFixed(2) }}</span>
            </div>
            <div class="baseline-grid">
              <div class="baseline-card">
                <div class="label">精简生活（约 70%）</div>
                <div class="value">
                  ¥{{ spendingBaseline.lifestyles.lean.annualSpending.toFixed(0) }}/年
                </div>
              </div>
              <div class="baseline-card">
                <div class="label">标准生活（当前水平）</div>
                <div class="value">
                  ¥{{ spendingBaseline.lifestyles.standard.annualSpending.toFixed(0) }}/年
                </div>
              </div>
              <div class="baseline-card">
                <div class="label">富足生活（约 130%）</div>
                <div class="value">
                  ¥{{ spendingBaseline.lifestyles.fat.annualSpending.toFixed(0) }}/年
                </div>
              </div>
            </div>
            <p class="hint">
              以上三档支出会作为躺平资金测算中的生活水准参考，你可以在躺平页面进一步微调。
            </p>
          </div>
          <p v-else class="empty-hint">暂时没有足够的支出记录，无法推导躺平支出基准。</p>
        </section>

        <section class="block">
          <h3>如果只保留刚性支出</h3>
          <div v-if="rigidSpending && fireWhatIf" class="what-if">
            <p class="hint">
              假设你将「刚性支出」以外的可选支出全部削减，仅保留房租/餐饮/通勤等刚性支出。
            </p>
            <div class="baseline-row">
              <span>当前平均月支出</span>
              <span>¥{{ spendingBaseline?.avgMonthly.toFixed(0) ?? '—' }}</span>
            </div>
            <div class="baseline-row">
              <span>其中刚性支出平均月支出</span>
              <span>¥{{ rigidSpending.avgMonthly.toFixed(0) }}</span>
            </div>
            <div class="baseline-row">
              <span>按当前花销距离躺平（标准档）</span>
              <span>{{ fireWhatIf.current.yearsToTarget.toFixed(1) }} 年</span>
            </div>
            <div class="baseline-row">
              <span>若只保留刚性支出距离躺平</span>
              <span>{{ fireWhatIf.lean.yearsToTarget.toFixed(1) }} 年</span>
            </div>
            <div class="baseline-row">
              <span>提前时间</span>
              <span>
                {{
                  fireWhatIf.deltaYears > 0 ? `约 ${fireWhatIf.deltaYears.toFixed(1)} 年` : '变化不大'
                }}
              </span>
            </div>
          </div>
          <p v-else class="empty-hint">
            暂未检测到带「刚性支出」标签的支出类别，或还没有躺平配置。可在「设置 → 类别管理」中为房租/餐饮等打上刚性标签。
          </p>
        </section>
      </div>
    </section>
  </div>
</template>

<style scoped>
.analytics-root {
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
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: 14px;
  flex: 1;
  min-height: 0;
}

.block {
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.96);
  border: 1px solid rgba(55, 65, 81, 0.9);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
}

.block h3 {
  margin: 0 0 8px;
  font-size: 14px;
}

.table {
  border-radius: 10px;
  border: 1px solid rgba(55, 65, 81, 0.9);
  background: rgba(15, 23, 42, 0.98);
  font-size: 12px;
  overflow: hidden;
}

.table-head,
.table-row {
  display: grid;
  grid-template-columns: 1.3fr 1fr 1fr 1fr 1fr;
  padding: 6px 10px;
  column-gap: 10px;
}

.table-head {
  background: rgba(15, 23, 42, 0.98);
  border-bottom: 1px solid rgba(55, 65, 81, 0.9);
  font-size: 11px;
  color: #9ca3af;
}

.table-row:nth-child(odd) {
  background: rgba(15, 23, 42, 0.98);
}

.table-row:nth-child(even) {
  background: rgba(15, 23, 42, 0.94);
}

.positive {
  color: #4ade80;
}

.negative {
  color: #f97373;
}

.empty-hint {
  margin: 0;
  font-size: 12px;
  color: #9ca3af;
}

.block:nth-of-type(2) .table-head,
.block:nth-of-type(2) .table-row {
  grid-template-columns: 2fr 1fr;
}

.fire-baseline {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
}

.baseline-row {
  display: flex;
  justify-content: space-between;
}

.baseline-grid {
  margin-top: 6px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 6px;
}

.baseline-card {
  border-radius: 10px;
  padding: 8px 8px 6px;
  background: rgba(15, 23, 42, 0.98);
  border: 1px solid rgba(55, 65, 81, 0.9);
}

.baseline-card .label {
  font-size: 11px;
  color: #9ca3af;
  margin-bottom: 2px;
}

.baseline-card .value {
  font-size: 14px;
  font-weight: 600;
}
</style>

