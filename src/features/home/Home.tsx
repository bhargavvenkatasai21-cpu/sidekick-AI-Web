import { FolderLock, Mic, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import BudgetBar from '@/features/expenses/BudgetBar'
import ExpenseRow from '@/features/expenses/ExpenseRow'
import Loading from '@/shared/ui/Loading'
import { expensesApi } from '@/features/expenses/api'
import { vault } from '@/features/vault/vaultFiles'
import { money } from '@/shared/lib/format'
import { thisMonth, thisWeek, topCategory, total } from '@/features/expenses/spending'
import { all } from '@/shared/lib/together'
import { useData } from '@/shared/lib/useData'

export default function Home({ name }: { name: string }) {
  const { data, error, reload } = useData(() => all({ expenses: expensesApi.expenses(), budget: expensesApi.budget(), files: vault.list().then((v) => v.files) }))
  if (!data) return <><h1 className="mb-6 text-3xl break-words">Hi, {name}</h1><Loading error={error} onRetry={reload} /></>
  const month = thisMonth(data.expenses)
  const spent = total(month)
  const top = topCategory(month)
  return (
    <>
      <h1 className="mb-6 text-3xl break-words">Hi, {name}</h1>
      <div className="bento">
        <section className="panel col-span-2 flex flex-col border-leaf bg-leaf text-white lg:row-span-2">
          <h2 className="font-sans text-base font-medium">Spent this month</h2>
          <p className="mt-1 mb-5 font-display text-5xl font-semibold break-words tabular-nums">{money(spent)}</p>
          <BudgetBar spent={spent} budget={data.budget} />
          <div className="mt-auto pt-5"><Link to="/expenses" state={{ add: true }} className="btn-quiet w-full text-ink sm:w-auto"><Plus size={18} />Add expense</Link></div>
        </section>
        <Figure label="This week" value={money(total(thisWeek(data.expenses)))} />
        <Figure label={top.sum ? `Most spent on ${top.name.toLowerCase()}` : 'Top category'} value={money(top.sum)} />
        <Link to="/vault" className="panel tile-link">
          <FolderLock className="text-leaf" aria-hidden />
          <span><strong className="block">Share a file</strong><span className="text-sm text-muted">{data.files.length} in your vault</span></span>
        </Link>
        <Link to="/interview" className="panel tile-link border-sun bg-sun">
          <Mic aria-hidden />
          <span><strong className="block">Practise interview</strong><span className="text-sm">Get a score and tips</span></span>
        </Link>
        <section className="panel col-span-2 lg:col-span-4">
          <div className="flex items-center justify-between gap-3"><h2 className="text-xl">Recent expenses</h2><Link to="/expenses/all" className="shrink-0 py-2.5 font-semibold text-leaf underline">See all</Link></div>
          {data.expenses.length ? <ul>{data.expenses.slice(0, 4).map((e) => <ExpenseRow key={e.id} expense={e} />)}</ul>
            : <p className="mt-2 text-muted">No expenses yet. Add your first one to see it here.</p>}
        </section>
      </div>
    </>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <section className="panel flex min-h-32 flex-col justify-between gap-4">
      <h2 className="font-sans text-base font-medium text-muted">{label}</h2>
      <p className={`font-display ${value.length > 8 ? 'text-lg sm:text-2xl' : 'text-2xl'} font-semibold break-words tabular-nums`}>{value}</p>
    </section>
  )
}
