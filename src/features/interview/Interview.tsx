import { LoaderCircle } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useAlert } from '@/shared/ui/alertContext'
import { FilePick, JobField, VoiceChoice } from './parts'
import InterviewRun, { type Practice } from './InterviewRun'
import Loading from '@/shared/ui/Loading'
import InterviewMenu from './InterviewMenu'
import { interviewApi } from './api'
import { serverReads } from '@/shared/lib/serverReads'
import type { FileKind } from '@/features/vault/types'
import { message, useData } from '@/shared/lib/useData'
import { vault } from '@/features/vault/vaultFiles'

const KINDS: FileKind[] = ['Resume', 'Notes']

export default function Interview() {
  const { data, error, reload } = useData(async () => ({ files: (await vault.list()).files, reads: await serverReads() }))
  const [practice, setPractice] = useState<Practice>()
  const [chosen, setChosen] = useState('')
  const [job, setJob] = useState('')
  const [personal, setPersonal] = useState(true)
  const [voice, setVoice] = useState(true)
  const [busy, setBusy] = useState(false)
  const { alert } = useAlert()
  if (practice) return <InterviewRun practice={practice} onEnd={() => setPractice(undefined)} />

  const file = data?.files.find((f) => f.id === chosen) ?? data?.files.find((f) => f.here && KINDS.includes(f.kind))
  async function start(e: FormEvent) {
    e.preventDefault()
    if (!file) return
    setBusy(true)
    let made
    if (data!.reads && personal) {
      try { made = await interviewApi.prepare(await vault.content(file), file.kind, job.trim()) }
      catch (err) { alert({ title: 'These are standard questions', text: `Your file could not be used. ${message(err)}` }) }
    }
    try {
      setPractice({ name: file.name, kind: file.kind, questions: made?.questions ?? await interviewApi.questions(file.name, file.kind), personal: data!.reads && personal, voice: data!.reads && personal && voice, job: job.trim(), resume: made?.resume ?? null })
    } catch (err) { alert({ title: 'The interview did not start', text: message(err) }) }
    setBusy(false)
  }
  return (
    <>
      <h1 className="mb-4 text-3xl">Interview</h1>
      <InterviewMenu />
      {!data ? <Loading error={error} onRetry={reload} /> : (
        <form className="panel max-w-2xl" onSubmit={start}><fieldset disabled={busy} className="min-w-0 space-y-5">
          <p className="text-muted">You get five questions, and can speak or type your answers. {data.reads && personal ? 'You get a score and feedback at the end.' : 'This way you practise without a score.'}</p>
          <FilePick label="Practise with" files={data.files} kinds={KINDS} value={file?.id ?? ''} onChange={setChosen} />
          {data.reads && <>
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" className="mt-1 size-5 shrink-0 accent-leaf" checked={personal} onChange={(e) => setPersonal(e.target.checked)} aria-describedby="reads" aria-label="Questions from my file" />
              <span><strong className="block">Questions from my file</strong><span id="reads" className="text-sm text-muted">Google reads the file, the job description and your answers to write questions and feedback, and its staff may see them. We remove the name, phone, email and links we find in a resume first. Turn this off for private notes.</span></span>
            </label>
            {personal && <VoiceChoice value={voice} onChange={setVoice} />}
            {personal && <JobField value={job} onChange={setJob} />}
          </>}
          <button className="btn w-full" disabled={!file}>{busy ? <><LoaderCircle size={18} className="animate-spin motion-reduce:animate-none" aria-hidden />Preparing your questions…</> : 'Start interview'}</button>
        </fieldset></form>
      )}
    </>
  )
}
