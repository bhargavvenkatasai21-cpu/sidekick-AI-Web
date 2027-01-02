import { Trash2 } from 'lucide-react'
import { money, whenText } from '@/shared/lib/format'
import type { Expense } from './types'

export default function ExpenseRow({ expense: e, onDelete }: { expense: Expense; onDelete?: () => void }) {
  return (
    <li className="flex min-h-15 items-center gap-3 border-b border-line py-2 last:border-0">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{e.title}</p>
        <p className="text-sm text-muted">{e.category}, {whenText(e.date, e.time)}</p>
      </div>
      <span className="font-semibold tabular-nums">{money(e.amount)}</span>
      {onDelete && <button className="icon-btn" aria-label={`Delete ${e.title}`} onClick={onDelete}><Trash2 size={18} /></button>}
    </li>
  )
}
