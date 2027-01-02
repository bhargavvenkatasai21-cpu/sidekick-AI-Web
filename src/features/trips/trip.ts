import { money } from '@/shared/lib/format'
import type { Trip, TripBill } from './types'

/** What a balance means for me: above 0 I get money back, below 0 I owe. */
export const balanceText = (n: number) => (n > 0 ? `You get back ${money(n)}` : n < 0 ? `You owe ${money(-n)}` : 'You’re settled')
/** The same for someone else, in a table. */
export const resultText = (n: number) => (n > 0 ? `Gets ${money(n)}` : n < 0 ? `Pays ${money(-n)}` : 'Settled')

export const nameIn = (trip: Trip, username: string) => (username === trip.me ? 'You' : trip.members.find((m) => m.username === username)?.name ?? `@${username}`)

/** “Chitra pays Bala”, “You pay Bala” or “Bala pays you”. */
export const paysText = (trip: Trip, from: string, to: string, past = false) =>
  `${nameIn(trip, from)} ${past ? 'paid' : from === trip.me ? 'pay' : 'pays'} ${to === trip.me ? 'you' : nameIn(trip, to)}`

/** “₹100 each for 3 people”, or the names when the bill is not for everyone. */
export function splitText(trip: Trip, bill: TripBill) {
  const n = bill.parts.length
  if (n === 1) return `Only for ${nameIn(trip, bill.parts[0].username).replace(/^You$/, 'you')}`
  const everyone = n === trip.members.filter((m) => m.joined).length
  return `${money(bill.amount / n)} each for ${everyone ? `all ${n}` : bill.parts.map((p) => nameIn(trip, p.username).replace(/^You$/, 'you')).join(', ')}`
}
