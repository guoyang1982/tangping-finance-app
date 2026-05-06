import { ref, watch } from 'vue'

export type AccountType = 'cash' | 'bank' | 'investment' | 'other'
export type TxKind = 'income' | 'expense'

export interface Account {
  id: number
  name: string
  type: AccountType
  currency: string
  balance: number
  isActive: boolean
}

export interface Transaction {
  id: number
  accountId: number
  amount: number
  type: TxKind
  category: string
  occurredAt: string
  note?: string
}

const STORAGE_KEY = 'tp_ledger_v1'

export const accounts = ref<Account[]>([])

export const transactions = ref<Transaction[]>([])

function loadFromStorage() {
  if (typeof window === 'undefined') return
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) return
  try {
    const parsed = JSON.parse(raw) as {
      accounts?: Account[]
      transactions?: Transaction[]
    }
    if (Array.isArray(parsed.accounts) && parsed.accounts.length) {
      accounts.value = parsed.accounts
    }
    if (Array.isArray(parsed.transactions) && parsed.transactions.length) {
      transactions.value = parsed.transactions
    }
  } catch (e) {
    console.error('加载账本本地数据失败', e)
  }
}

loadFromStorage()

if (typeof window !== 'undefined') {
  watch(
    [accounts, transactions],
    ([nextAccounts, nextTransactions]) => {
      try {
        const payload = {
          version: 1,
          accounts: nextAccounts,
          transactions: nextTransactions,
        }
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
      } catch (e) {
        console.error('保存账本本地数据失败', e)
      }
    },
    { deep: true },
  )
}

