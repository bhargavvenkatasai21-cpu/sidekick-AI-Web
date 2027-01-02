import { dayKey, money } from '@/shared/lib/format'
import { CATEGORIES, type Expense } from './types'

/** Rounded to the paisa, because adding decimals leaves tiny errors (0.1 + 0.2 is not quite 0.3). */
export const total = (list: Expense[]) => Math.round(list.reduce((sum, e) => sum + e.amount, 0) * 100) / 100
export const thisMonth = (list: Expense[]) => list.filter((e) => e.date.startsWith(dayKey().slice(0, 7)))

// Whole words only: “current” is not rent, and “great” is not eat.
const WORDS: Record<string, RegExp> = {
  Food: /\b(foods?|eat|eating|ate|mess|grocery|groceries|lunch|dinner|breakfast|snacks?)\b/,
  Travel: /\b(travel|travell?ing|bus|buses|autos?|trains?|cabs?|petrol)\b/,
  Rent: /\b(rent|hostel fees?|pg)\b/,
  Study: /\b(study|studies|studying|books?|notebooks?|stationery|prints?|printing|printouts?)\b/,
  Other: /\bother\b/,
}

/** Answers simple spending questions on this device, for when the server can’t. */
export function answerQuestion(question: string, expenses: Expense[]) {
  const q = question.toLowerCase()
  const category = CATEGORIES.find((c) => WORDS[c].test(q))
  const now = new Date()
  let from = new Date(now.getFullYear(), now.getMonth(), 1)
  let to = now
  let period = 'this month'
  if (/today/.test(q)) { from = now; period = 'today' }
  else if (/yesterday/.test(q)) {
    from = to = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
    period = 'yesterday'
  } else if (/last month/.test(q)) {
    from = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    to = new Date(now.getFullYear(), now.getMonth(), 0)
    period = 'last month'
  } else if (/week/.test(q)) {
    const sinceMonday = (now.getDay() + 6) % 7
    const last = /last week/.test(q)
    from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - sinceMonday - (last ? 7 : 0))
    if (last) to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 6)
    period = last ? 'last week' : 'this week'
  }
  const hits = expenses.filter((e) => e.date >= dayKey(from) && e.date <= dayKey(to) && (!category || e.category === category))
  const on = category ? ` on ${category.toLowerCase()}` : ''
  if (!hits.length) return `You have no spending recorded${on} ${period}.`
  return `You spent ${money(total(hits))}${on} ${period}, across ${hits.length} ${hits.length === 1 ? 'expense' : 'expenses'}.`
}

/** From Monday to today. */
export function thisWeek(list: Expense[]) {
  const now = new Date()
  const monday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)))
  return list.filter((e) => e.date >= monday && e.date <= dayKey())
}
export const byCategory = (list: Expense[]) =>
  CATEGORIES.map((name) => ({ name, sum: total(list.filter((e) => e.category === name)) }))
export const topCategory = (list: Expense[]) => byCategory(list).reduce((a, b) => (b.sum > a.sum ? b : a))
