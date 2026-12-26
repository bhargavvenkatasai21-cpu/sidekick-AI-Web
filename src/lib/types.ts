export const CATEGORIES = ['Food', 'Travel', 'Rent', 'Study', 'Other'] as const
export type Category = (typeof CATEGORIES)[number]

export interface User { name: string; email: string }

export interface NewExpense { title: string; amount: number; date: string; category: Category }
export interface Expense extends NewExpense { id: string }

/** Times are ISO strings, as the backend sends them. */
export interface Share { token: string; pin: string; expiresAt: string; attemptsLeft: number }

export type FileKind = 'Notes' | 'Bill' | 'Resume' | 'Report'
export interface SharedFile { name: string; size: number; kind: FileKind }
export interface VaultFile extends SharedFile {
  id: string
  type: string
  uploadedAt: string
  warning: string | null
  share: Share | null
}

export interface Answer { question: string; text: string; seconds: number }
export interface Report {
  id: string
  source: string
  answers: (Answer & { words: number; fillers: number })[]
  tips: string[]
}
