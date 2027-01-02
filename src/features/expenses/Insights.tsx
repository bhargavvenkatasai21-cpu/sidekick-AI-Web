import { useState, type FormEvent } from 'react'
import CategoryBars from './CategoryBars'
import Loading from '@/shared/ui/Loading'
import ExpensesMenu from './ExpensesMenu'
import { expensesApi } from './api'
import { serverReads } from '@/shared/lib/serverReads'
import { answerQuestion, thisMonth } from './spending'
import { all } from '@/shared/lib/together'
import { message, useData } from '@/shared/lib/useData'

export default function Insights() {
  const { data, error, reload } = useData(() => all({ expenses: expensesApi.expenses(), asks: serverReads() }))
  const [answer, setAnswer] = useState('')
  const [asking, setAsking] = useState(false)

  async function ask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const question = String(new FormData(e.currentTarget).get('q'))
    const simple = answerQuestion(question, data!.expenses)
    if (!data!.asks) return setAnswer(simple)
    setAsking(true); setAnswer('')
    try { setAnswer(await expensesApi.ask(question)) }
    // The simple answer is worked out on this device.
    catch (err) { setAnswer(`${message(err)} From this page: ${simple}`) }
    finally { setAsking(false) }
  }
  return (
    <>
      <h1 className="mb-4 text-3xl">Expenses</h1>
      <ExpensesMenu />
      {!data ? <Loading error={error} onRetry={reload} /> : (
        <div className="grid grid-cols-1 items-start gap-3 sm:gap-4 lg:grid-cols-2">
          <section className="panel"><h2 className="mb-3 text-xl">This month by category</h2><CategoryBars expenses={thisMonth(data.expenses)} /></section>
          <form className="panel" onSubmit={ask}><fieldset disabled={asking} className="min-w-0">
            <label htmlFor="q" className="font-display text-xl font-semibold">Ask about your spending</label>
            <textarea id="q" name="q" required rows={2} maxLength={200} className="field mt-3 mb-2 resize-none" defaultValue="How much did I spend on food this week?" />
            <button className="btn w-full">{asking ? 'Working it out…' : 'Ask'}</button>
            {data.asks && <p className="mt-2 text-sm text-muted">Google reads your question, but not your expenses.</p>}
          </fieldset>
            <p aria-live="polite" className={answer ? 'mt-3 font-medium' : ''}>{answer}</p>
          </form>
        </div>
      )}
    </>
  )
}
