import { UserMinus, UserPlus, X } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAlert } from '@/shared/ui/alertContext'
import Avatar from '@/shared/ui/Avatar'
import Loading from '@/shared/ui/Loading'
import { friendsApi } from './api'
import { profileApi } from '@/features/profile/api'
import type { Friend } from './types'
import { message, useData } from '@/shared/lib/useData'
import { useSameCount } from '@/features/notifications/waiting'

export default function Friends() {
  const { data, error, reload } = useData(async () => ({ ...await friendsApi.friends(), me: await profileApi.profile() }))
  useSameCount('friends', data?.incoming, reload)
  const [to, setTo] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const { alert, toast } = useAlert()
  if (!data) return <Loading error={error} onRetry={reload} />

  async function add(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setProblem('')
    try {
      const { friends } = await friendsApi.addFriend(to.trim())
      setTo(''); toast(friends ? 'You are now friends' : 'Request sent')
      await reload()
    } catch (err) { setProblem(message(err)) }
    setBusy(false)
  }
  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true)
    try { await action(); toast(done) } catch (e) { alert({ title: 'That didn’t work', text: message(e) }) }
    await reload(); setBusy(false)
  }
  const askRemove = (f: Friend) => alert({
    title: 'Remove this friend?', text: `${f.name} (@${f.username}). You can add each other again later.`,
    confirm: { label: 'Remove', run: async () => {
      try { await friendsApi.removeFriend(f.username) } finally { await reload() }
      toast('Friend removed')
    } },
  })
  return (
    <>
      <h1 className="text-3xl">Friends</h1>
      <p className="mt-1 mb-6 text-muted">Your username is <Link to="/profile" className="font-semibold text-leaf underline wrap-anywhere">@{data.me.username}</Link></p>
      {error && <p role="alert" className="mb-4 text-danger">{error}</p>}
      <div className="grid gap-3 sm:gap-4">
        <form onSubmit={add} className="panel space-y-3">
          <label className="block space-y-1 font-medium">Username or email
            <span className="flex flex-col gap-2 sm:flex-row">
              <input className="field" value={to} onChange={(e) => setTo(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={254} placeholder="@username or name@example.com" required />
              <button className="btn shrink-0" disabled={busy}><UserPlus size={18} />Add friend</button>
            </span>
          </label>
          {problem && <p role="alert" className="text-danger">{problem}</p>}
        </form>
        {!!data.incoming.length && <Group title="Requests for you">
          {data.incoming.map((r) => <Person key={r.id} name={r.name} detail={`@${r.username}`}>
            <button className="btn-quiet" disabled={busy} aria-label={`Decline ${r.name}`} onClick={() => run(() => friendsApi.removeRequest(r.id), 'Request declined')}>Decline</button>
            <button className="btn" disabled={busy} aria-label={`Accept ${r.name}`} onClick={() => run(() => friendsApi.acceptRequest(r.id), 'You are now friends')}>Accept</button>
          </Person>)}
        </Group>}
        <Group title={`Your friends${data.friends.length ? ` (${data.friends.length})` : ''}`}>
          {data.friends.map((f) => <Person key={f.username} name={f.name} detail={`@${f.username}`} bio={f.bio}>
            <button className="icon-btn" aria-label={`Remove ${f.name}`} title="Remove friend" onClick={() => askRemove(f)}><UserMinus size={20} /></button>
          </Person>)}
          {!data.friends.length && <li className="pt-2 text-muted">No friends yet. Add someone with their username or email.</li>}
        </Group>
        {!!data.outgoing.length && <Group title="Waiting for an answer">
          {data.outgoing.map((r) => <Person key={r.id} name={r.sentTo}>
            <button className="icon-btn" disabled={busy} aria-label={`Cancel request to ${r.sentTo}`} title="Cancel request" onClick={() => run(() => friendsApi.removeRequest(r.id), 'Request cancelled')}><X size={20} /></button>
          </Person>)}
        </Group>}
      </div>
    </>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <section className="panel"><h2 className="mb-1 text-xl">{title}</h2><ul className="divide-y divide-line">{children}</ul></section>
}
function Person({ name, detail, bio, children }: { name: string; detail?: string; bio?: string; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <Avatar name={name} />
      <div className="min-w-0 flex-1 basis-24">
        <p className="font-semibold wrap-anywhere">{name}</p>
        {detail && <p className="text-sm text-muted wrap-anywhere">{detail}</p>}
        {bio && <p className="mt-1 text-sm wrap-anywhere">{bio}</p>}
      </div>
      <div className="ml-auto flex shrink-0 gap-2">{children}</div>
    </li>
  )
}
