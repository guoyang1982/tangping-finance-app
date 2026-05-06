<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import * as ReceiptOcrModule from '../services/receiptOcr'
import * as ExpenseCategorizationModule from '../services/expenseCategorization'
import { categories as allCategories } from '../store/categories'
import {
  accounts,
  transactions,
  type Account,
  type AccountType,
  type Transaction,
  type TxKind,
} from '../store/ledger'

const accountForm = reactive<{
  id: number | null
  name: string
  type: AccountType
  currency: string
  balance: number | null
}>({
  id: null,
  name: '',
  type: 'cash',
  currency: 'CNY',
  balance: null,
})

const receiptOcrService = (ReceiptOcrModule as any).receiptOcrService as {
  recognize: (file: File, options?: { onProgress?: (p: number) => void }) => Promise<{
    rawText: string
    lines: string[]
  }>
}

type ReceiptOcrResult = {
  rawText: string
  lines: string[]
}

const expenseCategorizationService = (ExpenseCategorizationModule as any)
  .expenseCategorizationService as {
  suggest: (input: {
    description?: string
    ocrText?: string
    amount?: number
  }) => Array<{
    category: string
    confidence: number
    source: 'rule' | 'history' | 'ai'
  }>
  recordAssignment: (input: {
    description?: string
    ocrText?: string
    amount?: number
    category: string
  }) => void
}

type CategorySuggestion = {
  category: string
  confidence: number
  source: 'rule' | 'history' | 'ai'
}

const txForm = reactive<{
  accountId: number | null
  amount: number | null
  type: TxKind
  category: string
  occurredAt: string
  note: string
  ocrPreview: string
  ocrLoading: boolean
  suggestions: CategorySuggestion[]
}>({
  accountId: 2,
  amount: null,
  type: 'expense',
  category: '',
  occurredAt: new Date().toISOString().slice(0, 10),
  note: '',
  ocrPreview: '',
  ocrLoading: false,
  suggestions: [],
})

// Default to no account filter, so newly imported accounts are visible immediately.
const selectedAccountId = ref<number | null>(null)

const txFilters = reactive<{
  keyword: string
  type: TxKind | 'all'
  from: string
  to: string
}>({
  keyword: '',
  type: 'all',
  from: '',
  to: '',
})

const totalNetWorth = computed(() =>
  accounts.value.filter((a) => a.isActive).reduce((sum, a) => sum + a.balance, 0),
)

const filteredTransactions = computed(() =>
  transactions.value
    .filter((t) => {
      if (selectedAccountId.value && t.accountId !== selectedAccountId.value) return false
      if (txFilters.type !== 'all' && t.type !== txFilters.type) return false
      if (txFilters.from && t.occurredAt < txFilters.from) return false
      if (txFilters.to && t.occurredAt > txFilters.to) return false
      if (txFilters.keyword) {
        const kw = txFilters.keyword.trim()
        const haystack = `${t.category} ${t.note ?? ''}`
        if (!haystack.includes(kw)) return false
      }
      return true
    })
    .slice()
    .sort((a, b) => (a.occurredAt < b.occurredAt ? 1 : -1)),
)

const availableCategories = computed(() =>
  allCategories.value.filter(
    (c) => c.active && c.kind === (txForm.type === 'income' ? 'income' : 'expense'),
  ),
)

const categoryDropdownOpen = ref(false)

const filteredCategoryOptions = computed(() => {
  const keyword = txForm.category.trim()
  const base = availableCategories.value
  if (!keyword) return base
  return base.filter((c) => c.name.includes(keyword))
})

function resetAccountForm() {
  accountForm.id = null
  accountForm.name = ''
  accountForm.type = 'cash'
  accountForm.currency = 'CNY'
  accountForm.balance = null
}

function onEditAccount(acc: Account) {
  accountForm.id = acc.id
  accountForm.name = acc.name
  accountForm.type = acc.type
  accountForm.currency = acc.currency
  accountForm.balance = acc.balance
}

function onSubmitAccount() {
  if (!accountForm.name.trim()) return
  if (accountForm.id == null) {
    const nextId = accounts.value.length ? Math.max(...accounts.value.map((a) => a.id)) + 1 : 1
    accounts.value.push({
      id: nextId,
      name: accountForm.name.trim(),
      type: accountForm.type,
      currency: accountForm.currency,
      balance: accountForm.balance ?? 0,
      isActive: true,
    })
  } else {
    const target = accounts.value.find((a) => a.id === accountForm.id)
    if (target) {
      target.name = accountForm.name.trim()
      target.type = accountForm.type
      target.currency = accountForm.currency
       if (accountForm.balance != null) {
         target.balance = accountForm.balance
       }
    }
  }
  resetAccountForm()
}

function onDeleteAccount(acc: Account) {
  accounts.value = accounts.value.filter((a) => a.id !== acc.id)
  transactions.value = transactions.value.filter((t) => t.accountId !== acc.id)

  if (selectedAccountId.value === acc.id) {
    selectedAccountId.value = null
  }
  if (txForm.accountId === acc.id) {
    txForm.accountId = null
  }
}

function onDeleteTransaction(txId: number) {
  const idx = transactions.value.findIndex((t) => t.id === txId)
  if (idx === -1) return
  const tx = transactions.value[idx]
  if (!tx) return

  const acc = accounts.value.find((a) => a.id === tx.accountId)
  if (acc) {
    acc.balance += tx.type === 'income' ? -tx.amount : tx.amount
  }

  transactions.value.splice(idx, 1)
}

function onSubmitTransaction() {
  if (!txForm.accountId || !txForm.amount || txForm.amount <= 0) return
  const nextId = transactions.value.length
    ? Math.max(...transactions.value.map((t) => t.id)) + 1
    : 1
  const tx: Transaction = {
    id: nextId,
    accountId: txForm.accountId,
    amount: txForm.amount,
    type: txForm.type,
    category: txForm.category || (txForm.type === 'income' ? '其他收入' : '其他支出'),
    occurredAt: txForm.occurredAt,
    note: txForm.note || undefined,
  }
  transactions.value.unshift(tx)

  const acc = accounts.value.find((a) => a.id === tx.accountId)
  if (acc) {
    acc.balance += tx.type === 'income' ? tx.amount : -tx.amount
  }

  // 记录一次最终分类选择，帮助本地历史记忆
  if (tx.category) {
    expenseCategorizationService.recordAssignment({
      description: txForm.note || undefined,
      ocrText: txForm.ocrPreview || undefined,
      amount: txForm.amount || undefined,
      category: tx.category,
    })
  }

  txForm.amount = null
  txForm.category = ''
  txForm.note = ''
  txForm.ocrPreview = ''
  txForm.suggestions = []
}

async function onOcrFileSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  try {
    txForm.ocrLoading = true
    const result: ReceiptOcrResult = await receiptOcrService.recognize(file, {
      onProgress: (_p: number) => {
        // 可以在未来接入进度 UI，目前仅内部使用
      },
    })

    txForm.ocrPreview = result.lines.join(' / ')

    if (!txForm.note) {
      txForm.note = txForm.ocrPreview
    }
  } catch (e) {
    console.error('OCR 识别失败', e)
    txForm.ocrPreview = 'OCR 识别失败，请重试或手动输入。'
  } finally {
    txForm.ocrLoading = false
    input.value = ''
  }
}

function applySuggestion(s: CategorySuggestion) {
  txForm.category = s.category
}

function onCategoryFocus() {
  categoryDropdownOpen.value = true
}

function onCategoryBlur() {
  // 延迟收起，保证点击下拉项时不会立刻关闭
  window.setTimeout(() => {
    categoryDropdownOpen.value = false
  }, 120)
}

function chooseCategoryFromList(name: string) {
  txForm.category = name
  categoryDropdownOpen.value = false
}

watch(
  () => [txForm.note, txForm.ocrPreview, txForm.amount, txForm.category] as const,
  ([note, ocrText, amount, categoryInput]) => {
    const text = `${note ?? ''} ${ocrText ?? ''} ${categoryInput ?? ''}`.trim()
    if (!text) {
      txForm.suggestions = []
      return
    }

    const suggestions = expenseCategorizationService.suggest({
      description: `${note ?? ''} ${categoryInput ?? ''}`.trim() || undefined,
      ocrText: ocrText || undefined,
      amount: amount || undefined,
    })

    let next = suggestions.slice(0, 3)

    // 如果规则/历史没有给出任何建议，但用户已经输入了内容，则给一个兜底建议，
    // 保证 UI 上总能看到「类别建议」区域，便于感知这个功能。
    if (!next.length) {
      const fallbackCategory = txForm.type === 'income' ? '其他收入' : '其他支出'
      next = [
        {
          category: fallbackCategory,
          confidence: 0.3,
          source: 'rule',
        },
      ]
    }

    txForm.suggestions = next
  },
)
</script>

<template>
  <div class="bookkeeping-grid">
    <section class="card accounts-card">
      <header class="card-header">
        <div>
          <h3>账户</h3>
          <p class="subtitle">管理现金、银行卡和投资账户。</p>
        </div>
        <div class="net-worth">
          <span class="label">总净资产</span>
          <span class="value">{{ totalNetWorth.toFixed(2) }} CNY</span>
        </div>
      </header>

      <div class="accounts-list">
        <button
          v-for="acc in accounts"
          :key="acc.id"
          class="account-row"
          :class="{ 'account-row--inactive': !acc.isActive }"
          type="button"
          @click="selectedAccountId = acc.id"
        >
          <div class="account-main">
            <div class="account-name">
              <span class="dot" />
              <span>{{ acc.name }}</span>
              <span v-if="!acc.isActive" class="tag">已停用</span>
            </div>
            <div class="account-meta">
              <span>{{ acc.type }}</span>
              <span>{{ acc.currency }}</span>
            </div>
          </div>
          <div class="account-balance">
            <span>{{ acc.balance.toFixed(2) }}</span>
          </div>
          <div class="account-actions">
            <button type="button" class="link" @click.stop="onEditAccount(acc)">编辑</button>
            <button type="button" class="link link--danger" @click.stop="onDeleteAccount(acc)">
              删除
            </button>
          </div>
        </button>
      </div>

      <form class="form" @submit.prevent="onSubmitAccount">
        <h4>{{ accountForm.id ? '编辑账户' : '新建账户' }}</h4>
        <div class="form-row">
          <label>
            名称
            <input v-model="accountForm.name" placeholder="例如：工资卡 / 零花现金" />
          </label>
        </div>
        <div class="form-row form-row--split">
          <label>
            类型
            <select v-model="accountForm.type">
              <option value="cash">现金</option>
              <option value="bank">银行卡</option>
              <option value="investment">投资</option>
              <option value="other">其他</option>
            </select>
          </label>
          <label>
            币种
            <input v-model="accountForm.currency" />
          </label>
        </div>
        <div class="form-row">
          <label>
            初始金额 / 当前余额
            <input
              v-model.number="accountForm.balance"
              type="number"
              step="0.01"
              placeholder="例如：当前卡上已有 5000 元"
            />
          </label>
        </div>
        <div class="form-actions">
          <button class="btn-primary" type="submit">
            {{ accountForm.id ? '保存修改' : '创建账户' }}
          </button>
          <button class="btn-ghost" type="button" @click="resetAccountForm">重置</button>
        </div>
      </form>
    </section>

    <section class="card right-card">
      <div class="right-top">
        <form class="form quick-form" @submit.prevent="onSubmitTransaction">
          <header class="card-header compact">
            <div>
              <h3>快速记一笔</h3>
              <p class="subtitle">选择账户、金额和类别，几秒钟完成记账。</p>
            </div>
          </header>

          <div class="form-row form-row--split">
            <label>
              账户
              <select v-model.number="txForm.accountId">
                <option :value="null" disabled>请选择账户</option>
                <option
                  v-for="acc in accounts"
                  :key="acc.id"
                  :value="acc.id"
                  :disabled="!acc.isActive"
                >
                  {{ acc.name }}
                </option>
              </select>
            </label>

            <label>
              类型
              <select v-model="txForm.type">
                <option value="expense">支出</option>
                <option value="income">收入</option>
              </select>
            </label>
          </div>

          <div class="form-row form-row--split">
            <label>
              金额
              <input v-model.number="txForm.amount" min="0" step="0.01" type="number" />
            </label>
            <label>
              日期
              <input v-model="txForm.occurredAt" type="date" />
            </label>
          </div>

          <div class="form-row">
            <label class="category-label">
              类别
              <input
                v-model="txForm.category"
                placeholder="例如：餐饮 / 交通 / 工资"
                @focus="onCategoryFocus"
                @blur="onCategoryBlur"
              />
            </label>
          </div>

          <div
            v-if="categoryDropdownOpen && filteredCategoryOptions.length"
            class="category-dropdown"
          >
            <button
              v-for="cat in filteredCategoryOptions"
              :key="cat.id"
              type="button"
              class="category-option"
              @mousedown.prevent="chooseCategoryFromList(cat.name)"
            >
              {{ cat.name }}
            </button>
          </div>

          <div v-if="txForm.suggestions.length" class="form-row suggestions-row">
            <div class="suggestions-label">类别建议</div>
            <div class="suggestions-list">
              <button
                v-for="s in txForm.suggestions"
                :key="s.category"
                type="button"
                class="suggestion-pill"
                @click="applySuggestion(s)"
              >
                <span class="suggestion-name">{{ s.category }}</span>
                <span class="suggestion-meta">
                  {{ (s.confidence * 100).toFixed(0) }}%
                  <span class="dot-separator">·</span>
                  <span>{{ s.source === 'history' ? '历史' : s.source === 'rule' ? '规则' : 'AI' }}</span>
                </span>
              </button>
            </div>
          </div>

          <div class="form-row">
            <label>
              备注
              <input v-model="txForm.note" placeholder="可选，如：和同事聚餐" />
            </label>
          </div>

          <div class="form-row ocr-row">
            <label class="ocr-upload">
              <span class="ocr-label">小票 OCR</span>
              <input
                accept="image/*"
                type="file"
                @change="onOcrFileSelected"
              />
            </label>
            <div class="ocr-preview" v-if="txForm.ocrPreview">
              <span class="ocr-pill">OCR 预览</span>
              <span class="ocr-text">
                {{ txForm.ocrLoading ? '识别中…' : txForm.ocrPreview }}
              </span>
            </div>
          </div>

          <div class="form-actions">
            <button class="btn-primary" type="submit">记一笔</button>
          </div>
        </form>
      </div>

      <div class="right-bottom">
        <header class="list-header">
          <div>
            <h3>流水列表</h3>
            <p class="subtitle">按时间倒序，可按账户、类型、日期和关键字筛选。</p>
          </div>
          <div class="filters">
            <div class="filter">
              <label>
                账户
                <select v-model.number="selectedAccountId">
                  <option :value="null">全部</option>
                  <option v-for="acc in accounts" :key="acc.id" :value="acc.id">
                    {{ acc.name }}
                  </option>
                </select>
              </label>
            </div>
            <div class="filter">
              <label>
                类型
                <select v-model="txFilters.type">
                  <option value="all">全部</option>
                  <option value="expense">支出</option>
                  <option value="income">收入</option>
                </select>
              </label>
            </div>
            <div class="filter">
              <label>
                日期从
                <input v-model="txFilters.from" type="date" />
              </label>
            </div>
            <div class="filter">
              <label>
                到
                <input v-model="txFilters.to" type="date" />
              </label>
            </div>
            <div class="filter keyword-filter">
              <label>
                搜索
                <input
                  v-model="txFilters.keyword"
                  placeholder="按类别 / 备注搜索"
                  type="search"
                />
              </label>
            </div>
          </div>
        </header>

        <div class="tx-list">
          <div
            v-for="tx in filteredTransactions"
            :key="tx.id"
            class="tx-row"
          >
            <div class="tx-main">
              <div class="tx-title">
                <span class="tx-category">{{ tx.category }}</span>
                <span class="tx-note" v-if="tx.note">{{ tx.note }}</span>
              </div>
              <div class="tx-meta">
                <span>{{ tx.occurredAt }}</span>
                <span>
                  {{
                    accounts.find((a) => a.id === tx.accountId)?.name ??
                    `账户 #${tx.accountId}`
                  }}
                </span>
              </div>
            </div>
            <div class="tx-amount" :class="tx.type === 'income' ? 'tx-amount--income' : ''">
              {{ tx.type === 'income' ? '+' : '-' }}{{ tx.amount.toFixed(2) }}
            </div>
            <button class="tx-delete" type="button" @click="onDeleteTransaction(tx.id)">
              删除
            </button>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.bookkeeping-grid {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 5fr);
  gap: 16px;
  height: 100%;
}

.card {
  background: radial-gradient(circle at top left, rgba(31, 41, 55, 0.85), rgba(15, 23, 42, 0.9));
  border-radius: 18px;
  padding: 16px 18px 14px;
  box-shadow:
    0 18px 45px rgba(15, 23, 42, 0.9),
    0 0 0 1px rgba(148, 163, 184, 0.25);
  display: flex;
  flex-direction: column;
}

.accounts-card {
  min-width: 0;
}

.right-card {
  min-width: 0;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 12px;
}

.card-header.compact {
  margin-bottom: 8px;
}

.card-header h3 {
  margin: 0 0 2px;
  font-size: 17px;
}

.subtitle {
  margin: 0;
  font-size: 12px;
  color: #9ca3af;
}

.net-worth {
  text-align: right;
}

.net-worth .label {
  display: block;
  font-size: 11px;
  color: #9ca3af;
}

.net-worth .value {
  font-weight: 600;
  font-size: 15px;
}

.accounts-list {
  margin-bottom: 12px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.9);
  border: 1px solid rgba(55, 65, 81, 0.9);
  max-height: 240px;
  overflow: auto;
}

.account-row {
  width: 100%;
  padding: 8px 10px;
  border: none;
  background: transparent;
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  transition: background 0.12s ease-out;
}

.account-row:hover {
  background: rgba(30, 64, 175, 0.4);
}

.account-row--inactive {
  opacity: 0.5;
}

.account-main {
  flex: 1;
  min-width: 0;
}

.account-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #22c55e;
}

.tag {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(55, 65, 81, 0.9);
}

.account-meta {
  font-size: 11px;
  color: #9ca3af;
  display: flex;
  gap: 8px;
}

.account-balance {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono',
    'Courier New', monospace;
  font-size: 13px;
}

.account-actions {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.link {
  border: none;
  background: none;
  color: #a5b4fc;
  font-size: 11px;
  cursor: pointer;
  padding: 0;
}

.link--danger {
  color: #f97373;
}

.form {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid rgba(55, 65, 81, 0.9);
}

.form h4 {
  margin: 0 0 6px;
  font-size: 14px;
}

.form-row {
  display: flex;
  gap: 10px;
  margin-bottom: 8px;
}

.ocr-row {
  align-items: center;
}

.suggestions-row {
  align-items: flex-start;
}

.form-row--split > label {
  flex: 1;
}

.form-row label {
  flex: 1;
  font-size: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.category-label {
  position: relative;
}

.category-dropdown {
  margin-top: -4px;
  margin-bottom: 4px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.98);
  border: 1px solid rgba(55, 65, 81, 0.9);
  padding: 4px;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.category-option {
  border-radius: 999px;
  border: 1px solid transparent;
  background: rgba(31, 41, 55, 0.9);
  color: #e5e7eb;
  font-size: 11px;
  padding: 3px 10px;
  cursor: pointer;
}

.category-option:hover {
  border-color: #22c55e;
  background: rgba(22, 163, 74, 0.2);
}

.suggestions-label {
  width: 72px;
  font-size: 12px;
  color: #9ca3af;
  padding-top: 4px;
}

.suggestions-list {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.suggestion-pill {
  border-radius: 999px;
  border: 1px solid rgba(55, 65, 81, 0.9);
  background: rgba(15, 23, 42, 0.95);
  color: #e5e7eb;
  font-size: 11px;
  padding: 4px 10px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

.suggestion-pill:hover {
  border-color: #22c55e;
  background: rgba(22, 163, 74, 0.16);
}

.suggestion-name {
  font-weight: 500;
}

.suggestion-meta {
  font-size: 10px;
  color: #9ca3af;
}

.dot-separator {
  margin: 0 2px;
}

input,
select {
  border-radius: 8px;
  border: 1px solid rgba(75, 85, 99, 0.9);
  background: rgba(15, 23, 42, 0.95);
  padding: 6px 8px;
  color: #e5e7eb;
  font-size: 12px;
}

.ocr-upload {
  max-width: 200px;
}

.ocr-label {
  font-size: 12px;
  margin-bottom: 4px;
}

.ocr-upload input[type='file'] {
  padding: 4px 6px;
  font-size: 11px;
}

.ocr-preview {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: #9ca3af;
}

.ocr-pill {
  border-radius: 999px;
  padding: 2px 8px;
  background: rgba(55, 65, 81, 0.9);
  font-size: 10px;
}

.ocr-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

input:focus,
select:focus {
  outline: none;
  border-color: #22c55e;
  box-shadow: 0 0 0 1px rgba(34, 197, 94, 0.7);
}

.form-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 4px;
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

.right-top {
  margin-bottom: 12px;
}

.quick-form {
  margin-top: 0;
  border-top: none;
  padding-top: 0;
}

.right-bottom {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 8px;
}

.list-header h3 {
  margin: 0 0 2px;
  font-size: 14px;
}

.filter label {
  font-size: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.filter select {
  min-width: 120px;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
}

.keyword-filter {
  min-width: 180px;
}

.tx-list {
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.9);
  border: 1px solid rgba(55, 65, 81, 0.9);
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.tx-row {
  display: flex;
  align-items: center;
  padding: 8px 10px;
  gap: 10px;
  border-bottom: 1px solid rgba(31, 41, 55, 0.9);
}

.tx-row:last-of-type {
  border-bottom: none;
}

.tx-main {
  flex: 1;
  min-width: 0;
}

.tx-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.tx-category {
  font-weight: 500;
}

.tx-note {
  font-size: 11px;
  color: #9ca3af;
}

.tx-meta {
  font-size: 11px;
  color: #9ca3af;
  display: flex;
  gap: 12px;
}

.tx-amount {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono',
    'Courier New', monospace;
  font-size: 13px;
  color: #f97373;
}

.tx-amount--income {
  color: #4ade80;
}

.tx-delete {
  border: none;
  background: none;
  color: #f97373;
  font-size: 11px;
  cursor: pointer;
  padding: 0 4px;
}
</style>

