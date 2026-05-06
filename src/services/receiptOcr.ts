import Tesseract from 'tesseract.js'

export interface ReceiptOcrResult {
  /**
   * 原始识别文本（包含换行）
   */
  rawText: string

  /**
   * 按行拆分且去除空行后的文本
   */
  lines: string[]
}

export interface ReceiptOcrOptions {
  /**
   * 识别语言，默认为中英混合。
   * 参考 Tesseract.js 语言包，例如：'chi_sim', 'eng', 'chi_sim+eng'
   */
  lang?: string

  /**
   * 可选的进度回调，0–1 之间。
   */
  onProgress?: (progress: number) => void
}

export interface ReceiptOcrService {
  /**
   * 对票据图片执行 OCR，返回基础文本结果。
   *
   * - `source` 可以是：
   *   - 浏览器中的 `File` / `Blob`
   *   - 图片 URL 或 data URL 字符串
   */
  recognize(source: File | Blob | string, options?: ReceiptOcrOptions): Promise<ReceiptOcrResult>
}

class TesseractReceiptOcrService implements ReceiptOcrService {
  async recognize(source: File | Blob | string, options?: ReceiptOcrOptions): Promise<ReceiptOcrResult> {
    const lang = options?.lang ?? 'chi_sim+eng'

    const { data } = await Tesseract.recognize(source as any, lang, {
      logger: (m) => {
        if (m.status === 'recognizing text' && typeof m.progress === 'number') {
          options?.onProgress?.(m.progress)
        }
      },
    })

    const rawText = (data.text ?? '').trim()
    const lines = rawText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)

    return { rawText, lines }
  }
}

export const receiptOcrService: ReceiptOcrService = new TesseractReceiptOcrService()

