import { Download } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import Logo from '../components/Logo'
import { api } from '../lib/api'
import { saveAs } from '../lib/download'
import { fileSize } from '../lib/format'
import type { SharedFile as Shared } from '../lib/types'
import { message } from '../lib/useData'

export default function SharedFile() {
  const { token = '' } = useParams()
  const [file, setFile] = useState<Shared>()
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError('')
    try { setFile(await api.openShare(token, pin)) }
    catch (err) { setError(message(err)) }
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-5">
      <Logo />
      <div className="panel p-6">
        {file ? (
          <div className="space-y-4">
            <div><h1 className="text-2xl break-words">{file.name}</h1><p className="text-muted">{file.kind}, {fileSize(file.size)}</p></div>
            <button className="btn w-full" onClick={() => { setError(''); void api.sharedContent(token, pin).then((c) => saveAs(file.name, c), (e) => setError(message(e))) }}><Download size={18} />Download</button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <h1 className="text-2xl">Someone shared a file with you</h1>
            <label className="block space-y-1 font-medium">6-digit PIN
              <input className="field text-center text-2xl tracking-widest" name="pin" value={pin} onChange={(e) => setPin(e.target.value)} inputMode="numeric" autoComplete="off" pattern="[0-9]{6}" title="Enter all 6 digits" maxLength={6} required />
            </label>
            <button className="btn w-full">Open file</button>
          </form>
        )}
        {error && <p role="alert" className="mt-4 text-danger">{error}</p>}
      </div>
    </main>
  )
}
