import { Download, FileText, Link2, Plus, Trash2, TriangleAlert } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useRef, useState } from 'react'
import { useAlert } from '@/shared/ui/alertContext'
import Dialog from '@/shared/ui/Dialog'
import FriendShare from './FriendShare'
import Loading from '@/shared/ui/Loading'
import VaultMenu from './VaultMenu'
import Progress from '@/shared/ui/Progress'
import { saveAs } from '@/shared/lib/download'
import { dateTime, fileSize } from '@/shared/lib/format'
import type { FileKind, VaultFile } from './types'
import { message, useData } from '@/shared/lib/useData'
import { vault } from './vaultFiles'

const KINDS: FileKind[] = ['Notes', 'Bill', 'Resume']

export default function Vault() {
  const { data, error, reload } = useData(vault.list)
  const [moving, setMoving] = useState<{ id: string; percent: number }>()
  const [kind, setKind] = useState<FileKind>('Notes')
  const [busy, setBusy] = useState(false)
  const [sharing, setSharing] = useState<VaultFile | null>(null)
  const { alert, toast } = useAlert()
  const picker = useRef<HTMLInputElement>(null)

  if (!data) return <><h1 className="mb-4 text-3xl">Vault</h1><VaultMenu /><Loading error={error} onRetry={reload} /></>
  const { files } = data
  const problem = error || data.problem
  const used = files.reduce((n, f) => n + (f.here ? f.size : 0), 0)

  async function run(action: () => Promise<unknown>, failed: string, done?: string) {
    setBusy(true)
    try { await action(); if (done) toast(done) } catch (e) { alert({ title: failed, text: message(e) }) }
    setMoving(undefined); await reload(); setBusy(false)
  }
  function askDelete(f: VaultFile) {
    alert({
      title: 'Delete this file?', text: `${f.name}. Sharing it will stop too. This can’t be undone.`,
      confirm: { label: 'Delete', run: async () => {
        try { await vault.remove(f) } finally { await reload() }
        toast('File deleted')
      } },
    })
  }

  return (
    <>
      <h1 className="mb-4 text-3xl">Vault</h1>
      <VaultMenu />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div><p className="max-w-xl text-muted">{fileSize(used)} kept in this browser, on this computer. A file goes online only when you share it, for 3 days.</p></div>
        <div className="flex gap-2">
          <select aria-label="Type of file to add" className="field w-auto" value={kind} onChange={(e) => setKind(e.target.value as FileKind)}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select>
          <input ref={picker} type="file" hidden accept=".pdf,.ppt,.pptx,.doc,.docx,.txt,image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) void run(() => vault.add(f, kind), 'The file was not added', 'File added'); e.target.value = '' }} />
          <button className="btn" disabled={busy} onClick={() => picker.current?.click()}><Plus size={18} />{busy ? 'Working…' : `Add ${kind.toLowerCase()}`}</button>
        </div>
      </div>
      {problem && <p role="alert" className="mb-4 text-danger">{problem}</p>}
      {!files.length && <p className="panel text-muted">Your vault is empty. Add notes, a bill or your resume.</p>}
      <ul className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        {files.map((f) => (
          <li key={f.id} className="panel flex flex-col gap-3">
            <div className="flex gap-3">
              <FileText className="mt-0.5 shrink-0 text-leaf" aria-hidden />
              <div className="min-w-0"><p className="font-semibold break-words">{f.name}</p><p className="text-sm text-muted">{f.kind}, {fileSize(f.size)}, {dateTime(f.addedAt)}</p></div>
            </div>
            {f.warning && <p className="flex gap-2 text-danger"><TriangleAlert size={18} className="mt-0.5 shrink-0" aria-hidden />{f.warning}</p>}
            {!f.here && <p className="text-sm text-muted">Shared from another device, so it is not kept here.</p>}
            {f.cloud?.sharedUntil && <p className="text-sm font-medium text-leaf">Shared until {dateTime(f.cloud.sharedUntil)}</p>}
            {moving?.id === f.id && <Progress label={`Downloading ${f.name}`} percent={moving.percent} />}
            <div className="mt-auto flex items-center gap-1">
              <button className="btn-quiet mr-auto" aria-label={`Share ${f.name}`} onClick={() => setSharing(f)}><Link2 size={18} />Share</button>
              <button className="icon-btn" aria-label={`Download ${f.name}`} title="Download" onClick={() => run(async () => saveAs(f.name, await vault.content(f, (percent) => setMoving({ id: f.id, percent }))), 'The file was not downloaded')}><Download size={20} /></button>
              <button className="icon-btn" aria-label={`Delete ${f.name}`} title="Delete" onClick={() => askDelete(f)}><Trash2 size={20} /></button>
            </div>
          </li>
        ))}
      </ul>
      {sharing && <ShareDialog file={sharing} onClose={() => { setSharing(null); void reload() }} />}
    </>
  )
}

/** Five wrong PINs lock a link for good, so the owner should be offered a new one. */
const liveLink = ({ cloud }: VaultFile) => (cloud?.share && cloud.share.attemptsLeft > 0 && Date.parse(cloud.share.expiresAt) > Date.now() ? cloud.share : null)

function ShareDialog({ file, onClose }: { file: VaultFile; onClose: () => void }) {
  const [share, setShare] = useState(() => liveLink(file))
  const [busy, setBusy] = useState(false)
  const [percent, setPercent] = useState<number>()
  const [note, setNote] = useState('')
  const link = share ? `${location.origin}/s/${share.token}` : ''

  async function create() {
    setBusy(true); setNote('')
    try { setShare(await vault.createLink(file, setPercent)) } catch (e) { setNote(message(e)) }
    setPercent(undefined); setBusy(false)
  }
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
        <FriendShare file={file} />
        <h3 className="border-t border-line pt-4 font-sans font-medium">With anyone, using a link and PIN</h3>
        <p className="text-sm text-muted">Sharing puts a copy online for 3 days. After that the link stops working and the copy is deleted. Your own file stays here.</p>
        {percent !== undefined && <Progress label="Uploading" percent={percent} />}
        <button className="btn w-full" disabled={busy} onClick={create}>{busy ? 'Making the link…' : file.warning ? 'Share anyway' : 'Create link and PIN'}</button>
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
        <p className="text-sm text-muted">Works until {dateTime(share.expiresAt)}. Then the online copy is deleted.</p>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-quiet" onClick={async () => { try { await vault.stopLink(file); onClose() } catch (e) { setNote(message(e)) } }}>Stop sharing</button>
          <button className="btn" onClick={copy}>Copy link</button>
        </div>
        <p aria-live="polite">{note}</p>
        <div className="border-t border-line pt-4"><FriendShare file={file} /></div>
      </div>
    </Dialog>
  )
}
