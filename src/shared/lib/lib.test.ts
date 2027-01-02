import { describe, expect, it, vi } from 'vitest'
import { addDays, addMonths, clockParts, isFuture, monthGrid, toTime } from './calendar'
import { clock, clockTime, count, dayKey, fileSize, money, shortDate, whenText } from './format'
import { MAX_SHARE } from './http'

describe('format', () => {
  it('shows rupees the Indian way, with paise only when needed', () => {
    expect(money(120)).toBe('₹120')
    expect(money(120.5)).toBe('₹120.50')
    expect(money(1234567)).toBe('₹12,34,567')
  })
  it('uses the local date, also just after midnight', () => {
    expect(dayKey(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05')
    expect(shortDate('2026-12-26')).toBe('26 Dec')
  })
  it('shows sizes, times and plurals', () => {
    expect([fileSize(12), fileSize(2048), fileSize(MAX_SHARE)]).toEqual(['12 B', '2 KB', '50.0 MB'])
    expect([clock(5), clock(65)]).toEqual(['0:05', '1:05'])
    expect([count(0, 'word'), count(1, 'word'), count(2, 'word')]).toEqual(['0 words', '1 word', '2 words'])
  })
})

describe('calendar', () => {
  it('lays out months from Monday, also in leap years', () => {
    expect(monthGrid('2026-12')[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
    expect(monthGrid('2026-02').flat().filter(Boolean)).toHaveLength(28)
    expect(monthGrid('2028-02').flat().filter(Boolean)).toHaveLength(29)
    for (let m = 1; m <= 12; m++) for (const week of monthGrid(`2027-${String(m).padStart(2, '0')}`)) expect(week).toHaveLength(7)
  })
  it('moves across months and years', () => {
    expect([addDays('2026-12-31', 1), addDays('2026-03-01', -1)]).toEqual(['2027-01-01', '2026-02-28'])
    expect([addMonths('2026-12', 1), addMonths('2026-01', -1)]).toEqual(['2027-01', '2025-12'])
  })
  it.each([['00:00', 12, false, '12:00 am'], ['00:05', 12, false, '12:05 am'], ['11:59', 11, false, '11:59 am'], ['12:00', 12, true, '12:00 pm'], ['16:05', 4, true, '4:05 pm'], ['23:59', 11, true, '11:59 pm']])('reads %s and writes it back', (time, hour, pm, shown) => {
    const parts = clockParts(time)
    expect(parts).toMatchObject({ hour, pm })
    expect(toTime(parts)).toBe(time)
    expect(clockTime(time)).toBe(shown)
  })
  it('knows what has not happened yet', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 26, 16, 5) })
    expect(isFuture({ date: '2026-12-26', time: '16:05' })).toBe(false)
    expect(isFuture({ date: '2026-12-26', time: '16:06' })).toBe(true)
    expect(isFuture({ date: '2026-12-25', time: '23:59' })).toBe(false)
    expect([whenText('2026-12-26', '16:05'), whenText('2026-12-25', null)]).toEqual(['Today, 4:05 pm', '25 Dec'])
  })
})
