import { ImageUp, LoaderCircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { expensesApi } from './api'
import type { BillReading } from './types'
import { message } from '@/shared/lib/useData'
import { vault } from '@/features/vault/vaultFiles'
import Dialog from '@/shared/ui/Dialog'

/** What a picture gave: the details, or why there are none. */
export interface Scan { bill?: BillReading; problem?: string }

/** Picks a bill photo or UPI screenshot and reads it at once. reads is false when the server can't read pictures. */
export default function ScanDialog({ reads, onClose, onDone }: { reads: boolean; onClose: () => void; onDone: (scan: Scan) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  // A picture that is still being read when the window closes must not open the form later.
  const open = useRef(true)
  useEffect(() => { open.current = true; return () => { open.current = false } }, [])

  async function read(file?: File) {
    if (!file) return
    setBusy(true); setError('')
    try { await vault.add(file, 'Bill') } catch (e) { setError(message(e)); setBusy(false); return }
    const scan: Scan = reads ? await expensesApi.readBill(file).then((bill) => ({ bill }), (e: unknown) => ({ problem: message(e) })) : {}
    if (open.current) onDone(scan)
  }
  return (
    <Dialog title="Scan bill or UPI" onClose={onClose}>
      <div className="space-y-4">
        {busy ? <p role="status" className="flex items-center gap-3 py-6 font-medium"><LoaderCircle className="shrink-0 animate-spin text-leaf motion-reduce:animate-none" aria-hidden />{reads ? 'Reading the amount, name and date…' : 'Saving the picture…'}</p> : <>
          <p>{reads ? 'Choose a screenshot from Google Pay, PhonePe, Paytm or any UPI app, or a photo of a bill. The amount, name and date are filled in for you.' : 'The picture is kept in your vault. You then enter the details yourself.'}</p>
          {reads && <p className="rounded-xl bg-mint p-3 text-sm">The picture is sent to Google to be read, and its staff may see it. It is also saved in your vault on this computer.</p>}
          {error && <p role="alert" className="text-danger">{error}</p>}
          <input ref={picker} type="file" accept="image/*" hidden onChange={(e) => { void read(e.target.files?.[0]); e.target.value = '' }} />
          <button className="btn w-full" onClick={() => picker.current?.click()}><ImageUp size={18} />Choose a screenshot or photo</button>
        </>}
      </div>
    </Dialog>
  )
}
