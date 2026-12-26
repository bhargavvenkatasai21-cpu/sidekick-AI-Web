import { Download, FileText, Link2, Trash2, TriangleAlert, Upload } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useRef, useState } from 'react'
import Dialog from '../components/Dialog'
import { api, MAX_VAULT } from '../lib/api'
import { saveAs } from '../lib/download'
import { dateTime, fileSize } from '../lib/format'
import type { FileKind, VaultFile } from '../lib/types'
import { message, useData } from '../lib/useData'

const KINDS: FileKind[] = ['Notes', 'Bill', 'Resume']

export default function Vault() {
  const { data: files, error, reload } = useData(api.files)
  const [kind, setKind] = useState<FileKind>('Notes')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [open, setOpen] = useState<{ type: 'share' | 'delete'; file: VaultFile } | null>(null)
  const picker = useRef<HTMLInputElement>(null)

  if (!files) return error ? <p role="alert">{error}</p> : <p>Loading…</p>
  const used = files.reduce((n, f) => n + f.size, 0)

  async function run(action: () => Promise<unknown>) {
    setBusy(true); setProblem('')
    try { await action() } catch (e) { setProblem(message(e)) }
    await reload(); setBusy(false)
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-3xl">Vault</h1><p className="mt-1 text-muted">{fileSize(used)} of {fileSize(MAX_VAULT)} used</p></div>
        <div className="flex gap-2">
          <select aria-label="Type of file to upload" className="field w-auto" value={kind} onChange={(e) => setKind(e.target.value as FileKind)}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
          <input ref={picker} type="file" hidden accept=".pdf,.ppt,.pptx,.doc,.docx,.txt,image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) void run(() => api.upload(f, kind)); e.target.value = '' }} />
          <button className="btn" disabled={busy} onClick={() => picker.current?.click()}><Upload size={18} />{busy ? 'Working…' : 'Upload'}</button>
        </div>
      </div>
      {(problem || error) && <p role="alert" className="mb-4 text-danger">{problem || error}</p>}
      {!files.length && <p className="panel text-muted">Your vault is empty. Upload notes, a bill or your resume.</p>}
      <ul className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        {files.map((f) => (
          <li key={f.id} className="panel flex flex-col gap-3">
            <div className="flex gap-3">
              <FileText className="mt-0.5 shrink-0 text-leaf" aria-hidden />
              <div className="min-w-0"><p className="font-semibold break-words">{f.name}</p><p className="text-sm text-muted">{f.kind}, {fileSize(f.size)}, {dateTime(f.uploadedAt)}</p></div>
            </div>
            {f.warning && <p className="flex gap-2 text-danger"><TriangleAlert size={18} className="mt-0.5 shrink-0" aria-hidden />{f.warning}</p>}
            {isLive(f) && <p className="text-sm font-medium text-leaf">Shared until {dateTime(f.share!.expiresAt)}</p>}
            <div className="mt-auto flex items-center gap-1">
              <button className="btn-quiet mr-auto" aria-label={`Share ${f.name}`} onClick={() => setOpen({ type: 'share', file: f })}><Link2 size={18} />Share</button>
              <button className="icon-btn" aria-label={`Download ${f.name}`} title="Download" onClick={() => run(async () => saveAs(f.name, await api.fileContent(f.id)))}><Download size={20} /></button>
              <button className="icon-btn" aria-label={`Delete ${f.name}`} title="Delete" onClick={() => setOpen({ type: 'delete', file: f })}><Trash2 size={20} /></button>
            </div>
          </li>
        ))}
      </ul>
      {open?.type === 'share' && <ShareDialog file={open.file} onClose={() => { setOpen(null); void reload() }} />}
      {open?.type === 'delete' && (
        <Dialog title="Delete this file?" onClose={() => setOpen(null)}>
          <p className="mb-5 break-words">{open.file.name}. Its share link will stop working. This can’t be undone.</p>
          <button className="btn w-full bg-danger! hover:opacity-90" onClick={() => { const { id } = open.file; setOpen(null); void run(() => api.deleteFile(id)) }}>Delete file</button>
        </Dialog>
      )}
    </>
  )
}

/** Five wrong PINs lock a link for good, so the owner should be offered a new one. */
const isLive = (f: VaultFile) => !!f.share && f.share.attemptsLeft > 0 && Date.parse(f.share.expiresAt) > Date.now()

function ShareDialog({ file, onClose }: { file: VaultFile; onClose: () => void }) {
  const [share, setShare] = useState(isLive(file) ? file.share : null)
  const [hours, setHours] = useState(24)
  const [note, setNote] = useState('')
  const link = share ? `${location.origin}/s/${share.token}` : ''

  async function copy() {
    try { await navigator.clipboard.writeText(link); setNote('Link copied. Send the PIN separately.') }
    catch { setNote('Could not copy. Select the link and copy it.') }
  }
  if (!share) return (
    <Dialog title="Share file" onClose={onClose}>
      <div className="space-y-4">
        <p className="break-words">{file.name}</p>
        {file.warning ? <p className="rounded-xl border border-danger p-3 text-danger">{file.warning} Check it before you share.</p>
          : !file.type.startsWith('text/') && <p className="rounded-xl bg-mint p-3 text-sm">Only text files are checked for private details. Look through this file yourself first.</p>}
        <label className="block space-y-1 font-medium">Link expires after
          <select className="field" value={hours} onChange={(e) => setHours(Number(e.target.value))}><option value={1}>1 hour</option><option value={24}>1 day</option><option value={168}>7 days</option></select>
        </label>
        <button className="btn w-full" onClick={async () => { try { setShare(await api.createShare(file.id, hours)) } catch (e) { setNote(message(e)) } }}>{file.warning ? 'Share anyway' : 'Create link and PIN'}</button>
        {note && <p role="alert">{note}</p>}
      </div>
    </Dialog>
  )
  return (
    <Dialog title="Ready to share" onClose={onClose}>
      <div className="space-y-4 text-center">
        <QRCodeSVG value={link} size={168} title="QR code for the share link" className="mx-auto" />
        <div><p className="text-muted">PIN</p><p className="font-display text-4xl font-semibold tracking-widest tabular-nums">{share.pin}</p></div>
        <input readOnly aria-label="Share link" className="field text-sm" value={link} onFocus={(e) => e.target.select()} />
        <p className="text-sm text-muted">Expires {dateTime(share.expiresAt)}.</p>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-quiet" onClick={async () => { try { await api.stopShare(file.id); onClose() } catch (e) { setNote(message(e)) } }}>Stop sharing</button>
          <button className="btn" onClick={copy}>Copy link</button>
        </div>
        <p aria-live="polite">{note}</p>
      </div>
    </Dialog>
  )
}
