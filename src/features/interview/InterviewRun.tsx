import { Mic, Square } from 'lucide-react'
import { useState } from 'react'
import { interviewApi } from './api'
import { clock, count } from '@/shared/lib/format'
import type { Answer, Report, ResumeScore } from './types'
import type { FileKind } from '@/features/vault/types'
import { message } from '@/shared/lib/useData'
import { useRecorder } from './useRecorder'
import { vault } from '@/features/vault/vaultFiles'
import { useAlert } from '@/shared/ui/alertContext'
import { Points, ScoreCard } from './parts'

/** personal says that Google may read the answers and the job description, and voice that it may hear the recordings. */
export interface Practice { name: string; kind: FileKind; questions: string[]; personal: boolean; voice: boolean; job: string; resume: ResumeScore | null }

/** Asks the questions one by one, then shows the scores. */
export default function InterviewRun({ practice: p, onEnd }: { practice: Practice; onEnd: () => void }) {
  const [answers, setAnswers] = useState<Answer[]>([])
  const [report, setReport] = useState<Report>()
  const { alert } = useAlert()
  if (report) return <ReportView report={report} resume={p.resume} onAgain={onEnd} />
  return (
    <Question key={answers.length} number={answers.length + 1} total={p.questions.length} question={p.questions[answers.length]} personal={p.personal} voice={p.voice} onQuit={onEnd}
      onNext={async (answer) => {
        const next = [...answers, answer]
        if (next.length < p.questions.length) return setAnswers(next)
        try { setReport(await interviewApi.finishInterview(p.name, p.kind, next, p.personal, p.job)) }
        catch (e) { alert({ title: 'The interview was not finished', text: `${message(e)} Your answers are still here.` }) }
      }} />
  )
}

function Question({ number, total, question, personal, voice, onNext, onQuit }: { number: number; total: number; question: string; personal: boolean; voice: boolean; onNext: (a: Answer) => Promise<void>; onQuit: () => void }) {
  const mic = useRecorder()
  const [text, setText] = useState('')
  const [sent, setSent] = useState(false)
  // Set when a recording could not be turned into text. The next press then goes on without a score for it.
  const [unread, setUnread] = useState('')
  const [hearing, setHearing] = useState(false)
  const last = number === total
  const speaks = !!mic.clip && !text.trim()
  async function next() {
    setSent(true)
    let words = text.trim()
    if (speaks && voice && !unread) {
      setHearing(true)
      try { words = await interviewApi.transcribe(mic.clip!) }
      catch (e) { setUnread(message(e)); setSent(false); return }
      finally { setHearing(false) }
    }
    await onNext({ question, text: words, seconds: mic.url ? mic.seconds : 0 })
    setSent(false)
  }
  const ready = !mic.recording && (!!mic.url || !!text.trim())
  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between"><p className="text-muted">Question {number} of {total}</p><button className="min-h-11 px-2 font-semibold text-muted underline" onClick={onQuit}>End interview</button></div>
      <h1 className="mt-2 mb-7 text-3xl leading-snug">{question}</h1>
      <div className="panel space-y-5">
        <div className="flex flex-wrap items-center gap-4">
          <button className={mic.recording ? 'btn bg-danger!' : 'btn'} disabled={sent} onClick={mic.recording ? mic.stop : () => { setUnread(''); void mic.start() }}>
            {mic.recording ? <><Square size={18} />Stop recording</> : <><Mic size={18} />{mic.url ? 'Record again' : 'Record answer'}</>}
          </button>
          {(mic.recording || mic.url) && <span className="font-semibold tabular-nums">{clock(mic.seconds)}</span>}
        </div>
        {mic.error && <p role="alert" className="text-danger">{mic.error}</p>}
        {mic.url && <audio controls src={mic.url} className="w-full" aria-label="Your recorded answer" />}
        <label className="block space-y-1 font-medium">Or type your answer<textarea className="field" rows={5} maxLength={4000} disabled={sent} value={text} onChange={(e) => setText(e.target.value)} /></label>
        {personal && <p className="text-sm text-muted">{voice ? 'Spoken and typed answers get a score and feedback.' : 'Only typed answers get a score and feedback.'} Leave out private details.</p>}
        {unread && speaks && <p role="alert" className="text-danger">{unread} You can also type your answer.</p>}
        <button className="btn w-full" disabled={!ready || sent} onClick={() => void next()}>{hearing ? 'Turning your voice into text…' : sent ? 'Reading your answers…' : unread && speaks ? 'Go on without a score' : last ? 'Finish interview' : 'Next question'}</button>
      </div>
    </div>
  )
}

function ReportView({ report, resume, onAgain }: { report: Report; resume: ResumeScore | null; onAgain: () => void }) {
  const { alert, toast } = useAlert()
  const [saved, setSaved] = useState(false)
  const marked = report.answers.filter((a) => a.feedback).length
  async function save() {
    try { await vault.add(new File([report.text], report.name, { type: 'text/plain' }), 'Report'); setSaved(true); toast('Saved in your vault') }
    catch (e) { alert({ title: 'The report was not saved', text: message(e) }) }
  }
  return (
    <div className="max-w-2xl space-y-4">
      <div><h1 className="text-3xl">{report.score === null ? 'Your answers' : 'Your score'}</h1><p className="mt-2 wrap-anywhere text-muted">{report.score === null ? `Based on ${report.source}. There is no score, because no answer was read.` : `Based on ${report.source}. The score comes from ${marked} of ${report.answers.length} answers and is in your history.`}</p></div>
      {(report.score !== null || resume) && <div className={resume && report.score !== null ? 'grid gap-3 sm:grid-cols-2 sm:gap-4' : ''}>
        {report.score !== null && <ScoreCard label="Interview" score={report.score} />}
        {resume && <ScoreCard label="Resume" score={resume.score} />}
      </div>}
      {!!marked && marked < report.answers.length && <p className="text-sm text-muted">Answers marked “Not scored” were not read.</p>}
      {report.problem && <p role="status" className="panel">Your answers could not be read this time. {report.problem}</p>}
      <section className="panel"><h2 className="mb-2 text-xl">Question by question</h2>
        <ol className="space-y-5">{report.answers.map((a) => <li key={a.question}>
          <p className="font-semibold">{a.question}</p><p className="break-words whitespace-pre-wrap text-muted">{a.text || 'Voice answer'}</p>
          <p className="mt-1 text-sm">{[a.feedback ? `${a.feedback.score} out of 5` : 'Not scored', a.words > 0 && count(a.words, 'word'), a.words > 0 && !a.seconds && count(a.fillers, 'filler word'), a.seconds > 0 && `${clock(a.seconds)} spoken`].filter(Boolean).join(', ')}</p>
          {a.feedback && <div className="mt-2 space-y-1 rounded-xl bg-mint p-3 break-words"><p><b>Good:</b> {a.feedback.good}</p><p><b>Improve:</b> {a.feedback.improve}</p></div>}</li>)}</ol>
        {!!marked && <p className="mt-4 text-sm text-muted">Feedback can be wrong. Check important facts in your notes.</p>}
      </section>
      <Points title="Tips" points={report.tips} />
      {resume && <Points title="Improve your resume" points={resume.improve} />}
      <div className="flex flex-wrap gap-2"><button className="btn" onClick={onAgain}>Practise again</button><button className="btn-quiet" disabled={saved} onClick={save}>{saved ? 'Saved' : 'Save in my vault'}</button></div>
    </div>
  )
}
