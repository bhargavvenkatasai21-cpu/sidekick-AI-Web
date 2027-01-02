import { LoaderCircle } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { FilePick, JobField, ResumeDetails, ScoreCard, VoiceChoice } from './parts'
import InterviewRun, { type Practice } from './InterviewRun'
import Loading from '@/shared/ui/Loading'
import InterviewMenu from './InterviewMenu'
import { interviewApi } from './api'
import { serverReads } from '@/shared/lib/serverReads'
import type { FileKind } from '@/features/vault/types'
import { message, useData } from '@/shared/lib/useData'
import { vault } from '@/features/vault/vaultFiles'

const KINDS: FileKind[] = ['Resume']

export default function ResumeCheck() {
  const { data, error, reload } = useData(async () => ({ files: (await vault.list()).files, reads: await serverReads() }))
  const [chosen, setChosen] = useState('')
  const [job, setJob] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [result, setResult] = useState<Omit<Practice, 'voice'>>()
  const [voice, setVoice] = useState(true)
  const [practising, setPractising] = useState(false)
  if (result && practising) return <InterviewRun practice={{ ...result, voice }} onEnd={() => setPractising(false)} />

  const file = data?.files.find((f) => f.id === chosen) ?? data?.files.find((f) => f.here && f.kind === 'Resume')
  async function check(e: FormEvent) {
    e.preventDefault()
    if (!file) return
    setBusy(true); setProblem('')
    try { setResult({ name: file.name, kind: 'Resume', personal: true, job: job.trim(), ...await interviewApi.prepare(await vault.content(file), 'Resume', job.trim()) }) }
    catch (err) { setProblem(message(err)) }
    setBusy(false)
  }
  return (
    <>
      <h1 className="mb-4 text-3xl">Interview</h1>
      <InterviewMenu />
      {!data ? <Loading error={error} onRetry={reload} />
        : result?.resume ? (
          <div className="max-w-2xl space-y-4">
            <ScoreCard label={result.name} score={result.resume.score} />
            <ResumeDetails resume={result.resume} />
            <p className="text-sm text-muted">This is a guide, not a promise. Companies score resumes in their own ways.</p>
            <VoiceChoice value={voice} onChange={setVoice} />
            <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => setPractising(true)}>Practise questions on it</button><button className="btn-quiet" onClick={() => setResult(undefined)}>Check again</button></div>
          </div>
        ) : !data.reads ? <p className="panel max-w-2xl">Resume scores are not available right now. Mock interviews still work.</p>
          : (
            <form className="panel max-w-2xl" onSubmit={check}><fieldset disabled={busy} className="min-w-0 space-y-5">
              <p className="text-muted">See your score out of 100, what to improve, and what the job asks for that your resume does not show.</p>
              <FilePick label="Your resume (PDF, Word .docx or text)" files={data.files} kinds={KINDS} value={file?.id ?? ''} onChange={setChosen} />
              <JobField value={job} onChange={setJob} />
              <p className="rounded-xl bg-mint p-3 text-sm">Google reads the text of your resume, and its staff may see it. We remove the name, phone, email and links we find first.</p>
              {problem && <p role="alert" className="text-danger">{problem}</p>}
              <button className="btn w-full" disabled={!file}>{busy ? <><LoaderCircle size={18} className="animate-spin motion-reduce:animate-none" aria-hidden />Reading your resume…</> : 'Check my resume'}</button>
            </fieldset></form>
          )}
    </>
  )
}
