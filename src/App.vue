<script setup lang="ts">
import { ref, computed } from 'vue'
import BookkeepingView from './views/BookkeepingView.vue'
import SettingsView from './views/SettingsView.vue'
import PensionView from './views/PensionView.vue'
import FireView from './views/FireView.vue'
import AnalyticsView from './views/AnalyticsView.vue'
import GuideView from './views/GuideView.vue'

type TabKey = 'bookkeeping' | 'analytics' | 'pension' | 'fire' | 'settings' | 'guide'

const tabs: { key: TabKey; label: string }[] = [
  { key: 'bookkeeping', label: '记账' },
  { key: 'analytics', label: '分析' },
  { key: 'pension', label: '养老金' },
  { key: 'fire', label: '躺平' },
  { key: 'settings', label: '设置' },
  { key: 'guide', label: '说明' },
]

const activeTab = ref<TabKey>('bookkeeping')

const activeLabel = computed(
  () => tabs.find((t) => t.key === activeTab.value)?.label ?? ''
)
</script>

<template>
  <div class="app-root">
    <header class="app-header">
      <div class="app-title">
        <span class="app-logo">躺</span>
        <span class="app-name">Tangping Finance</span>
      </div>
      <nav class="app-nav">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          class="nav-item"
          :class="{ 'nav-item--active': tab.key === activeTab }"
          type="button"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </nav>
    </header>

    <main class="app-main">
      <section v-if="activeTab === 'bookkeeping'" class="panel">
        <BookkeepingView />
      </section>

      <section v-else-if="activeTab === 'analytics'" class="panel">
        <AnalyticsView />
      </section>

      <section v-else-if="activeTab === 'pension'" class="panel">
        <PensionView />
      </section>

      <section v-else-if="activeTab === 'fire'" class="panel">
        <FireView />
      </section>

      <section v-else-if="activeTab === 'settings'" class="panel">
        <SettingsView />
      </section>

      <section v-else-if="activeTab === 'guide'" class="panel">
        <GuideView />
      </section>
    </main>

    <footer class="app-footer">
      <span>{{ activeLabel }}</span>
    </footer>
  </div>
</template>

<style scoped>
.app-root {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: radial-gradient(circle at top, #1f2933 0, #020617 55%);
  color: #e5e7eb;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif;
}

.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.25);
  backdrop-filter: blur(16px);
  background: linear-gradient(to bottom, rgba(15, 23, 42, 0.9), rgba(15, 23, 42, 0.6));
}

.app-title {
  display: flex;
  align-items: center;
  gap: 10px;
}

.app-logo {
  width: 28px;
  height: 28px;
  border-radius: 9px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #22c55e, #4ade80);
  color: #022c22;
  font-weight: 800;
  font-size: 16px;
  box-shadow: 0 10px 25px rgba(16, 185, 129, 0.35);
}

.app-name {
  font-weight: 600;
  letter-spacing: 0.03em;
}

.app-nav {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.8);
  box-shadow: 0 0 0 1px rgba(148, 163, 184, 0.35);
}

.nav-item {
  border: none;
  background: transparent;
  color: #9ca3af;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.16s ease-out;
}

.nav-item:hover {
  color: #e5e7eb;
}

.nav-item--active {
  background: radial-gradient(circle at top left, #22c55e, #16a34a);
  color: #022c22;
  font-weight: 600;
  box-shadow: 0 10px 25px rgba(16, 185, 129, 0.4);
}

.app-main {
  flex: 1;
  padding: 20px 24px 16px;
  display: flex;
  justify-content: center;
  align-items: stretch;
}

.panel {
  width: 100%;
  max-width: 1200px;
  border-radius: 18px;
  padding: 20px 20px 18px;
  background: radial-gradient(circle at top left, rgba(55, 65, 81, 0.45), rgba(15, 23, 42, 0.9));
  box-shadow:
    0 24px 60px rgba(15, 23, 42, 0.95),
    0 0 0 1px rgba(148, 163, 184, 0.25);
}

.panel > h2 {
  font-size: 20px;
  margin: 0 0 4px;
}

.panel-subtitle {
  margin: 0 0 16px;
  font-size: 13px;
  color: #9ca3af;
}

.app-footer {
  padding: 8px 24px 12px;
  font-size: 12px;
  color: #6b7280;
  display: flex;
  justify-content: flex-end;
}
</style>
