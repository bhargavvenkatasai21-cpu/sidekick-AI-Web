import { Camera, Plus } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import BudgetBar from '../components/BudgetBar'
import CategoryBars from '../components/CategoryBars'
import Dialog from '../components/Dialog'
import ExpenseRow from '../components/ExpenseRow'
import { api } from '../lib/api'
import { dayKey, money } from '../lib/format'
import { answerQuestion, thisMonth, total } from '../lib/spending'
import { CATEGORIES, type Category, type Expense } from '../lib/types'
import { message, useData } from '../lib/useData'

type Open = { type: 'expense'; photoSaved?: boolean } | { type: 'budget' } | { type: 'delete'; expense: Expense } | null

export default function Expenses() {
  const { data, error, reload } = useData(async () => ({ expenses: await api.expenses(), budget: await api.budget() }))
  const [open, show] = useState<Open>(null)
  const [filter, setFilter] = useState<Category | 'All'>('All')
  const [scanning, setScanning] = useState(false)
  const [problem, setProblem] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [answer, setAnswer] = useState('')
  const picker = useRef<HTMLInputElement>(null)

  const setOpen = (next: Open) => { setFormError(''); show(next) }

  if (!data) return error ? <p role="alert">{error}</p> : <p>Loading…</p>
  const month = thisMonth(data.expenses)
  const spent = total(month)
  const shown = data.expenses.filter((e) => filter === 'All' || e.category === filter)

  async function scan(file?: File) {
    if (!file) return
    setScanning(true); setProblem('')
    try { await api.upload(file, 'Bill'); setOpen({ type: 'expense', photoSaved: true }) }
    catch (e) { setProblem(message(e)) }
    finally { setScanning(false) }
  }
  async function act(action: () => Promise<unknown>) {
    setSaving(true); setFormError('')
    try { await action(); setOpen(null); setAnswer(''); await reload() }
    catch (e) { setFormError(message(e)) }
    finally { setSaving(false) }
  }
  async function saveExpense(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    await act(() => api.addExpense({
      title: String(f.get('title')).trim() || 'Expense', amount: Number(f.get('amount')),
      date: String(f.get('date')), category: f.get('category') as Category,
    }))
  }
  async function saveBudget(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const amount = Number(new FormData(e.currentTarget).get('budget'))
    await act(() => api.setBudget(amount))
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Expenses</h1>
        <div className="flex gap-2">
          <input ref={picker} type="file" accept="image/*" hidden onChange={(e) => { void scan(e.target.files?.[0]); e.target.value = '' }} />
          <button className="btn-quiet" disabled={scanning} onClick={() => picker.current?.click()}><Camera size={18} />{scanning ? 'Saving…' : 'Bill photo'}</button>
          <button className="btn" onClick={() => setOpen({ type: 'expense' })}><Plus size={18} />Add</button>
        </div>
      </div>
      {(problem || error) && <p role="alert" className="mb-4 text-danger">{problem || error}</p>}
      <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-3">
          <section className="panel border-leaf bg-leaf text-white">
            <h2 className="font-sans text-base font-medium">Spent this month</h2>
            <p className="mt-1 mb-4 font-display text-3xl font-semibold break-words tabular-nums xl:text-4xl">{money(spent)}</p>
            <BudgetBar spent={spent} budget={data.budget} />
            <button className="mt-2 min-h-11 font-semibold underline" onClick={() => setOpen({ type: 'budget' })}>{data.budget ? `Change ${money(data.budget)} budget` : 'Set a budget'}</button>
          </section>
          <section className="panel">
            <h2 className="mb-3 text-xl">By category</h2>
            <CategoryBars expenses={month} />
          </section>
          <form className="panel" onSubmit={(e) => { e.preventDefault(); setAnswer(answerQuestion(String(new FormData(e.currentTarget).get('q')), data.expenses)) }}>
            <label htmlFor="q" className="font-display text-xl font-semibold">Ask about your spending</label>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row lg:flex-col">
              <textarea id="q" name="q" required rows={2} maxLength={200} className="field resize-none" defaultValue="How much did I spend on food this week?" />
              <button className="btn">Ask</button>
            </div>
            <p aria-live="polite" className={answer ? 'mt-3 font-medium' : ''}>{answer}</p>
          </form>
        <section className="panel lg:col-span-3">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="text-xl">All spending</h2>
            <select aria-label="Filter by category" className="field w-auto" value={filter} onChange={(e) => setFilter(e.target.value as Category | 'All')}>
              <option>All</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          {shown.length ? <ul>{shown.map((e) => <ExpenseRow key={e.id} expense={e} onDelete={() => setOpen({ type: 'delete', expense: e })} />)}</ul>
            : <p className="py-6 text-muted">No expenses here yet. Use Add to enter one.</p>}
        </section>
      </div>

      {open?.type === 'expense' && (
        <Dialog title="Add expense" onClose={() => setOpen(null)}>
          <form onSubmit={saveExpense} className="space-y-4">
            {open.photoSaved && <p className="rounded-xl bg-mint p-3 text-sm">The photo is saved in your vault. Enter the details from the bill.</p>}
            <label className="block space-y-1 font-medium">Amount (₹)<input className="field" name="amount" type="number" inputMode="decimal" min="0.01" max="10000000" step="0.01" required /></label>
            <label className="block space-y-1 font-medium">What was it for?<input className="field" name="title" required maxLength={80} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 font-medium">Category<select className="field" name="category">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className="block space-y-1 font-medium">Date<input className="field" name="date" type="date" required max={dayKey()} defaultValue={dayKey()} /></label>
            </div>
            {formError && <p role="alert" className="text-danger">{formError}</p>}
            <button className="btn w-full" disabled={saving}>Save expense</button>
          </form>
        </Dialog>
      )}
      {open?.type === 'budget' && (
        <Dialog title="Monthly budget" onClose={() => setOpen(null)}>
          <form onSubmit={saveBudget} className="space-y-4">
            <label className="block space-y-1 font-medium">Budget (₹)<input className="field" name="budget" type="number" min="1" max="10000000" step="0.01" required defaultValue={data.budget || ''} /></label>
            <p className="text-sm text-muted">You’ll see a warning when you have used 80%.</p>
            {formError && <p role="alert" className="text-danger">{formError}</p>}
            <button className="btn w-full" disabled={saving}>Save budget</button>
          </form>
        </Dialog>
      )}
      {open?.type === 'delete' && (
        <Dialog title="Delete this expense?" onClose={() => setOpen(null)}>
          <p className="mb-5">{open.expense.title}, {money(open.expense.amount)}. This can’t be undone.</p>
          {formError && <p role="alert" className="mb-4 text-danger">{formError}</p>}
          <button className="btn w-full bg-danger! hover:opacity-90" disabled={saving} onClick={() => act(() => api.deleteExpense(open.expense.id))}>Delete expense</button>
        </Dialog>
      )}
    </>
  )
}
