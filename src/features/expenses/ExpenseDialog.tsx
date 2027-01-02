import { useState, type FormEvent } from 'react'
import { expensesApi } from './api'
import { billWhen, isFuture, rightNow } from '@/shared/lib/calendar'
import { CATEGORIES, type Category } from './types'
import { message } from '@/shared/lib/useData'
import Dialog from '@/shared/ui/Dialog'
import type { Scan } from './ScanDialog'
import WhenField from '@/shared/ui/WhenField'

/** The form for a new expense. After a scan it opens already filled in. */
export default function ExpenseDialog({ scan, onClose, onSaved }: { scan?: Scan; onClose: () => void; onSaved: () => void }) {
  const bill = scan?.bill
  const [when, setWhen] = useState(() => (bill && billWhen(bill.date, bill.time)) ?? rightNow())
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    if (isFuture(when)) return setError('Choose a time that has already passed.')
    setSaving(true); setError('')
    try {
      await expensesApi.addExpense({ title: String(f.get('title')).trim() || 'Expense', amount: Number(f.get('amount')), ...when, category: f.get('category') as Category })
      onSaved()
    } catch (err) { setError(message(err)); setSaving(false) }
  }
  return (
    <Dialog title="Add expense" onClose={onClose}>
      <form onSubmit={save}><fieldset disabled={saving} className="min-w-0 space-y-4">
        {scan && <p role="status" className="rounded-xl bg-mint p-3 text-sm">
          {bill ? `Filled in from your picture. Check every detail before you save.${bill.amount === null ? ' The amount was not clear, so enter it yourself.' : ''}${bill.date && !bill.time ? ' The picture shows no time, so set it yourself.' : ''}`
            : `${scan.problem ? `${scan.problem} ` : ''}The picture is saved in your vault. Enter the details from it here.`}
        </p>}
        <label className="block space-y-1 font-medium">Amount (₹)<input className="field" name="amount" type="number" inputMode="decimal" min="0.01" max="10000000" step="0.01" required defaultValue={bill?.amount ?? ''} /></label>
        <label className="block space-y-1 font-medium">What was it for?<input className="field" name="title" required maxLength={80} defaultValue={bill?.title ?? ''} /></label>
        <label className="block space-y-1 font-medium">Category<select className="field" name="category" defaultValue={bill?.category ?? CATEGORIES[0]}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <WhenField value={when} onChange={(w) => { setWhen(w); setError('') }} />
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button className="btn w-full">{saving ? 'Saving…' : 'Save expense'}</button>
      </fieldset></form>
    </Dialog>
  )
}
