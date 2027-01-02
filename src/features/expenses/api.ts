import { dayKey } from '@/shared/lib/format'
import { json, READING, send, upload, withFile } from '@/shared/lib/http'
import type { BillReading, Expense, NewExpense } from './types'

export const expensesApi = {
  expenses: () => json<Expense[]>('GET', '/expenses'),
  addExpense: (e: NewExpense) => json<Expense>('POST', '/expenses', e),
  deleteExpense: (id: string) => send('DELETE', `/expenses/${id}`),
  /** 0 means no budget has been set. */
  budget: async () => (await json<{ amount: number }>('GET', '/budget')).amount,
  setBudget: (amount: number) => send('PUT', '/budget', { amount }),
  /** Only the question goes to Google, never the expenses. */
  ask: async (question: string) => (await json<{ answer: string }>('POST', '/expenses/ask', { question, today: dayKey() }, false, { limit: READING })).answer,
  /** Google reads the picture. The server does not keep it. */
  readBill: (photo: File) => upload<BillReading>('/expenses/read-bill', withFile(photo, 'Bill'), READING),
}
