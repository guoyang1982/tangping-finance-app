/// <reference types="vite/client" />

declare const __APP_VERSION__: string

// 简单声明路径别名模块，避免 TS 报错找不到模块。
declare module '@/services/receiptOcr'
declare module '@/services/expenseCategorization'

