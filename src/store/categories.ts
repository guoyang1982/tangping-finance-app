import { ref } from 'vue'

export type CategoryKind = 'income' | 'expense'

export type CategoryTag = 'none' | 'rigid' | 'flexible' | 'work'

export interface Category {
  id: number
  name: string
  kind: CategoryKind
  isDefault: boolean
  active: boolean
  /**
   * 轻量级标签，用于区分刚性支出 / 可选支出 / 工作相关收入。
   * - rigid: 刚性支出（房租房贷、通勤、基础生活）
   * - flexible: 可选支出（娱乐、购物、旅游等）
   * - work: 工作相关收入（工资、奖金等）
   * - none: 未标记或不参与躺平相关分析
   */
  tag?: CategoryTag
}

export const categories = ref<Category[]>([
  // 默认支出类别
  { id: 1, name: '餐饮', kind: 'expense', isDefault: true, active: true, tag: 'rigid' },
  { id: 2, name: '交通', kind: 'expense', isDefault: true, active: true, tag: 'rigid' },
  { id: 3, name: '居住', kind: 'expense', isDefault: true, active: true, tag: 'rigid' },
  { id: 4, name: '购物', kind: 'expense', isDefault: true, active: true, tag: 'flexible' },
  { id: 5, name: '娱乐', kind: 'expense', isDefault: true, active: true, tag: 'flexible' },
  { id: 6, name: '医疗', kind: 'expense', isDefault: true, active: true, tag: 'rigid' },
  { id: 7, name: '学习', kind: 'expense', isDefault: true, active: true, tag: 'flexible' },
  // 默认收入类别
  { id: 101, name: '工资', kind: 'income', isDefault: true, active: true, tag: 'work' },
  { id: 102, name: '奖金', kind: 'income', isDefault: true, active: true, tag: 'work' },
  { id: 103, name: '投资收益', kind: 'income', isDefault: true, active: true, tag: 'none' },
  { id: 104, name: '其他收入', kind: 'income', isDefault: true, active: true, tag: 'none' },
])

