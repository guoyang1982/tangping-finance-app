<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  points: Array<{
    label: string
    income: number
    expense: number
  }>
}>()

const normalized = computed(() => {
  const max = Math.max(
    1,
    ...props.points.map((p) => Math.max(p.income, p.expense)),
  )
  return props.points.map((p) => ({
    ...p,
    incomeHeight: (p.income / max) * 100,
    expenseHeight: (p.expense / max) * 100,
  }))
})
</script>

<template>
  <div class="chart-root">
    <div class="bars">
      <div
        v-for="p in normalized"
        :key="p.label"
        class="bar-group"
      >
        <div class="bar bar-income" :style="{ height: `${p.incomeHeight}%` }" />
        <div class="bar bar-expense" :style="{ height: `${p.expenseHeight}%` }" />
        <div class="label">
          {{ p.label.slice(5) }}
        </div>
      </div>
    </div>
    <div class="legend">
      <span class="dot income" /> 收入
      <span class="dot expense" /> 支出
    </div>
  </div>
</template>

<style scoped>
.chart-root {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.bars {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  height: 140px;
}

.bar-group {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  height: 100%;
}

.bar {
  width: 8px;
  border-radius: 999px;
  background: rgba(55, 65, 81, 0.9);
  transition: height 0.2s ease-out;
  min-height: 2px;
}

.bar-income {
  background: linear-gradient(180deg, #4ade80, #22c55e);
}

.bar-expense {
  background: linear-gradient(180deg, #f97373, #ef4444);
}

.label {
  font-size: 10px;
  color: #9ca3af;
}

.legend {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: #9ca3af;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  display: inline-block;
}

.dot.income {
  background: #4ade80;
}

.dot.expense {
  background: #f97373;
}
</style>

