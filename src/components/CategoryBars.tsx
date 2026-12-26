import { money } from '../lib/format'
import { byCategory, total } from '../lib/spending'
import type { Expense } from '../lib/types'

export default function CategoryBars({ expenses }: { expenses: Expense[] }) {
  const all = total(expenses)
  return (
    <ul className="space-y-3">
      {byCategory(expenses).map(({ name, sum }) => (
        <li key={name}>
          <div className="mb-1 flex justify-between gap-3"><span>{name}</span><span className="tabular-nums">{money(sum)}</span></div>
          <div className="h-2 rounded-full bg-paper"><div className="h-full rounded-full bg-leaf" style={{ width: `${all ? (sum / all) * 100 : 0}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}
