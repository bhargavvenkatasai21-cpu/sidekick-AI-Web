import { Check, ChevronLeft, Flag, Pencil, Plus, Trash2, UserPlus, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAlert } from '@/shared/ui/alertContext'
import Avatar from '@/shared/ui/Avatar'
import Dialog from '@/shared/ui/Dialog'
import Loading from '@/shared/ui/Loading'
import WhenField from '@/shared/ui/WhenField'
import { friendsApi } from '@/features/friends/api'
import { tripsApi } from './api'
import { isFuture, rightNow } from '@/shared/lib/calendar'
import { dayKey, money, shortDate, whenText } from '@/shared/lib/format'
import { balanceText, nameIn, paysText, resultText, splitText } from './trip'
import type { Trip, TripBill } from './types'
import { message, useData } from '@/shared/lib/useData'

export default function TripPage() {
  const { id = '' } = useParams()
  const { data: trip, error, reload } = useData(() => tripsApi.trip(id))
  const [open, setOpen] = useState<{ bill?: TripBill } | 'invite' | null>(null)
  const { alert, toast } = useAlert()
  const go = useNavigate()
  const back = <Link to="/trips" className="mb-2 inline-flex min-h-11 items-center gap-1 font-semibold text-leaf"><ChevronLeft size={18} aria-hidden />Trips</Link>
  if (!trip) return <>{back}<Loading error={error} onRetry={reload} /></>

  const mine = trip.owner === trip.me
  const ended = !!trip.endedAt
  const me = trip.members.find((m) => m.username === trip.me)!
  const joined = trip.members.filter((m) => m.joined)
  const waiting = trip.members.filter((m) => !m.joined)

  const saved = async (done: string) => { setOpen(null); toast(done); await reload() }
  async function run(action: () => Promise<unknown>, done: string) {
    try { await action(); toast(done) } catch (e) { alert({ title: 'That didn’t work', text: message(e) }) }
    await reload()
  }
  const ask = (title: string, text: string, label: string, action: () => Promise<unknown>, done: string, leave = false) => alert({
    title, text, confirm: { label, run: async () => {
      await action(); toast(done)
      if (leave) void go('/trips'); else await reload()
    } },
  })
  const bills = <Bills trip={trip} onEdit={(bill) => setOpen({ bill })}
    onDelete={(b) => ask('Delete this bill?', `${b.title}, ${money(b.amount)}. It will be deleted for everyone on the trip.`, 'Delete', () => tripsApi.deleteBill(trip.id, b.id), 'Bill deleted')} />

  return (
    <>
      {back}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl wrap-anywhere">{trip.name}</h1>
          <p className="mt-1 text-muted">{ended ? `Ended ${shortDate(dayKey(new Date(trip.endedAt!)))}` : 'Going on now'}</p>
        </div>
        {!ended && <div className="flex flex-wrap gap-2">
          {mine && !!trip.bills.length && <button className="btn-quiet" onClick={() => ask('End this trip?', 'Nobody can add or change bills after this. You will see who pays whom.', 'End trip', () => tripsApi.endTrip(trip.id), 'Trip ended')}><Flag size={18} />End trip</button>}
          <button className="btn" onClick={() => setOpen({})}><Plus size={18} />Add bill</button>
        </div>}
      </div>
      {error && <p role="alert" className="mb-4 text-danger">{error}</p>}
      <div className="grid grid-cols-1 items-start gap-3 sm:gap-4 lg:grid-cols-[3fr_2fr]">
        <section className="panel border-leaf bg-leaf text-white lg:col-span-2">
          <h2 className="font-sans text-base font-medium">Total spent</h2>
          <p className="mt-1 font-display text-4xl font-semibold wrap-anywhere tabular-nums sm:text-5xl">{money(trip.total)}</p>
          <p className="mt-3">You paid {money(me.paid)}. Your share is {money(me.share)}.</p>
          <p className="mt-1 text-lg font-semibold text-sun">{trip.total ? balanceText(me.balance) : 'Add the first bill to start.'}</p>
        </section>

        {ended ? (
          <section className="slip lg:row-span-2" aria-label="Trip summary">
            <h2 className="text-center text-xl">Trip summary</h2>
            <p className="text-center text-sm text-muted">{trip.name}</p>
            {bills}
            <p className="flex justify-between gap-3 border-y-2 border-dashed border-line py-3 font-display text-xl font-semibold"><span>Total</span><span className="tabular-nums">{money(trip.total)}</span></p>
            <Sums trip={trip} />
          </section>
        ) : <section className="panel lg:row-span-3"><h2 className="text-xl">Bills</h2>{bills}</section>}

        <section className="panel">
          <h2 className="mb-1 text-xl">{ended ? 'Settle up' : 'Who pays whom so far'}</h2>
          {!trip.toPay.length && <p className="py-2 text-muted">{trip.total ? 'Everyone is settled.' : 'This shows up after the first bill.'}</p>}
          <ul className="divide-y divide-line">
            {trip.toPay.map((t) => (
              <li key={`${t.from} ${t.to}`} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
                <p className="min-w-0 flex-1 basis-40 font-semibold wrap-anywhere">{paysText(trip, t.from, t.to)}</p>
                <span className="font-semibold tabular-nums">{money(t.amount)}</span>
                {ended && t.to === trip.me && <button className="btn w-full" aria-label={`I got ${money(t.amount)} from ${nameIn(trip, t.from)}`} onClick={() => run(() => tripsApi.markReceived(trip.id, t.from, t.amount), 'Marked as received')}><Check size={18} />I got this money</button>}
              </li>
            ))}
            {trip.payments.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-3 text-muted">
                <Check size={18} className="shrink-0 text-leaf" aria-hidden />
                <span className="min-w-0 flex-1 wrap-anywhere">{paysText(trip, p.from, p.to, true)} {money(p.amount)}</span>
                {p.to === trip.me && <button className="min-h-11 px-1 font-semibold text-leaf underline" aria-label={`Undo ${money(p.amount)} from ${nameIn(trip, p.from)}`} onClick={() => run(() => tripsApi.undoReceived(trip.id, p.id), 'Payment undone')}>Undo</button>}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-muted">{ended ? 'Pay with UPI or cash yourself. The person who gets the money marks it here.' : 'Settle once the trip has ended, because new bills change this.'}</p>
          {ended && mine && !trip.payments.length && <button className="btn-quiet mt-3 w-full" onClick={() => run(() => tripsApi.reopenTrip(trip.id), 'Trip is open again')}>Forgot a bill? Open the trip again</button>}
        </section>

        {!ended && <section className="panel"><h2 className="mb-1 text-xl">Who spent how much</h2><Sums trip={trip} /></section>}

        {!ended && <section className="panel">
          <div className="flex items-center justify-between gap-3"><h2 className="text-xl">People</h2><button className="btn-quiet" onClick={() => setOpen('invite')}><UserPlus size={18} />Invite</button></div>
          <ul className="mt-2 divide-y divide-line">
            {[...joined, ...waiting].map((m) => (
              <li key={m.username} className="flex min-h-15 items-center gap-3 py-2">
                <Avatar name={m.name} />
                <span className="min-w-0 flex-1 wrap-anywhere"><span className="block font-semibold">{m.username === trip.me ? `${m.name} (you)` : m.name}</span><span className="text-sm text-muted">{m.gone ? 'No longer on Sidekick' : m.joined ? (m.username === trip.owner ? 'Started the trip' : `@${m.username}`) : 'Invited, not joined yet'}</span></span>
                {mine && !m.gone && m.username !== trip.me && <button className="icon-btn" aria-label={`Remove ${m.name}`} onClick={() => ask('Remove from the trip?', `${m.name} (@${m.username}).`, 'Remove', () => tripsApi.removeFromTrip(trip.id, m.username), 'Removed from the trip')}><X size={20} /></button>}
              </li>
            ))}
          </ul>
          {mine ? !trip.bills.length && <button className="mt-2 min-h-11 font-semibold text-danger underline" onClick={() => ask('Delete this trip?', `${trip.name}. This can’t be undone.`, 'Delete', () => tripsApi.deleteTrip(trip.id), 'Trip deleted', true)}>Delete trip</button>
            : <button className="mt-2 min-h-11 font-semibold text-danger underline" onClick={() => ask('Leave this trip?', 'You can only leave when you are not part of any bill.', 'Leave', () => tripsApi.leaveTrip(trip.id), 'You left the trip', true)}>Leave trip</button>}
        </section>}
      </div>
      {open === 'invite' && <InviteDialog trip={trip} onClose={() => { setOpen(null); void reload() }} />}
      {open && open !== 'invite' && <BillDialog trip={trip} bill={open.bill} onClose={() => setOpen(null)} onSaved={saved} />}
    </>
  )
}

function Bills({ trip, onEdit, onDelete }: { trip: Trip; onEdit: (b: TripBill) => void; onDelete: (b: TripBill) => void }) {
  if (!trip.bills.length) return <p className="py-3 text-muted">No bills yet. Add what you paid, like petrol or the hotel.</p>
  return (
    <ul className="divide-y divide-line">
      {trip.bills.map((b) => (
        <li key={b.id} className="py-3">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold wrap-anywhere">{b.title}</p>
              <p className="text-sm text-muted wrap-anywhere">{nameIn(trip, b.paidBy)} paid, {whenText(b.date, b.time)}</p>
              <p className="text-sm font-medium text-leaf wrap-anywhere">{splitText(trip, b)}</p>
            </div>
            <span className="font-semibold tabular-nums">{money(b.amount)}</span>
          </div>
          {!trip.endedAt && b.paidBy === trip.me && <div className="-mb-2 flex justify-end">
            <button className="icon-btn" aria-label={`Change ${b.title}`} title="Change" onClick={() => onEdit(b)}><Pencil size={18} /></button>
            <button className="icon-btn" aria-label={`Delete ${b.title}`} title="Delete" onClick={() => onDelete(b)}><Trash2 size={18} /></button>
          </div>}
        </li>
      ))}
    </ul>
  )
}

/** What each person paid, their share, and what is left between the two. */
function Sums({ trip }: { trip: Trip }) {
  return (
    <ul className="divide-y divide-line">
      {trip.members.filter((m) => m.joined).map((m) => (
        <li key={m.username} className="py-3">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 font-semibold wrap-anywhere">{nameIn(trip, m.username)}</span>
            <span className={`shrink-0 text-sm font-semibold ${m.balance < 0 ? 'text-danger' : 'text-leaf'}`}>{resultText(m.balance)}</span>
          </div>
          <div className="my-2 h-2 overflow-hidden rounded-full bg-paper" aria-hidden><div className="h-full rounded-full bg-leaf" style={{ width: `${trip.total ? (m.paid / trip.total) * 100 : 0}%` }} /></div>
          <p className="flex justify-between gap-3 text-sm text-muted tabular-nums"><span>Paid {money(m.paid)}</span><span>Share {money(m.share)}</span></p>
        </li>
      ))}
    </ul>
  )
}

function BillDialog({ trip, bill, onClose, onSaved }: { trip: Trip; bill?: TripBill; onClose: () => void; onSaved: (done: string) => Promise<void> }) {
  const joined = trip.members.filter((m) => m.joined && !m.gone)
  const waiting = trip.members.filter((m) => !m.joined)
  const [amount, setAmount] = useState(bill ? String(bill.amount) : '')
  const [sharing, setSharing] = useState(() => (bill ? bill.parts.map((p) => p.username).filter((u) => joined.some((m) => m.username === u)) : joined.map((m) => m.username)))
  const [when, setWhen] = useState(() => (bill ? { date: bill.date, time: bill.time ?? '12:00' } : rightNow()))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const title = String(new FormData(e.currentTarget).get('title')).trim()
    if (!title) return setError('Enter what it was for.')
    if (!sharing.length) return setError('Choose who shares this bill.')
    if (isFuture(when)) return setError('Choose a time that has already passed.')
    setBusy(true); setError('')
    try { await tripsApi.saveBill(trip.id, { title, amount: Number(amount), ...when, sharedBy: sharing }, bill?.id); await onSaved(bill ? 'Bill changed' : 'Bill added') }
    catch (err) { setError(message(err)); setBusy(false) }
  }
  return (
    <Dialog title={bill ? 'Change bill' : 'Add what you paid'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <label className="block space-y-1 font-medium">Amount (₹)<input className="field" type="number" inputMode="decimal" min="0.01" max="10000000" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label className="block space-y-1 font-medium">What was it for?<input className="field" name="title" required maxLength={80} defaultValue={bill?.title} /></label>
        <fieldset>
          <legend className="mb-1 font-medium">Split between</legend>
          {joined.map((m) => <label key={m.username} className="check"><input type="checkbox" checked={sharing.includes(m.username)}
            onChange={(e) => setSharing(e.target.checked ? [...sharing, m.username] : sharing.filter((u) => u !== m.username))} /><span className="min-w-0 wrap-anywhere">{nameIn(trip, m.username)}</span></label>)}
          {!!waiting.length && <p className="mt-1 text-sm text-muted">{waiting.map((m) => m.name).join(', ')}: not joined yet. After they join, change this bill to include them.</p>}
        </fieldset>
        {Number(amount) > 0 && !!sharing.length && <p role="status" className="rounded-xl bg-mint p-3 font-semibold">{sharing.length === 1 ? `${money(Number(amount))} for one person` : `${money(Number(amount) / sharing.length)} each for ${sharing.length} people`}</p>}
        <WhenField value={when} onChange={(w) => { setWhen(w); setError('') }} />
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? 'Saving…' : 'Save bill'}</button>
      </form>
    </Dialog>
  )
}

function InviteDialog({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const { data, error } = useData(async () => (await friendsApi.friends()).friends)
  const [invited, setInvited] = useState<string[]>([])
  const [problem, setProblem] = useState('')
  const left = data?.filter((f) => !trip.members.some((m) => m.username === f.username))
  async function invite(username: string) {
    setProblem('')
    try { await tripsApi.inviteToTrip(trip.id, username); setInvited((now) => [...now, username]) } catch (e) { setProblem(message(e)) }
  }
  return (
    <Dialog title="Invite friends" onClose={onClose}>
      {(error || problem) && <p role="alert" className="mb-2 text-danger">{error || problem}</p>}
      {left && !left.length && <p className="text-muted">All your friends are already here. <Link to="/friends" className="font-semibold text-leaf underline">Add a friend</Link> to invite more people.</p>}
      <ul className="divide-y divide-line">
        {left?.map((f) => (
          <li key={f.username} className="flex min-h-15 items-center gap-3 py-2">
            <span className="min-w-0 flex-1 wrap-anywhere"><span className="block font-semibold">{f.name}</span><span className="text-sm text-muted">@{f.username}</span></span>
            {invited.includes(f.username) ? <span className="font-semibold text-leaf">Invited</span> : <button className="btn" aria-label={`Invite ${f.name}`} onClick={() => invite(f.username)}>Invite</button>}
          </li>
        ))}
      </ul>
    </Dialog>
  )
}
