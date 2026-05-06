<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  label: string
  annualSpending: number
  annualPension: number
  safeWithdrawalRate: number
  currentAssets: number
  yearsToTarget: number
}>()

const targetPrincipal = computed(() => {
  const netSpend = Math.max(0, props.annualSpending - props.annualPension)
  const swr = Math.max(0.01, props.safeWithdrawalRate)
  return netSpend / swr
})

const noPrincipalNeeded = computed(() => targetPrincipal.value <= 0)

const progress = computed(() => {
  const target = targetPrincipal.value
  if (target <= 0) return 1
  return Math.min(1, Math.max(0, props.currentAssets / target))
})

const progressPercent = computed(() => Math.round(progress.value * 100))

const statusLabel = computed(() => {
  if (noPrincipalNeeded.value) return '养老金即可覆盖'
  if (progress.value >= 1) return '已达成'
  if (progress.value >= 0.7) return '接近躺平'
  if (progress.value >= 0.4) return '在路上'
  return '刚刚开始'
})

const barClass = computed(() => {
  if (progress.value >= 1) return 'bar-fill done'
  if (progress.value >= 0.7) return 'bar-fill near'
  if (progress.value >= 0.4) return 'bar-fill mid'
  return 'bar-fill low'
})

const diffToTarget = computed(() => {
  const target = targetPrincipal.value
  return target > props.currentAssets ? target - props.currentAssets : 0
})
</script>

<template>
  <article class="card">
    <header class="card-header">
      <span class="pill">
        {{ label === 'lean' ? '精简生活' : label === 'standard' ? '标准生活' : '富足生活' }}
      </span>
      <span class="status">{{ statusLabel }}</span>
    </header>

    <section class="numbers">
      <div class="number-block">
        <div class="label">目标本金</div>
        <div class="value value--tight">
          ¥{{ targetPrincipal.toLocaleString('zh-CN', { maximumFractionDigits: 0 }) }}
        </div>
      </div>
      <div class="number-block">
        <div class="label">当前资产</div>
        <div class="value value--tight">
          ¥{{ currentAssets.toLocaleString('zh-CN', { maximumFractionDigits: 0 }) }}
        </div>
      </div>
      <div class="number-block number-block--narrow">
        <div class="label">进度</div>
        <div class="value">
          {{ progressPercent }}%
        </div>
      </div>
    </section>

    <section class="bar-wrap">
      <div class="bar-track">
        <div :class="barClass" :style="{ width: `${progressPercent}%` }" />
      </div>
      <div class="bar-meta">
        <span v-if="noPrincipalNeeded">
          仅凭养老金即可覆盖该档生活支出，不需要额外躺平本金。
        </span>
        <span v-else-if="diffToTarget > 0">
          还差约 ¥{{ diffToTarget.toLocaleString('zh-CN', { maximumFractionDigits: 0 }) }} 可达成
        </span>
        <span v-else>你已经拥有足够的本金，可以随时躺平。</span>
      </div>
    </section>

    <footer class="hint">
      <p>
        以上为简化估算，用于辅助个人规划，不构成投资建议。
      </p>
    </footer>
  </article>
</template>

<style scoped>
.card {
  border-radius: 16px;
  padding: 12px 14px 10px;
  background: radial-gradient(circle at top left, rgba(30, 64, 175, 0.55), rgba(15, 23, 42, 0.96));
  border: 1px solid rgba(148, 163, 184, 0.45);
  box-shadow:
    0 16px 40px rgba(15, 23, 42, 0.95),
    0 0 0 1px rgba(15, 23, 42, 0.9);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.pill {
  border-radius: 999px;
  padding: 2px 10px;
  font-size: 11px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(96, 165, 250, 0.8);
  color: #e5e7eb;
}

.status {
  font-size: 11px;
  color: #a5b4fc;
}

.numbers {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1.4fr) minmax(0, 0.8fr);
  gap: 6px;
  text-align: left;
}

.number-block {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: flex-start;
}

.label {
  font-size: 11px;
  color: #9ca3af;
}

.value {
  font-size: 14px;
  font-weight: 600;
}

.value--tight {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.number-block--narrow {
  align-items: flex-end;
}

.bar-wrap {
  margin-top: 4px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.bar-track {
  position: relative;
  width: 100%;
  height: 8px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.9);
  overflow: hidden;
  box-shadow: inset 0 0 0 1px rgba(30, 64, 175, 0.6);
}

.bar-fill {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  transition: width 0.25s ease-out;
}

.bar-fill.low {
  background: linear-gradient(90deg, #22c55e, #06b6d4);
}

.bar-fill.mid {
  background: linear-gradient(90deg, #22c55e, #a855f7);
}

.bar-fill.near {
  background: linear-gradient(90deg, #eab308, #22c55e);
}

.bar-fill.done {
  background: linear-gradient(90deg, #22c55e, #4ade80);
}

.bar-meta {
  font-size: 11px;
  color: #9ca3af;
}

.hint {
  margin-top: 2px;
  font-size: 10px;
  color: #6b7280;
}
</style>

