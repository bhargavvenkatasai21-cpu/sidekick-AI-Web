import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

export default function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (el && !el.open) el.showModal()
    return () => el?.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }}
      className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-2xl bg-white p-6 text-ink backdrop:bg-ink/50">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xl">{title}</h2>
        <button type="button" className="icon-btn -mr-2" aria-label="Close" onClick={onClose}><X size={20} /></button>
      </div>
      {children}
    </dialog>
  )
}
