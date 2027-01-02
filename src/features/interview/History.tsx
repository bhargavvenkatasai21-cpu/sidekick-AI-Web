import { Trash2 } from 'lucide-react'
import { useAlert } from '@/shared/ui/alertContext'
import Loading from '@/shared/ui/Loading'
import InterviewMenu from './InterviewMenu'
import { interviewApi } from './api'
import { dateTime } from '@/shared/lib/format'
import type { Score } from './types'
import { useData } from '@/shared/lib/useData'

/** Only the scores. The answers are not kept. */
export default function History() {
  const { data, error, reload } = useData(interviewApi.scores)
  const { alert, toast } = useAlert()
  const askDelete = (s: Score) => alert({
    title: 'Delete this score?', text: `${s.kind}, ${s.title}, ${s.score} out of 100.`,
    confirm: { label: 'Delete', run: async () => { try { await interviewApi.deleteScore(s.id) } finally { await reload() } toast('Score deleted') } },
  })
  return (
    <>
      <h1 className="mb-4 text-3xl">Interview</h1>
      <InterviewMenu />
      {!data ? <Loading error={error} onRetry={reload} /> : <section className="panel max-w-2xl">
        {error && <p role="alert" className="mb-2 text-danger">{error}</p>}
        {!data.length && <p className="text-muted">No scores yet. Finish a mock interview or check your resume to see one here.</p>}
        <ul className="divide-y divide-line">
          {data.map((s) => (
            <li key={s.id} className="flex min-h-15 items-center gap-3 py-2">
              <div className="min-w-0 flex-1"><p className="font-semibold wrap-anywhere">{s.title}</p><p className="text-sm text-muted">{s.kind}, {dateTime(s.madeAt)}</p></div>
              <p className="shrink-0"><span className="font-display text-2xl font-semibold text-leaf tabular-nums">{s.score}</span><span className="text-sm text-muted"> / 100</span></p>
              <button className="icon-btn" aria-label={`Delete the score of ${s.title}`} onClick={() => askDelete(s)}><Trash2 size={18} /></button>
            </li>
          ))}
        </ul>
      </section>}
    </>
  )
}
