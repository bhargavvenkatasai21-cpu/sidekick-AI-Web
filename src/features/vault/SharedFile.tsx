import { Download } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { useAlert } from '@/shared/ui/alertContext'
import Logo from '@/app/Logo'
import Progress from '@/shared/ui/Progress'
import { vaultApi } from './api'
import { saveAs } from '@/shared/lib/download'
import { fileSize } from '@/shared/lib/format'
import type { SharedFile as Shared } from './types'
import { message } from '@/shared/lib/useData'

export default function SharedFile() {
  const { token = '' } = useParams()
  const [file, setFile] = useState<Shared>()
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [percent, setPercent] = useState<number>()
  const { alert } = useAlert()

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(''); setBusy(true)
    try { setFile(await vaultApi.openShare(token, pin)) }
    catch (err) { setError(message(err)) }
    setBusy(false)
  }
  async function download(f: Shared) {
    try { saveAs(f.name, await vaultApi.sharedContent(token, pin, f.size, setPercent)) }
    catch (e) { alert({ title: 'The file was not downloaded', text: message(e) }) }
    setPercent(undefined)
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-5">
      <Logo />
      <div className="panel p-6">
        {file ? (
          <div className="space-y-4">
            <div><h1 className="text-2xl break-words">{file.name}</h1><p className="text-muted">{file.kind}, {fileSize(file.size)}</p></div>
            {percent === undefined ? <button className="btn w-full" onClick={() => void download(file)}><Download size={18} />Download</button>
              : <Progress label="Downloading" percent={percent} />}
          </div>
        ) : (
          <form onSubmit={submit}><fieldset disabled={busy} className="min-w-0 space-y-4">
            <h1 className="text-2xl">Someone shared a file with you</h1>
            <label className="block space-y-1 font-medium">6-digit PIN
              <input className="field text-center text-2xl tracking-widest" name="pin" value={pin} onChange={(e) => setPin(e.target.value)} inputMode="numeric" autoComplete="off" pattern="[0-9]{6}" title="Enter all 6 digits" maxLength={6} required />
            </label>
            <button className="btn w-full">{busy ? 'One moment…' : 'Open file'}</button>
          </fieldset></form>
        )}
        {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      </div>
    </main>
  )
}
