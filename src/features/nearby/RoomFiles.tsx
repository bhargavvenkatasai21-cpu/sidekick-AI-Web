import { CheckCircle2, Download, FileText, FolderDown, Laptop, X } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
import { fileSize, timeLeft } from '@/shared/lib/format'
import type { RoomFile, RoomView } from './types'
import { message } from '@/shared/lib/useData'
import type { Room } from './useRoom'
import { useAlert } from '@/shared/ui/alertContext'

/** Everything two connected laptops can do. Both sides see the same thing. */
export default function RoomFiles({ room, view }: { room: Room; view: RoomView }) {
  const { alert } = useAlert()
  const picker = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const offer = (list: FileList | null) => {
    room.offer([...(list ?? [])]).catch((e) => alert({ title: 'The files were not offered', text: message(e) }))
  }
  function drop(e: DragEvent) {
    e.preventDefault(); setOver(false)
    offer(e.dataTransfer.files)
  }
  const waiting = view.files.filter((f) => !f.mine && f.status === 'offered' && !room.wanted.includes(f.id))
  const total = waiting.reduce((n, f) => n + f.size, 0)

  return (
    <div className="space-y-4">
      <div className="panel flex flex-wrap items-center justify-between gap-3">
        <p className="flex min-w-0 items-center gap-3 font-semibold"><Laptop className="shrink-0 text-leaf" aria-hidden /><span className="wrap-anywhere">Connected to {view.other}</span></p>
        <button className="btn-quiet" onClick={() => alert({ title: 'Disconnect?', text: 'Files that are still being sent will stop.', confirm: { label: 'Disconnect', run: async () => room.leave() } })}>Disconnect</button>
      </div>
      {view.away && <p role="status" className="rounded-xl bg-mint p-3">{view.other}’s laptop isn’t answering. Check its Wi-Fi, and that the page is still open.</p>}
      <div onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={drop}
        className={`rounded-3xl border-2 border-dashed p-6 text-center ${over ? 'border-leaf bg-mint' : 'border-line bg-white'}`}>
        <input ref={picker} type="file" multiple hidden aria-label="Files to send" onChange={(e) => { offer(e.target.files); e.target.value = '' }} />
        <button className="btn" onClick={() => picker.current?.click()}><FileText size={18} />Choose files to send</button>
        <p className="mt-2 text-muted">or drop them here. Any size.</p>
      </div>
      {waiting.length > 1 && <button className="btn w-full" onClick={() => room.accept(waiting.map((f) => f.id))}><FolderDown size={18} />Save all {waiting.length} files ({fileSize(total)})</button>}
      <ul className="space-y-3">{[...view.files].reverse().map((f) => <FileRow key={f.id} file={f} room={room} other={view.other ?? ''} />)}</ul>
    </div>
  )
}

function FileRow({ file: f, room, other }: { file: RoomFile; room: Room; other: string }) {
  const { alert } = useAlert()
  const queued = room.wanted.includes(f.id)
  const active = f.status === 'moving' || f.status === 'starting'
  const stop = () => room.stop(f.id).catch((e) => alert({ title: 'It could not be stopped', text: message(e) }))
  const text = f.status === 'done' ? (f.mine ? `Sent to ${other}` : 'Received. Look in your Downloads.')
    : f.status === 'starting' ? 'Starting…'
    : queued ? 'Waiting for its turn'
    : f.status === 'stopped' ? (f.mine ? `Stopped. ${other} can save it again.` : 'Stopped before the end. It starts again from the beginning.')
    : f.mine ? `Waiting for ${other} to save it` : `${other} wants to send you this`
  return (
    <li className="panel space-y-3">
      <div className="flex items-start gap-3">
        {f.status === 'done' ? <CheckCircle2 className="mt-0.5 shrink-0 text-leaf" aria-hidden /> : <FileText className="mt-0.5 shrink-0 text-leaf" aria-hidden />}
        <div className="min-w-0 flex-1">
          <p className="font-semibold wrap-anywhere">{f.name}</p>
          <p className="text-sm text-muted">{fileSize(f.size)}{f.status === 'moving' ? (f.mine ? `, sending to ${other}` : `, coming from ${other}`) : `. ${text}`}</p>
        </div>
        {!f.mine && !queued && (f.status === 'offered' || f.status === 'stopped') &&
          <button className="btn" aria-label={`Save ${f.name}`} onClick={() => room.accept([f.id])}><Download size={18} />Save</button>}
        {(active || queued) && <button className="icon-btn" aria-label={`Stop ${f.name}`} title="Stop" onClick={stop}><X size={20} /></button>}
      </div>
      {f.status === 'moving' && <Progress file={f} />}
    </li>
  )
}

function Progress({ file: f }: { file: RoomFile }) {
  // 100 is kept for when the whole file has gone.
  const percent = f.size ? Math.min(99, Math.floor((f.moved / f.size) * 100)) : 0
  const left = f.size - f.moved
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="font-display text-3xl font-semibold tabular-nums">{percent}%</span>
        <span className="text-right text-sm text-muted tabular-nums">{fileSize(f.moved)} of {fileSize(f.size)}</span>
      </div>
      <div role="progressbar" aria-label={`${f.name} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-3 overflow-hidden rounded-full bg-mint">
        <div className="h-full rounded-full bg-leaf" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-2 text-sm text-muted tabular-nums">{fileSize(left)} left, {timeLeft(left, f.perSecond)}{f.perSecond > 0 && `, ${fileSize(f.perSecond)} a second`}</p>
    </div>
  )
}
