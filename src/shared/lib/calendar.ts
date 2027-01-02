import { dayKey } from './format'

/** A local day (YYYY-MM-DD) and a local time (HH:MM, 24-hour), as the backend stores them. */
export interface When { date: string; time: string }

const two = (n: number) => String(n).padStart(2, '0')
const parse = (key: string) => new Date(`${key}T00:00:00`)

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const timeKey = (d = new Date()) => `${two(d.getHours())}:${two(d.getMinutes())}`
export const rightNow = (): When => { const d = new Date(); return { date: dayKey(d), time: timeKey(d) } }
export const isFuture = (w: When) => { const now = rightNow(); return `${w.date} ${w.time}` > `${now.date} ${now.time}` }

export function addDays(key: string, days: number) {
  const d = parse(key)
  d.setDate(d.getDate() + days)
  return dayKey(d)
}
/** Months are YYYY-MM. */
export function addMonths(month: string, months: number) {
  const [y, m] = month.split('-').map(Number)
  return dayKey(new Date(y, m - 1 + months, 1)).slice(0, 7)
}
/** The month in rows of seven, Monday first, with null for the empty squares. */
export function monthGrid(month: string) {
  const [y, m] = month.split('-').map(Number)
  const blanks = (new Date(y, m - 1, 1).getDay() + 6) % 7
  const days = new Date(y, m, 0).getDate()
  const cells = [...Array<null>(blanks).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${two(i + 1)}`)]
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
}
export const monthName = (month: string) => parse(`${month}-01`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
export const longDate = (key: string) => parse(key).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })

/** 12-hour parts for the clock, and back to HH:MM. */
export function clockParts(time: string) {
  const [h, m] = time.split(':').map(Number)
  return { hour: h % 12 || 12, minute: m, pm: h >= 12 }
}
export const toTime = ({ hour, minute, pm }: { hour: number; minute: number; pm: boolean }) => `${two((hour % 12) + (pm ? 12 : 0))}:${two(minute)}`
/** When a bill was paid. Bills without a time get noon, or now if noon is still to come. */
export function billWhen(date: string | null, time: string | null): When | undefined {
  if (!date) return undefined
  const when = { date, time: time ?? '12:00' }
  return isFuture(when) ? undefined : when
}
