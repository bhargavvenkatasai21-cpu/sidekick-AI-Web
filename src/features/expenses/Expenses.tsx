import { Plus, ScanLine } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAlert } from '@/shared/ui/alertContext'
import BudgetBar from './BudgetBar'
import Dialog from '@/shared/ui/Dialog'
import ExpenseDialog from './ExpenseDialog'
import ExpenseRow from './ExpenseRow'
import Loading from '@/shared/ui/Loading'
import ExpensesMenu from './ExpensesMenu'
import ScanDialog, { type Scan } from './ScanDialog'
import { useDeleteExpense } from './useDeleteExpense'
import { expensesApi } from './api'
import { serverReads } from '@/shared/lib/serverReads'
import { money } from '@/shared/lib/format'
import { thisMonth, total } from './spending'
import { message, useData } from '@/shared/lib/useData'
import { all } from '@/shared/lib/together'

export default function Expenses() {
  const { data, error, reload } = useData(() => all({ expenses: expensesApi.expenses(), budget: expensesApi.budget(), reads: serverReads() }))
  const navigate = useNavigate()
  // Add expense on Home opens the form at once.
  const fromHome = !!(useLocation().state as { add?: boolean } | null)?.add
  const [open, setOpen] = useState<{ type: 'scan' | 'budget' } | { type: 'expense'; scan?: Scan } | null>(fromHome ? { type: 'expense' } : null)
  const { toast } = useAlert()
  const askDelete = useDeleteExpense(reload)
  // Without its state, loading the page again does not open the form again.
  const close = () => { setOpen(null); if (fromHome) void navigate('/expenses', { replace: true }) }
  const saved = (done: string) => { close(); toast(done); void reload() }

  return (
    <>
      <h1 className="mb-4 text-3xl">Expenses</h1>
      <ExpensesMenu />
      {!data ? <Loading error={error} onRetry={reload} /> : <>
        {error && <p role="alert" className="mb-4 text-danger">{error}</p>}
        <div className="grid grid-cols-1 items-start gap-3 sm:gap-4 lg:grid-cols-2">
          <div className="space-y-3 sm:space-y-4">
            <section className="panel border-leaf bg-leaf text-white">
              <h2 className="font-sans text-base font-medium">Spent this month</h2>
              <p className="mt-1 mb-4 font-display text-4xl font-semibold break-words tabular-nums">{money(total(thisMonth(data.expenses)))}</p>
              <BudgetBar spent={total(thisMonth(data.expenses))} budget={data.budget} />
              <button className="mt-2 min-h-11 font-semibold underline" onClick={() => setOpen({ type: 'budget' })}>{data.budget ? `Change ${money(data.budget)} budget` : 'Set a budget'}</button>
            </section>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button className="btn" onClick={() => setOpen({ type: 'expense' })}><Plus size={18} />Add expense</button>
              <button className="btn-quiet" onClick={() => setOpen({ type: 'scan' })}><ScanLine size={18} />Scan bill or UPI</button>
            </div>
          </div>
          <section className="panel">
            <div className="flex items-center justify-between gap-3"><h2 className="text-xl">Recent expenses</h2>{data.expenses.length > 5 && <Link to="/expenses/all" className="shrink-0 py-2.5 font-semibold text-leaf underline">See all</Link>}</div>
            {data.expenses.length ? <ul>{data.expenses.slice(0, 5).map((e) => <ExpenseRow key={e.id} expense={e} onDelete={() => askDelete(e)} />)}</ul>
              : <p className="py-6 text-muted">No expenses yet. Add your first one to see it here.</p>}
          </section>
        </div>
      </>}
      {open?.type === 'scan' && data && <ScanDialog reads={data.reads} onClose={close} onDone={(scan) => setOpen({ type: 'expense', scan })} />}
      {open?.type === 'expense' && <ExpenseDialog scan={open.scan} onClose={close} onSaved={() => saved('Expense saved')} />}
      {open?.type === 'budget' && data && <BudgetDialog budget={data.budget} onClose={close} onSaved={() => saved('Budget saved')} />}
    </>
  )
}

function BudgetDialog({ budget, onClose, onSaved }: { budget: number; onClose: () => void; onSaved: () => void }) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const amount = Number(new FormData(e.currentTarget).get('budget'))
    setSaving(true); setError('')
    try { await expensesApi.setBudget(amount); onSaved() } catch (err) { setError(message(err)); setSaving(false) }
  }
  return (
    <Dialog title="Monthly budget" onClose={onClose}>
      <form onSubmit={save}><fieldset disabled={saving} className="min-w-0 space-y-4">
        <label className="block space-y-1 font-medium">Budget (₹)<input className="field" name="budget" type="number" min="1" max="10000000" step="0.01" required defaultValue={budget || ''} /></label>
        <p className="text-sm text-muted">You’ll see a warning when you have used 80%.</p>
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button className="btn w-full">{saving ? 'Saving…' : 'Save budget'}</button>
      </fieldset></form>
    </Dialog>
  )
}
