import { useState } from 'react'
import ExpenseRow from './ExpenseRow'
import Loading from '@/shared/ui/Loading'
import ExpensesMenu from './ExpensesMenu'
import { useDeleteExpense } from './useDeleteExpense'
import { expensesApi } from './api'
import { money } from '@/shared/lib/format'
import { total } from './spending'
import { CATEGORIES, type Category } from './types'
import { useData } from '@/shared/lib/useData'

export default function AllExpenses() {
  const { data, error, reload } = useData(expensesApi.expenses)
  const [filter, setFilter] = useState<Category | 'All'>('All')
  const askDelete = useDeleteExpense(reload)
  const shown = data?.filter((e) => filter === 'All' || e.category === filter) ?? []
  return (
    <>
      <h1 className="mb-4 text-3xl">Expenses</h1>
      <ExpensesMenu />
      {!data ? <Loading error={error} onRetry={reload} /> : <>
        {error && <p role="alert" className="mb-4 text-danger">{error}</p>}
        <section className="panel">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
            <p className="font-medium">{money(total(shown))} in total</p>
            <select aria-label="Filter by category" className="field w-auto" value={filter} onChange={(e) => setFilter(e.target.value as Category | 'All')}>
              <option>All</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          {shown.length ? <ul>{shown.map((e) => <ExpenseRow key={e.id} expense={e} onDelete={() => askDelete(e)} />)}</ul>
            : <p className="py-6 text-muted">No expenses here yet.</p>}
        </section>
      </>}
    </>
  )
}
