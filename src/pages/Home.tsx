import { FolderLock, Mic, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import BudgetBar from '../components/BudgetBar'
import CategoryBars from '../components/CategoryBars'
import ExpenseRow from '../components/ExpenseRow'
import { api } from '../lib/api'
import { money } from '../lib/format'
import { thisMonth, thisWeek, topCategory, total } from '../lib/spending'
import { useData } from '../lib/useData'

export default function Home({ name }: { name: string }) {
  const { data, error } = useData(async () => ({ expenses: await api.expenses(), budget: await api.budget(), files: await api.files() }))
  if (error) return <p role="alert">{error}</p>
  if (!data) return <p>Loading…</p>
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
          <div className="mt-auto pt-5"><Link to="/expenses" className="btn-quiet w-full text-ink sm:w-auto"><Plus size={18} />Add an expense</Link></div>
        </section>
        <Figure label="This week" value={money(total(thisWeek(data.expenses)))} />
        <Figure label={top.sum ? `Most spent on ${top.name.toLowerCase()}` : 'Top category'} value={money(top.sum)} />
        <Link to="/vault" className="panel tile-link">
          <FolderLock className="text-leaf" aria-hidden />
          <span><strong className="block">Share a file</strong><span className="text-sm text-muted">{data.files.length} in your vault</span></span>
        </Link>
        <Link to="/interview" className="panel tile-link border-sun bg-sun">
          <Mic aria-hidden />
          <span><strong className="block">Practise</strong><span className="text-sm">Mock interview</span></span>
        </Link>
        <section className="panel col-span-2">
          <div className="flex items-center justify-between gap-3"><h2 className="text-xl">Recent spending</h2><Link to="/expenses" className="shrink-0 py-2.5 font-semibold text-leaf underline">See all</Link></div>
          {data.expenses.length ? <ul>{data.expenses.slice(0, 4).map((e) => <ExpenseRow key={e.id} expense={e} />)}</ul>
            : <p className="mt-2 text-muted">Nothing yet. Add your first expense to see it here.</p>}
        </section>
        <section className="panel col-span-2">
          <h2 className="mt-2 mb-4 text-xl">By category</h2>
          <CategoryBars expenses={month} />
        </section>
      </div>
    </>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <section className="panel flex min-h-32 flex-col justify-between gap-4">
      <h2 className="font-sans text-base font-medium text-muted">{label}</h2>
      <p className="font-display text-2xl font-semibold break-words tabular-nums">{value}</p>
    </section>
  )
}
