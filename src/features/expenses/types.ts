export const CATEGORIES = ['Food', 'Travel', 'Rent', 'Study', 'Other'] as const
export type Category = (typeof CATEGORIES)[number]
export interface NewExpense { title: string; amount: number; date: string; time: string | null; category: Category }
export interface Expense extends NewExpense { id: string }
/** What was read from a bill or payment. Anything unclear is null. */
export interface BillReading { title: string | null; amount: number | null; date: string | null; time: string | null; category: Category | null }
