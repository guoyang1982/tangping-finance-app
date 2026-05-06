<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { categories, type Category, type CategoryKind, type CategoryTag } from '../store/categories'
import { accounts, transactions } from '../store/ledger'
import type { FamilyMember } from '../services/tangpingFamilyEngine'

const darkMode = ref<boolean>(
  window.localStorage.getItem('tp_dark') === '1',
)
const aiEnabled = ref<boolean>(
  window.localStorage.getItem('tp_ai_enabled') !== '0',
)
const ocrEnabled = ref<boolean>(true)

type FamilyMemberWithRole = FamilyMember & { isPrimary?: boolean }

const FAMILY_STORAGE_KEY = 'tangping_family_members_v1'

const familyMembers = ref<FamilyMemberWithRole[]>([])

const familyEditing = reactive<{
  index: number
  id: string
  name: string
  currentAge: number | null
  plannedFireAge: number | null
  plannedPensionStartAge: number | null
  annualWorkIncome: number | null
  annualPension: number | null
  isPrimary: boolean
}>({
  index: -1,
  id: '',
  name: '',
  currentAge: null,
  plannedFireAge: null,
  plannedPensionStartAge: null,
  annualWorkIncome: null,
  annualPension: null,
  isPrimary: false,
})

function persistSettings() {
  window.localStorage.setItem('tp_dark', darkMode.value ? '1' : '0')
  window.localStorage.setItem('tp_ai_enabled', aiEnabled.value ? '1' : '0')
}

function loadFamilyFromStorage() {
  try {
    const raw = window.localStorage.getItem(FAMILY_STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as { members?: FamilyMemberWithRole[] }
    if (Array.isArray(parsed.members)) {
      familyMembers.value = parsed.members
    }
  } catch {
    // ignore
  }
}

function persistFamilyToStorage() {
  try {
    window.localStorage.setItem(
      FAMILY_STORAGE_KEY,
      JSON.stringify({ members: familyMembers.value }),
    )
  } catch {
    // ignore
  }
}

const editing = reactive<{
  id: number | null
  name: string
  kind: CategoryKind
  tag: CategoryTag
}>({
  id: null,
  name: '',
  kind: 'expense',
  tag: 'none',
})

const filterKind = ref<'all' | CategoryKind>('all')

function resetEditing() {
  editing.id = null
  editing.name = ''
  editing.kind = 'expense'
  editing.tag = 'none'
}

function resetFamilyEditing() {
  familyEditing.index = -1
  familyEditing.id = ''
  familyEditing.name = ''
  familyEditing.currentAge = null
  familyEditing.plannedFireAge = null
  familyEditing.plannedPensionStartAge = null
  familyEditing.annualWorkIncome = null
  familyEditing.annualPension = null
  familyEditing.isPrimary = false
}

function onEdit(cat: Category) {
  editing.id = cat.id
  editing.name = cat.name
  editing.kind = cat.kind
  editing.tag = cat.tag ?? 'none'
}

function onEditFamily(idx: number, m: FamilyMemberWithRole) {
  familyEditing.index = idx
  familyEditing.id = m.id
  familyEditing.name = m.name
  familyEditing.currentAge = m.currentAge
  familyEditing.plannedFireAge = m.plannedFireAge
  familyEditing.plannedPensionStartAge = m.plannedPensionStartAge
  familyEditing.annualWorkIncome = m.annualWorkIncome
  familyEditing.annualPension = m.annualPension
  familyEditing.isPrimary = !!m.isPrimary
}

function onDeleteFamily(idx: number) {
  familyMembers.value.splice(idx, 1)
  persistFamilyToStorage()
  if (familyEditing.index === idx) {
    resetFamilyEditing()
  }
}

function onSubmit() {
  const name = editing.name.trim()
  if (!name) return

  if (editing.id == null) {
    const nextId = categories.value.length
      ? Math.max(...categories.value.map((c) => c.id)) + 1
      : 1
    categories.value.push({
      id: nextId,
      name,
      kind: editing.kind,
      isDefault: false,
      active: true,
      tag: editing.tag,
    })
  } else {
    const target = categories.value.find((c) => c.id === editing.id)
    if (target) {
      target.name = name
      target.kind = editing.kind
      target.tag = editing.tag
    }
  }

  resetEditing()
}

function onSubmitFamily() {
  const name = familyEditing.name.trim()
  const currentAge = familyEditing.currentAge ?? 0
  const fireAge = familyEditing.plannedFireAge ?? 0
  if (!name || currentAge <= 0 || fireAge <= 0) return

  const base: FamilyMemberWithRole = {
    id: familyEditing.id || `m_${Date.now()}`,
    name,
    currentAge,
    plannedFireAge: fireAge,
    plannedPensionStartAge: familyEditing.plannedPensionStartAge ?? fireAge,
    annualWorkIncome: Math.max(0, familyEditing.annualWorkIncome ?? 0),
    annualPension: Math.max(0, familyEditing.annualPension ?? 0),
    isPrimary: familyEditing.isPrimary,
  }

  if (familyEditing.index >= 0 && familyEditing.index < familyMembers.value.length) {
    familyMembers.value.splice(familyEditing.index, 1, base)
  } else {
    familyMembers.value.push(base)
  }

  persistFamilyToStorage()
  resetFamilyEditing()
}

function onToggleActive(cat: Category) {
  cat.active = !cat.active
}

const visibleCategories = computed(() =>
  categories.value.filter((c) => filterKind.value === 'all' || c.kind === filterKind.value),
)

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function exportJsonBackup() {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    accounts: accounts.value,
    transactions: transactions.value,
    categories: categories.value,
  }
  downloadTextFile('tangping-backup.json', JSON.stringify(payload, null, 2))
}

function onImportJsonBackup(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    try {
      const text = String(reader.result ?? '')
      const parsed = JSON.parse(text) as any
      if (Array.isArray(parsed.accounts)) {
        accounts.value = parsed.accounts
      }
      if (Array.isArray(parsed.transactions)) {
        transactions.value = parsed.transactions
      }
      if (Array.isArray(parsed.categories)) {
        categories.value = parsed.categories
      }
    } catch (e) {
      console.error('导入备份失败', e)
    } finally {
      input.value = ''
    }
  }
  reader.readAsText(file)
}

function exportCsv() {
  const header = '日期,类型,账户,类别,金额,备注'
  const rows = transactions.value.map((tx) => {
    const acc = accounts.value.find((a) => a.id === tx.accountId)
    const typeLabel = tx.type === 'income' ? '收入' : '支出'
    const cols = [
      tx.occurredAt,
      typeLabel,
      acc?.name ?? `账户#${tx.accountId}`,
      tx.category,
      tx.amount.toString(),
      tx.note ?? '',
    ]
    return cols.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')
  })
  downloadTextFile('tangping-ledger.csv', [header, ...rows].join('\n'))
}

function onImportCsv(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    try {
      const text = String(reader.result ?? '')
      const [headerLine, ...lines] = text.split(/\r?\n/).filter(Boolean)
      if (!headerLine) return
      for (const line of lines) {
        const cols = line.split(',').map((s) => s.replace(/^"|"$/g, '').replace(/""/g, '"'))
        const [date, typeLabel, accountName, category, amountStr, note] = cols
        if (!date || !amountStr) continue
        const amount = Number(amountStr)
        if (!Number.isFinite(amount) || amount <= 0) continue
        let acc = accounts.value.find((a) => a.name === accountName)
        if (!acc) {
          const nextId = accounts.value.length ? Math.max(...accounts.value.map((a) => a.id)) + 1 : 1
          acc = {
            id: nextId,
            name: accountName || `账户 #${nextId}`,
            type: 'bank',
            currency: 'CNY',
            balance: 0,
            isActive: true,
          }
          accounts.value.push(acc)
        }
        const nextId =
          transactions.value.length > 0
            ? Math.max(...transactions.value.map((t) => t.id)) + 1
            : 1
        const type: CategoryKind = typeLabel === '收入' ? 'income' : 'expense'
        const tx = {
          id: nextId,
          accountId: acc.id,
          amount,
          type,
          category: category || (type === 'income' ? '其他收入' : '其他支出'),
          occurredAt: date,
          note: note || undefined,
        }
        transactions.value.push(tx as any)
        acc.balance += type === 'income' ? amount : -amount
      }
    } catch (e) {
      console.error('导入 CSV 失败', e)
    } finally {
      input.value = ''
    }
  }
  reader.readAsText(file)
}

loadFamilyFromStorage()
</script>

<template>
  <div class="settings-root">
    <section class="card">
      <header class="card-header">
        <div>
          <h2>设置</h2>
          <p class="subtitle">配置应用偏好、备份数据，并管理收入/支出类别。</p>
        </div>
      </header>

      <div class="content">
        <div class="left">
          <section class="block">
            <h3>基础设置</h3>
            <div class="form-row toggles">
              <label>
                <input v-model="darkMode" type="checkbox" @change="persistSettings" />
                深色模式（当前主题以系统为准，此项为未来扩展预留）
              </label>
            </div>
            <div class="form-row toggles">
              <label>
                <input v-model="aiEnabled" type="checkbox" @change="persistSettings" />
                启用 AI 分类 lite
              </label>
            </div>
            <div class="form-row toggles">
              <label>
                <input v-model="ocrEnabled" type="checkbox" />
                启用小票 OCR
              </label>
            </div>
            <p class="hint">
              AI / OCR 仅在你主动使用相关功能时才会处理数据，账本内容默认不上传云端。
            </p>
          </section>

          <section class="block">
            <h3>本地备份与恢复</h3>
            <p class="hint">
              备份文件仅保存在本机，可手动复制到其他磁盘或云盘，以防硬盘损坏。
            </p>
            <div class="backup-actions">
              <button class="btn-primary" type="button" @click="exportJsonBackup">
                导出本地备份（JSON）
              </button>
              <label class="btn-ghost file-label">
                从备份文件恢复
                <input type="file" accept="application/json" @change="onImportJsonBackup" />
              </label>
            </div>
          </section>

          <section class="block">
            <h3>Excel / CSV 账本导入 / 导出</h3>
            <p class="hint">
              导入时请确保列顺序为：日期、类型（收入/支出）、账户、类别、金额、备注（可用 Excel 保存为 CSV 后导入）。
            </p>
            <div class="backup-actions">
              <button class="btn-primary" type="button" @click="exportCsv">
                导出当前账本为 Excel（CSV）
              </button>
              <label class="btn-ghost file-label">
                从 Excel（CSV）导入流水
                <input type="file" accept=".csv,text/csv" @change="onImportCsv" />
              </label>
            </div>
          </section>

          <section class="block">
            <h3>家庭成员（可选）</h3>
            <p class="hint">
              在这里维护家庭成员的基本信息与养老金/收入，用于未来的家庭躺平测算。单人使用时可忽略本区。
            </p>

            <div v-if="familyMembers.length" class="family-list">
              <div class="family-head">
                <span>姓名</span>
                <span>年龄</span>
                <span>躺平年龄</span>
                <span>养老金（年）</span>
                <span>主力</span>
                <span>操作</span>
              </div>
              <div
                v-for="(m, idx) in familyMembers"
                :key="m.id"
                class="family-row"
              >
                <span>{{ m.name }}</span>
                <span>{{ m.currentAge }}</span>
                <span>{{ m.plannedFireAge }}</span>
                <span>¥{{ m.annualPension.toFixed(0) }}</span>
                <span>{{ m.isPrimary ? '是' : '否' }}</span>
                <span class="actions">
                  <button class="link" type="button" @click="onEditFamily(idx, m)">编辑</button>
                  <button class="link link--danger" type="button" @click="onDeleteFamily(idx)">
                    删除
                  </button>
                </span>
              </div>
            </div>

            <form class="family-form" @submit.prevent="onSubmitFamily">
              <h4>{{ familyEditing.index >= 0 ? '编辑成员' : '新增成员' }}</h4>
              <div class="form-row">
                <label>
                  姓名/昵称
                  <input v-model="familyEditing.name" placeholder="例如：我 / 伴侣 / 父母" />
                </label>
              </div>
              <div class="form-row form-row--split">
                <label>
                  当前年龄
                  <input v-model.number="familyEditing.currentAge" min="0" type="number" />
                </label>
                <label>
                  计划躺平年龄
                  <input v-model.number="familyEditing.plannedFireAge" min="0" type="number" />
                </label>
              </div>
              <div class="form-row form-row--split">
                <label>
                  养老金起领年龄（可选）
                  <input
                    v-model.number="familyEditing.plannedPensionStartAge"
                    min="0"
                    type="number"
                    placeholder="默认等于躺平年龄"
                  />
                </label>
                <label>
                  年养老金（以今日购买力，¥）
                  <input
                    v-model.number="familyEditing.annualPension"
                    min="0"
                    step="1000"
                    type="number"
                  />
                </label>
              </div>
              <div class="form-row">
                <label>
                  年工作收入（全职估算，¥，可选）
                  <input
                    v-model.number="familyEditing.annualWorkIncome"
                    min="0"
                    step="10000"
                    type="number"
                    placeholder="用于更精细的家庭现金流模拟"
                  />
                </label>
              </div>
              <div class="form-row toggles">
                <label>
                  <input v-model="familyEditing.isPrimary" type="checkbox" />
                  设为家庭主力成员（用于「只要求主力能躺平」场景）
                </label>
              </div>
              <div class="form-actions">
                <button class="btn-primary" type="submit">
                  {{ familyEditing.index >= 0 ? '保存成员' : '添加成员' }}
                </button>
                <button class="btn-ghost" type="button" @click="resetFamilyEditing">重置</button>
              </div>
            </form>
          </section>
        </div>

        <div class="right">
          <header class="categories-header">
            <div>
              <h3>类别管理</h3>
              <p class="subtitle small">
                预置常见类别，可根据需要新增、编辑或停用。
              </p>
            </div>
            <div class="filter">
              <label>
                显示
                <select v-model="filterKind">
                  <option value="all">全部</option>
                  <option value="expense">支出</option>
                  <option value="income">收入</option>
                </select>
              </label>
            </div>
          </header>

          <div class="categories-body">
            <div class="table-wrapper">
              <div class="table-header">
                <span>名称</span>
                <span>类型</span>
                  <span>状态</span>
                  <span>标签</span>
                  <span>操作</span>
              </div>
              <div class="table-body">
                <div
                  v-for="cat in visibleCategories"
                  :key="cat.id"
                  class="row"
                  :class="{ 'row--inactive': !cat.active }"
                >
                  <span class="name">
                    {{ cat.name }}
                    <span v-if="cat.isDefault" class="tag">默认</span>
                  </span>
                  <span class="kind">{{ cat.kind === 'income' ? '收入' : '支出' }}</span>
                  <span class="status">
                    {{ cat.active ? '启用' : '已停用' }}
                  </span>
                  <span class="status">
                    {{
                      cat.tag === 'rigid'
                        ? '刚性支出'
                        : cat.tag === 'flexible'
                          ? '可选支出'
                          : cat.tag === 'work'
                            ? '工作收入'
                            : '未标记'
                    }}
                  </span>
                  <span class="actions">
                    <button class="link" type="button" @click="onEdit(cat)">编辑</button>
                    <button class="link" type="button" @click="onToggleActive(cat)">
                      {{ cat.active ? '停用' : '启用' }}
                    </button>
                  </span>
                </div>
              </div>
            </div>

            <form class="category-form" @submit.prevent="onSubmit">
              <h4>{{ editing.id ? '编辑类别' : '新增类别' }}</h4>
              <div class="form-row">
                <label>
                  名称
                  <input v-model="editing.name" placeholder="例如：宠物 / 房贷 / 副业收入" />
                </label>
              </div>
              <div class="form-row">
                <label>
                  类型
                  <select v-model="editing.kind">
                    <option value="expense">支出</option>
                    <option value="income">收入</option>
                  </select>
                </label>
              </div>
              <div class="form-row">
                <label>
                  标签（用于躺平相关分析）
                  <select v-model="editing.tag">
                    <option value="none">未标记</option>
                    <option value="rigid">刚性支出（房租/餐饮/通勤等）</option>
                    <option value="flexible">可选支出（娱乐/购物等）</option>
                    <option value="work">工作相关收入（工资/奖金）</option>
                  </select>
                </label>
              </div>
              <div class="form-actions">
                <button class="btn-primary" type="submit">
                  {{ editing.id ? '保存修改' : '创建类别' }}
                </button>
                <button class="btn-ghost" type="button" @click="resetEditing">重置</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.settings-root {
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

.subtitle.small {
  font-size: 11px;
}

.filter label {
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 6px;
}

select {
  min-width: 110px;
  border-radius: 999px;
  border: 1px solid rgba(75, 85, 99, 0.9);
  background: rgba(15, 23, 42, 0.95);
  padding: 4px 10px;
  color: #e5e7eb;
  font-size: 12px;
}

.content {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: 14px;
  flex: 1;
  min-height: 0;
}

.left {
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.block {
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.95);
  border: 1px solid rgba(55, 65, 81, 0.9);
  padding: 8px 10px;
}

.block h3 {
  margin: 0 0 6px;
  font-size: 14px;
}

.table-header {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1fr;
  gap: 6px;
  font-size: 11px;
  color: #9ca3af;
  padding-bottom: 4px;
  border-bottom: 1px solid rgba(31, 41, 55, 0.9);
}

.table-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.row {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1fr;
  gap: 6px;
  align-items: center;
  font-size: 12px;
  padding: 6px 0;
  border-bottom: 1px solid rgba(31, 41, 55, 0.9);
}

.row:last-of-type {
  border-bottom: none;
}

.row--inactive {
  opacity: 0.5;
}

.name {
  display: flex;
  align-items: center;
  gap: 6px;
}

.tag {
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 999px;
  background: rgba(55, 65, 81, 0.9);
}

.actions {
  display: flex;
  gap: 4px;
}

.link {
  border: none;
  background: none;
  color: #a5b4fc;
  font-size: 11px;
  cursor: pointer;
  padding: 0;
}

.right {
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.95);
  border: 1px solid rgba(55, 65, 81, 0.9);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
}

.categories-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 10px;
  margin-bottom: 8px;
}

.categories-body {
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  gap: 10px;
  flex: 1;
  min-height: 0;
}

.table-wrapper {
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.form-row {
  display: flex;
  margin-bottom: 8px;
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

input:focus,
select:focus {
  outline: none;
  border-color: #22c55e;
  box-shadow: 0 0 0 1px rgba(34, 197, 94, 0.7);
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
}

.category-form h4 {
  margin: 0 0 6px;
  font-size: 13px;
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

.btn-ghost {
  border-radius: 999px;
  border: 1px solid rgba(75, 85, 99, 0.9);
  background: transparent;
  color: #e5e7eb;
  font-size: 12px;
  padding: 6px 14px;
  cursor: pointer;
}

.backup-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 6px;
}

.file-label {
  position: relative;
  overflow: hidden;
}

.file-label input[type='file'] {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.hint {
  margin: 4px 0 0;
  font-size: 11px;
  color: #9ca3af;
}

.family-list {
  margin-top: 6px;
  border-radius: 10px;
  border: 1px solid rgba(55, 65, 81, 0.9);
  background: rgba(15, 23, 42, 0.98);
  font-size: 12px;
}

.family-head,
.family-row {
  display: grid;
  grid-template-columns: 1.4fr 0.8fr 0.9fr 1.1fr 0.7fr 1.1fr;
  padding: 6px 8px;
  column-gap: 6px;
}

.family-head {
  border-bottom: 1px solid rgba(55, 65, 81, 0.9);
  font-size: 11px;
  color: #9ca3af;
}

.family-row:nth-child(odd) {
  background: rgba(15, 23, 42, 0.98);
}

.family-row:nth-child(even) {
  background: rgba(15, 23, 42, 0.94);
}

.family-form {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(55, 65, 81, 0.8);
}

.family-form h4 {
  margin: 0 0 6px;
  font-size: 13px;
}
</style>

