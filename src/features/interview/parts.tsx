import { Link } from 'react-router-dom'
import type { ResumeScore } from './types'
import type { FileKind, VaultFile } from '@/features/vault/types'

/** Chooses one file from the vault. */
export function FilePick({ label, files, kinds, value, onChange }: { label: string; files: VaultFile[]; kinds: FileKind[]; value: string; onChange: (id: string) => void }) {
  const usable = files.filter((f) => f.here && kinds.includes(f.kind))
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 font-medium">{label}</legend>
      {usable.map((f) => (
        <label key={f.id} className="check"><input type="radio" name="file" checked={value === f.id} onChange={() => onChange(f.id)} /><span className="min-w-0 wrap-anywhere">{f.name} <span className="text-sm text-muted">{f.kind}</span></span></label>
      ))}
      {!usable.length && <p className="text-muted">{kinds.length > 1 ? 'No resume or notes yet.' : 'No resume yet.'} <Link className="font-semibold text-leaf underline" to="/vault">Add one in your vault</Link>.</p>}
    </fieldset>
  )
}

/** Says what happens to a voice answer, and lets the user keep it on this device. */
export function VoiceChoice({ value, onChange }: { value: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" className="mt-1 size-5 shrink-0 accent-leaf" checked={value} onChange={(e) => onChange(e.target.checked)} aria-describedby="hears" aria-label="Score my voice answers" />
      <span><strong className="block">Score my voice answers</strong><span id="hears" className="text-sm text-muted">Google turns each recording into text to score it, and its staff may hear it. Our server does not keep it. Turn this off to keep your voice on this device.</span></span>
    </label>
  )
}

export function JobField({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  return (
    <label className="block space-y-1 font-medium">Job description (optional)
      <textarea className="field font-normal" rows={4} maxLength={6000} placeholder="Paste it here if you are preparing for a job" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

const word = (score: number) => (score >= 80 ? 'Very good' : score >= 60 ? 'Good' : score >= 40 ? 'Getting there' : 'Needs work')
/** A score out of 100. */
export function ScoreCard({ label, score }: { label: string; score: number }) {
  return (
    <section className="panel border-leaf bg-leaf text-white">
      <h2 className="font-sans text-base font-medium">{label}</h2>
      <p className="mt-1"><span className="font-display text-5xl font-semibold tabular-nums">{score}</span> out of 100</p>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/20" aria-hidden><div className="h-full rounded-full bg-sun" style={{ width: `${score}%` }} /></div>
      <p className="mt-2 font-medium">{word(score)}</p>
    </section>
  )
}

export function ResumeDetails({ resume }: { resume: ResumeScore }) {
  return (
    <>
      <section className="panel space-y-3">
        <h2 className="text-xl">How it adds up</h2>
        {resume.parts.map((p) => (
          <div key={p.name}>
            <p className="flex justify-between gap-3"><span>{p.name}</span><span className="tabular-nums">{p.points} of 25</span></p>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-paper" aria-hidden><div className="h-full rounded-full bg-leaf" style={{ width: `${p.points * 4}%` }} /></div>
          </div>
        ))}
      </section>
      <Points title="Improve this" points={resume.improve} />
      <Points title="What works" points={resume.good} />
      {!!resume.missing.length && <section className="panel"><h2 className="mb-2 text-xl">Asked for in the job, not in your resume</h2><ul className="flex flex-wrap gap-2">{resume.missing.map((m) => <li key={m} className="rounded-xl bg-mint px-3 py-1.5 font-medium">{m}</li>)}</ul><p className="mt-3 text-sm text-muted">Add only what you really know.</p></section>}
    </>
  )
}
export function Points({ title, points }: { title: string; points: string[] }) {
  return points.length ? <section className="panel"><h2 className="mb-2 text-xl">{title}</h2><ul className="list-disc space-y-1 pl-5">{points.map((t) => <li key={t}>{t}</li>)}</ul></section> : null
}
