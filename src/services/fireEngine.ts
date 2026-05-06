export interface FireLifestyleLevel {
  label: 'lean' | 'standard' | 'fat'
  /**
   * 年生活支出（以当前币值计）
   */
  annualSpending: number
}

export interface FireConfig {
  /**
   * 基准年生活支出（通常来自历史支出均值或用户输入）
   */
  baseAnnualSpending: number
  /**
   * 养老金每年可提供的现金流（名义值）
   */
  annualPension: number
  /**
   * 养老金起领年龄（可选）。
   * 如果目标躺平年龄早于该年龄，则在计算躺平本金时不扣减养老金。
   * 为空时默认为立即可用。
   */
  pensionStartAge?: number
  /**
   * 安全提取率，例如 0.03 ~ 0.04
   */
  safeWithdrawalRate: number
  /**
   * 年通胀率假设，例如 0.02 ~ 0.03
   */
  inflationRate: number
  /**
   * 当前可用于 FIRE 的资产（净资产中用于躺平的部分）
   */
  currentFireAssets: number
  /**
   * 当前年龄与目标躺平年龄（用于推导剩余年限）
   */
  currentAge: number
  targetFireAge: number
}

export interface FireProgress {
  /**
   * 三档生活水平（精简 / 标准 / 富足）对应的年支出
   */
  lifestyles: {
    lean: FireLifestyleLevel
    standard: FireLifestyleLevel
    fat: FireLifestyleLevel
  }
  /**
   * 选中的目标档位（默认 standard）对应的目标本金
   */
  targetPrincipal: number
  currentAssets: number
  /**
   * 当前 FIRE 进度 0–1
   */
  progress: number
  yearsToTarget: number
  /**
   * 为在目标年龄前达成所需的建议月度储蓄额
   */
  requiredMonthlySaving: number
}

/**
 * 与 {@link calculateFireProgress} 一致：若目标躺平年龄早于养老金起领年龄，
 * 则在估算所需本金时不扣减养老金（退休初期需完全靠资产覆盖支出）。
 */
export function effectiveAnnualPensionForWithdrawal(
  annualPension: number,
  pensionStartAge: number | undefined | null,
  targetFireAge: number,
): number {
  if (pensionStartAge == null || targetFireAge >= pensionStartAge) {
    return Math.max(0, annualPension)
  }
  return 0
}

export function deriveLifestyles(baseAnnualSpending: number): FireProgress['lifestyles'] {
  const base = Math.max(0, baseAnnualSpending)
  return {
    lean: {
      label: 'lean',
      annualSpending: base * 0.7,
    },
    standard: {
      label: 'standard',
      annualSpending: base,
    },
    fat: {
      label: 'fat',
      annualSpending: base * 1.3,
    },
  }
}

export function calculateFireProgress(config: FireConfig): FireProgress {
  const lifestyles = deriveLifestyles(config.baseAnnualSpending)

  const effectivePension = effectiveAnnualPensionForWithdrawal(
    config.annualPension,
    config.pensionStartAge,
    config.targetFireAge,
  )

  const standardNetSpend = Math.max(
    0,
    lifestyles.standard.annualSpending - effectivePension,
  )
  const swr = Math.max(0.01, config.safeWithdrawalRate)
  const targetPrincipal = standardNetSpend / swr

  const currentAssets = Math.max(0, config.currentFireAssets)
  const progress = targetPrincipal > 0 ? Math.min(1, currentAssets / targetPrincipal) : 0

  const yearsToTarget = Math.max(0, config.targetFireAge - config.currentAge)
  let requiredMonthlySaving = 0
  if (yearsToTarget > 0 && currentAssets < targetPrincipal) {
    const months = yearsToTarget * 12
    requiredMonthlySaving = (targetPrincipal - currentAssets) / months
  }

  return {
    lifestyles,
    targetPrincipal,
    currentAssets,
    progress,
    yearsToTarget,
    requiredMonthlySaving,
  }
}

