import { money } from '@/shared/lib/format'

export default function BudgetBar({ spent, budget }: { spent: number; budget: number }) {
  const percent = Math.round(budget ? (spent / budget) * 100 : 0)
  const over = budget > 0 && spent > budget
  const status = !budget ? 'Set a monthly budget to get alerts.' : over ? `You are ${money(spent - budget)} over your budget.`
    : percent >= 80 ? `Careful: ${percent}% used. ${money(budget - spent)} left this month.`
    : `${money(budget - spent)} left this month.`
  return (
    <>
      <div role="progressbar" aria-label="Budget used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(percent, 100)}
        className="h-3 overflow-hidden rounded-full bg-white/20">
        <div className="h-full rounded-full bg-sun" style={{ width: `${Math.min(percent, 100)}%` }} />
      </div>
      <p className="mt-3 font-medium" role={percent >= 80 ? 'status' : undefined}>{status}</p>
    </>
  )
}
