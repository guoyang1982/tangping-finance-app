<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  items: Array<{
    category: string
    amount: number
  }>
}>()

const segments = computed(() => {
  const total = props.items.reduce((s, i) => s + i.amount, 0) || 1
  let currentAngle = 0
  return props.items.map((item) => {
    const angle = (item.amount / total) * Math.PI * 2
    const startAngle = currentAngle
    const endAngle = currentAngle + angle
    currentAngle = endAngle
    return { item, startAngle, endAngle }
  })
})

function buildPath(startAngle: number, endAngle: number) {
  const r = 40
  const cx = 50
  const cy = 50
  const x1 = cx + r * Math.cos(startAngle)
  const y1 = cy + r * Math.sin(startAngle)
  const x2 = cx + r * Math.cos(endAngle)
  const y2 = cy + r * Math.sin(endAngle)
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`
}
</script>

<template>
  <div class="pie-root">
    <svg viewBox="0 0 100 100" class="pie">
      <g v-if="segments.length">
        <path
          v-for="(s, idx) in segments"
          :key="s.item.category"
          :d="buildPath(s.startAngle, s.endAngle)"
          :class="['slice', `slice-${idx % 6}`]"
        />
      </g>
      <circle
        class="hole"
        cx="50"
        cy="50"
        r="22"
      />
    </svg>
    <ul class="legend">
      <li
        v-for="(s, idx) in segments"
        :key="s.item.category"
      >
        <span :class="['dot', `dot-${idx % 6}`]" />
        <span class="name">{{ s.item.category }}</span>
        <span class="value">¥{{ s.item.amount.toFixed(0) }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.pie-root {
  display: flex;
  gap: 10px;
  align-items: center;
}

.pie {
  width: 120px;
  height: 120px;
}

.slice {
  stroke: rgba(15, 23, 42, 0.95);
  stroke-width: 0.5;
}

.slice-0 {
  fill: #4ade80;
}
.slice-1 {
  fill: #38bdf8;
}
.slice-2 {
  fill: #f97373;
}
.slice-3 {
  fill: #facc15;
}
.slice-4 {
  fill: #a855f7;
}
.slice-5 {
  fill: #f97316;
}

.hole {
  fill: rgba(15, 23, 42, 0.98);
  stroke: rgba(31, 41, 55, 0.9);
  stroke-width: 1;
}

.legend {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11px;
}

.legend li {
  display: flex;
  align-items: center;
  gap: 6px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  display: inline-block;
}

.dot-0 {
  background: #4ade80;
}
.dot-1 {
  background: #38bdf8;
}
.dot-2 {
  background: #f97373;
}
.dot-3 {
  background: #facc15;
}
.dot-4 {
  background: #a855f7;
}
.dot-5 {
  background: #f97316;
}

.name {
  flex: 1;
}

.value {
  color: #e5e7eb;
}
</style>

