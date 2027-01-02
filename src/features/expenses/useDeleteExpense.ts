import { expensesApi } from './api'
import { money } from '@/shared/lib/format'
import type { Expense } from './types'
import { useAlert } from '@/shared/ui/alertContext'

export function useDeleteExpense(reload: () => Promise<void>) {
  const { alert, toast } = useAlert()
  return (e: Expense) => alert({
    title: 'Delete this expense?', text: `${e.title}, ${money(e.amount)}. This can’t be undone.`,
    confirm: { label: 'Delete', run: async () => {
      try { await expensesApi.deleteExpense(e.id) } finally { await reload() }
      toast('Expense deleted')
    } },
  })
}
