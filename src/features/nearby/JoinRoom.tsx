import { useCallback, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { useAlert } from '@/shared/ui/alertContext'
import Logo from '@/app/Logo'
import RoomFiles from './RoomFiles'
import { nearbyApi } from './api'
import { message } from '@/shared/lib/useData'
import { useRoom } from './useRoom'

/** What the other laptop opens. It needs no account. */
export default function JoinRoom() {
  const { code: given = '' } = useParams()
  const { alert } = useAlert()
  const problem = useCallback((text: string) => alert({ title: 'The file was not saved', text }), [alert])
  const room = useRoom(problem)
  const [code, setCode] = useState(given.replace(/\D/g, '').slice(0, 6))
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError('Enter your name.')
    setBusy(true); setError('')
    try { room.enter(await nearbyApi.joinRoom(code, name.trim())) } catch (err) { setError(message(err)) }
    setBusy(false)
  }
  const { view } = room
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-6 p-5 sm:py-10">
      <Logo />
      {!room.room && (
        <form onSubmit={submit} className="panel space-y-4 p-6">
          <h1 className="text-2xl">Connect to a laptop</h1>
          <label className="block space-y-1 font-medium">Your name<input className="field" autoComplete="given-name" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="block space-y-1 font-medium">6-digit code
            <input className="field text-center text-2xl tracking-widest" inputMode="numeric" autoComplete="off" pattern="[0-9]{6}" title="The 6 digits on the other laptop" required
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
          </label>
          {(error || room.ended) && <p role="alert" className="text-danger">{error || room.ended}</p>}
          <button className="btn w-full" disabled={busy}>{busy ? 'One moment…' : 'Connect'}</button>
        </form>
      )}
      {room.room && view?.state !== 'open' && (
        <div className="panel space-y-4 p-6 text-center">
          <h1 className="text-2xl wrap-anywhere">{view?.other ? `Waiting for ${view.other}` : 'Connecting…'}</h1>
          <p role="status" className="text-muted">They need to click Allow on their laptop.</p>
          <button className="btn-quiet w-full" onClick={room.leave}>Cancel</button>
        </div>
      )}
      {view?.state === 'open' && <RoomFiles room={room} view={view} />}
    </main>
  )
}
