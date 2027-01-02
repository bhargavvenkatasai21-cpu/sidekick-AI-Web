import { CircleCheck, Trash2, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { message } from '@/shared/lib/useData'
import { AlertContext, type AlertOptions } from './alertContext'

/** Every alert, question and short message in the app is drawn here. Open them with useAlert(). */
export default function AlertProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<AlertOptions & { id: number }>()
  const [note, setNote] = useState<{ text: string; id: number }>()
  const count = useRef(0)
  const alerts = useMemo(() => ({
    alert: (options: AlertOptions) => { setNote(undefined); setOpen({ ...options, id: ++count.current }) },
    toast: (text: string) => setNote({ text, id: ++count.current }),
  }), [])

  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(undefined), 3500)
    return () => clearTimeout(timer)
  }, [note])

  return (
    <AlertContext value={alerts}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-20 z-20 flex justify-center md:bottom-8">
        {note && <p key={note.id} className="pop flex items-center gap-2 rounded-2xl bg-ink px-4 py-3 font-medium text-white shadow-lg"><CircleCheck size={20} className="shrink-0 text-sun" aria-hidden />{note.text}</p>}
      </div>
      {open && <AlertBox key={open.id} {...open} onClose={() => setOpen((now) => (now?.id === open.id ? undefined : now))} />}
    </AlertContext>
  )
}

function AlertBox({ title, text, confirm, onClose }: AlertOptions & { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const el = ref.current
    if (el && !el.open) el.showModal()
    return () => el?.close()
  }, [])

  async function run() {
    setBusy(true); setError('')
    try { await confirm?.run(); onClose() }
    catch (e) { setError(message(e)); setBusy(false) }
  }
  const Icon = confirm?.label === 'Delete' ? Trash2 : TriangleAlert
  return (
    <dialog ref={ref} role="alertdialog" aria-labelledby="alert-title" aria-describedby="alert-text" onCancel={(e) => { e.preventDefault(); if (!busy) onClose() }}
      className="pop m-auto w-[min(24rem,calc(100%-2rem))] rounded-3xl bg-white p-6 text-center text-ink backdrop:bg-ink/50">
      <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-danger/10 text-danger"><Icon size={26} aria-hidden /></span>
      <h2 id="alert-title" className="text-xl break-words">{title}</h2>
      <p id="alert-text" className="mt-2 break-words text-muted">{text}</p>
      {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
      <div className="mt-6 flex gap-2">
        {confirm ? <>
          <button type="button" className="btn-quiet flex-1" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" className="btn flex-1 bg-danger! hover:opacity-90" disabled={busy} onClick={run}>{busy ? 'Working…' : confirm.label}</button>
        </> : <button type="button" className="btn flex-1" onClick={onClose}>OK</button>}
      </div>
    </dialog>
  )
}
