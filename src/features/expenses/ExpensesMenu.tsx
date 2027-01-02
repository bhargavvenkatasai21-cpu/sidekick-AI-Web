import SubMenu from '@/shared/ui/SubMenu'

export default function ExpensesMenu() {
  return <SubMenu label="Expenses" links={[['/expenses', 'This month'], ['/expenses/all', 'All expenses'], ['/expenses/insights', 'Insights']]} />
}
