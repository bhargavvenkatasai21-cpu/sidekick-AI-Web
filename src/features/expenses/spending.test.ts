import { beforeEach, describe, expect, it, vi } from 'vitest'
import { expense } from '@/test/fakeServer'
import { answerQuestion, byCategory, thisMonth, thisWeek, topCategory, total } from './spending'

describe('spending', () => {
  // Saturday 26 December 2026.
  beforeEach(() => { vi.useFakeTimers({ now: new Date(2026, 11, 26, 12) }) })
  const list = [
    expense({ amount: 10, date: '2026-12-26' }), expense({ amount: 20, date: '2026-12-25', category: 'Travel' }),
    expense({ amount: 40, date: '2026-12-21' }), expense({ amount: 80, date: '2026-12-20' }),
    expense({ amount: 160, date: '2026-12-01', category: 'Rent' }), expense({ amount: 320, date: '2026-11-30', category: 'Study' }),
  ]
  it('adds without tiny decimal errors', () => {
    expect(total([expense({ amount: 0.1 }), expense({ amount: 0.2 })])).toBe(0.3)
    expect(total([])).toBe(0)
  })
  it('knows this month, and this week from Monday', () => {
    expect(total(thisMonth(list))).toBe(310)
    expect(total(thisWeek(list))).toBe(70)
  })
  it('counts Sunday as the end of the week', () => {
    vi.setSystemTime(new Date(2026, 11, 27, 12))
    expect(total(thisWeek(list))).toBe(70)
  })
  it('groups by category', () => {
    expect(byCategory(list).map((c) => c.sum)).toEqual([130, 20, 160, 320, 0])
    expect(topCategory(list)).toEqual({ name: 'Study', sum: 320 })
  })
  it.each([
    ['How much did I spend today?', '₹10 today, across 1 expense.'],
    ['spending yesterday', '₹20 yesterday, across 1 expense.'],
    ['food this week', '₹50 on food this week, across 2 expenses.'],
    ['last week', '₹80 last week, across 1 expense.'],
    ['last month', '₹320 last month, across 1 expense.'],
    ['How much was my rent?', '₹160 on rent this month, across 1 expense.'],
    ['How much on groceries?', '₹130 on food this month, across 3 expenses.'],
    ['How much on buses?', '₹20 on travel this month, across 1 expense.'],
  ])('answers “%s”', (q, a) => expect(answerQuestion(q, list)).toBe(`You spent ${a}`))
  it.each(['What is my current spending?', 'Great, how much in total?', 'different message please', 'my business spending'])('does not read a category into “%s”', (q) =>
    expect(answerQuestion(q, list)).toBe('You spent ₹310 this month, across 5 expenses.'))
  it('says when there is nothing', () => expect(answerQuestion('books today', list)).toBe('You have no spending recorded on study today.'))
})
