import { Mic, Square } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { clock, count } from '../lib/format'
import type { Answer, Report, VaultFile } from '../lib/types'
import { message, useData } from '../lib/useData'
import { useRecorder } from '../lib/useRecorder'

export default function Interview() {
  const { data: files, error } = useData(api.files)
  const [run, setRun] = useState<{ file: VaultFile; questions: string[] }>()
  const [answers, setAnswers] = useState<Answer[]>([])
  const [report, setReport] = useState<Report>()
  const [problem, setProblem] = useState('')

  const restart = () => { setReport(undefined); setRun(undefined); setAnswers([]); setProblem('') }

  if (error) return <p role="alert">{error}</p>
  if (!files) return <p>Loading…</p>
  if (report) return <ReportView report={report} onAgain={restart} />

  if (run) return (
    <>
      <Question key={answers.length} number={answers.length + 1} total={run.questions.length} question={run.questions[answers.length] ?? ''}
        onQuit={restart}
        onNext={async (answer) => {
          const next = [...answers, answer]
          if (next.length < run.questions.length) return setAnswers(next)
          setProblem('')
          try { setReport(await api.finishInterview(run.file.id, next)) } catch (e) { setProblem(message(e)) }
        }} />
      {problem && <p role="alert" className="mt-4 text-danger">{problem}</p>}
    </>
  )

  const usable = files.filter((f) => f.kind === 'Resume' || f.kind === 'Notes')
  return (
    <div>
      <h1 className="text-3xl">Mock interview</h1>
      <p className="mt-2 mb-6 max-w-2xl text-muted">Pick a resume or a set of notes. You’ll get three questions, and you can speak or type your answers.</p>
      <ul className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        {usable.map((f) => (
          <li key={f.id}><button className="panel flex h-full w-full items-center justify-between gap-4 text-left hover:border-leaf" onClick={async () => { setProblem(''); try { setRun({ file: f, questions: await api.questions(f.id) }) } catch (e) { setProblem(message(e)) } }}>
            <span className="min-w-0"><strong className="block break-words">{f.name}</strong><span className="text-muted">{f.kind}</span></span>
            <span className="font-semibold text-leaf">Start</span>
          </button></li>
        ))}
      </ul>
      {problem && <p role="alert" className="mt-4 text-danger">{problem}</p>}
      {!usable.length && <p>No resume or notes yet. <Link className="font-semibold text-leaf underline" to="/vault">Upload one to your vault</Link>.</p>}
    </div>
  )
}

function Question({ number, total, question, onNext, onQuit }: { number: number; total: number; question: string; onNext: (a: Answer) => Promise<void>; onQuit: () => void }) {
  const mic = useRecorder()
  const [text, setText] = useState('')
  const [sent, setSent] = useState(false)
  const ready = !mic.recording && (!!mic.url || !!text.trim())
  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between"><p className="text-muted">Question {number} of {total}</p><button className="min-h-11 px-2 font-semibold text-muted underline" onClick={onQuit}>End interview</button></div>
      <h1 className="mt-2 mb-7 text-3xl leading-snug">{question}</h1>
      <div className="panel space-y-5">
        <div className="flex flex-wrap items-center gap-4">
          <button className={mic.recording ? 'btn bg-danger!' : 'btn'} onClick={mic.recording ? mic.stop : mic.start}>
            {mic.recording ? <><Square size={18} />Stop recording</> : <><Mic size={18} />{mic.url ? 'Record again' : 'Record answer'}</>}
          </button>
          {(mic.recording || mic.url) && <span className="font-semibold tabular-nums">{clock(mic.seconds)}</span>}
        </div>
        {mic.error && <p role="alert" className="text-danger">{mic.error}</p>}
        {mic.url && <audio controls src={mic.url} className="w-full" aria-label="Your recorded answer" />}
        <label className="block space-y-1 font-medium">Or type your answer<textarea className="field" rows={5} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} /></label>
        <button className="btn w-full" disabled={!ready || sent} onClick={() => { setSent(true); void onNext({ question, text: text.trim(), seconds: mic.url ? mic.seconds : 0 }).then(() => setSent(false)) }}>{number === total ? 'Finish and see report' : 'Next question'}</button>
      </div>
    </div>
  )
}

function ReportView({ report, onAgain }: { report: Report; onAgain: () => void }) {
  return (
    <div className="max-w-2xl space-y-5">
      <div><h1 className="text-3xl">Your interview report</h1><p className="mt-2 text-muted">Based on {report.source}. Saved in your vault.</p></div>
      <section className="panel"><h2 className="mb-2 text-xl">Tips</h2><ul className="list-disc space-y-1 pl-5">{report.tips.map((t) => <li key={t}>{t}</li>)}</ul></section>
      <section className="panel"><h2 className="mb-2 text-xl">Your answers</h2>
        <ol className="space-y-4">{report.answers.map((a) => <li key={a.question}><p className="font-semibold">{a.question}</p><p className="break-words whitespace-pre-wrap text-muted">{a.text || 'Voice answer'}</p><p className="mt-1 text-sm">{[a.words > 0 && `${count(a.words, 'word')}, ${count(a.fillers, 'filler word')}`, a.seconds > 0 && `${clock(a.seconds)} spoken`].filter(Boolean).join(', ')}</p></li>)}</ol>
      </section>
      <div className="flex flex-wrap gap-2"><button className="btn" onClick={onAgain}>Practise again</button><Link className="btn-quiet" to="/vault">Open vault</Link></div>
    </div>
  )
}
