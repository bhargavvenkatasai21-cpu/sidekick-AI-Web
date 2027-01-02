import { ChevronRight, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAlert } from '@/shared/ui/alertContext'
import Dialog from '@/shared/ui/Dialog'
import Loading from '@/shared/ui/Loading'
import { friendsApi } from '@/features/friends/api'
import { tripsApi } from './api'
import { count, dayKey, money, shortDate } from '@/shared/lib/format'
import { balanceText } from './trip'
import { message, useData } from '@/shared/lib/useData'
import { useSameCount } from '@/features/notifications/waiting'

export default function Trips() {
  const { data, error, reload } = useData(async () => ({ ...await tripsApi.trips(), friends: (await friendsApi.friends()).friends }))
  useSameCount('trips', data?.invitations, reload)
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const { alert, toast } = useAlert()
  if (!data) return <Loading error={error} onRetry={reload} />

  async function answer(action: () => Promise<unknown>, done: string) {
    setBusy(true)
    try { await action(); toast(done) } catch (e) { alert({ title: 'That didn’t work', text: message(e) }) }
    await reload(); setBusy(false)
  }
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-3xl">Trips</h1><p className="mt-1 text-muted">Everyone adds what they paid. The app splits it.</p></div>
        <button className="btn" onClick={() => setAdding(true)}><Plus size={18} />New trip</button>
      </div>
      {error && <p role="alert" className="mb-4 text-danger">{error}</p>}
      <div className="grid gap-3 sm:gap-4">
        {data.invitations.map((i) => (
          <section key={i.id} className="panel flex flex-wrap items-center gap-3 border-sun">
            <p className="min-w-0 flex-1 basis-48 wrap-anywhere"><strong className="block">{i.name}</strong><span className="text-sm text-muted">{i.from} invited you</span></p>
            <div className="ml-auto flex gap-2">
              <button className="btn-quiet" disabled={busy} aria-label={`Decline ${i.name}`} onClick={() => answer(() => tripsApi.leaveTrip(i.id), 'Invitation declined')}>Decline</button>
              <button className="btn" disabled={busy} aria-label={`Join ${i.name}`} onClick={() => answer(() => tripsApi.joinTrip(i.id), `You joined ${i.name}`)}>Join</button>
            </div>
          </section>
        ))}
        {!data.trips.length && <p className="panel text-muted">No trips yet. Start one, invite your friends, and add bills as you go. It works for flat or mess bills too.</p>}
        <ul className="grid gap-3 sm:gap-4 lg:grid-cols-2">
          {data.trips.map((t) => (
            <li key={t.id}>
              <Link to={`/trips/${t.id}`} className="panel flex h-full items-center gap-3 hover:border-leaf">
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-xl font-semibold wrap-anywhere">{t.name}</span>
                  <span className="block text-sm text-muted">{count(t.people, 'person').replace('persons', 'people')}, {t.endedAt ? `ended ${shortDate(dayKey(new Date(t.endedAt)))}` : 'going on'}</span>
                  <span className={`mt-3 block font-semibold ${t.balance < 0 ? 'text-danger' : 'text-leaf'}`}>{t.total ? balanceText(t.balance) : 'No bills yet'}</span>
                </span>
                <span className="text-right"><span className="block text-sm text-muted">Total</span><span className="font-display text-xl font-semibold tabular-nums">{money(t.total)}</span></span>
                <ChevronRight className="shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>
      {adding && <NewTrip friends={data.friends} onClose={() => setAdding(false)} />}
    </>
  )
}

function NewTrip({ friends, onClose }: { friends: { username: string; name: string }[]; onClose: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const go = useNavigate()
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBusy(true); setError('')
    try { const { id } = await tripsApi.addTrip(String(form.get('name')).trim(), form.getAll('friend').map(String)); void go(`/trips/${id}`) }
    catch (err) { setError(message(err)); setBusy(false) }
  }
  return (
    <Dialog title="New trip" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <label className="block space-y-1 font-medium">Trip name<input className="field" name="name" maxLength={60} required placeholder="Goa with the gang" /></label>
        <fieldset>
          <legend className="mb-1 font-medium">Invite friends</legend>
          {friends.map((f) => <label key={f.username} className="check"><input type="checkbox" name="friend" value={f.username} /><span className="min-w-0 wrap-anywhere">{f.name} <span className="text-sm text-muted">@{f.username}</span></span></label>)}
          {!friends.length && <p className="text-muted">You have no friends here yet. <Link to="/friends" className="font-semibold text-leaf underline">Add a friend</Link> first, or invite them later.</p>}
        </fieldset>
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? 'Starting…' : 'Start trip'}</button>
      </form>
    </Dialog>
  )
}
