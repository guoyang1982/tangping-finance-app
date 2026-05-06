export type CategorizationSource = 'rule' | 'history' | 'ai'

export interface CategorySuggestion {
  category: string
  confidence: number
  source: CategorizationSource
}

export interface CategorizationInput {
  description?: string
  ocrText?: string
  amount?: number
  merchant?: string
}

export interface ExpenseCategorizationService {
  /**
   * Given free-form text (手动备注、OCR 结果等)，返回若干类别建议。
   * 实现可以基于规则、本地历史记忆或外部 AI。
   */
  suggest(input: CategorizationInput): CategorySuggestion[]

  /**
   * 在用户最终选择类别后调用，用于更新本地历史记忆或上报给外部服务。
   */
  recordAssignment(input: CategorizationInput & { category: string }): void
}

function normalizeText(text?: string): string {
  return (text ?? '').toLowerCase()
}

class SimpleExpenseCategorizationService implements ExpenseCategorizationService {
  private history: Map<string, { category: string; times: number }> = new Map()

  suggest(input: CategorizationInput): CategorySuggestion[] {
    const text = normalizeText(
      `${input.description ?? ''} ${input.ocrText ?? ''} ${input.merchant ?? ''}`,
    )

    const suggestions: CategorySuggestion[] = []

    // 1. 规则：基于常见中文关键词的简单匹配
    const ruleMatches: Array<{ category: string; weight: number }> = []

    const pushRule = (kw: string[], category: string, weight = 0.7) => {
      if (kw.some((k) => text.includes(k))) {
        ruleMatches.push({ category, weight })
      }
    }

    pushRule(['外卖', '餐厅', '饭', '美团', '饿了么'], '餐饮')
    pushRule(['地铁', '公交', '打车', '滴滴', '高铁', '出租'], '交通')
    pushRule(
      ['淘宝', '京东', '拼多多', '商城', '购物', '买衣服', '衣服', '衣物', '服饰', '衣裤'],
      '购物',
    )
    pushRule(['房租', '房贷', '物业', '水费', '电费', '燃气'], '居住')
    pushRule(['医院', '挂号', '药店', '体检'], '医疗')
    pushRule(['网课', '培训', '书籍', '课程'], '学习')
    pushRule(['工资', '薪资', '发薪', 'payroll'], '工资')
    pushRule(['奖金', '提成', '年终奖'], '奖金')
    pushRule(['基金', '理财', '红利', '股息'], '投资收益')

    for (const m of ruleMatches) {
      suggestions.push({
        category: m.category,
        confidence: m.weight,
        source: 'rule',
      })
    }

    // 2. 本地历史记忆：根据出现过的文本 → 类别映射提供建议
    for (const [key, value] of this.history.entries()) {
      if (key && text.includes(key)) {
        const conf = Math.min(0.9, 0.4 + value.times * 0.1)
        suggestions.push({
          category: value.category,
          confidence: conf,
          source: 'history',
        })
      }
    }

    // 3. 去重：同一类别保留最高置信度
    const merged = new Map<string, CategorySuggestion>()
    for (const s of suggestions) {
      const existing = merged.get(s.category)
      if (!existing || s.confidence > existing.confidence) {
        merged.set(s.category, s)
      }
    }

    return Array.from(merged.values()).sort((a, b) => b.confidence - a.confidence)
  }

  recordAssignment(input: CategorizationInput & { category: string }): void {
    const text = normalizeText(`${input.description ?? ''} ${input.ocrText ?? ''} ${input.merchant ?? ''}`)
    if (!text.trim()) return

    // 简单策略：用完整文本做 key，可以根据需要改成分词
    const existing = this.history.get(text)
    if (existing) {
      existing.times += 1
      existing.category = input.category
    } else {
      this.history.set(text, { category: input.category, times: 1 })
    }
  }
}

export const expenseCategorizationService: ExpenseCategorizationService =
  new SimpleExpenseCategorizationService()

