import { KeyRound, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useAlert } from '@/shared/ui/alertContext'
import Loading from '@/shared/ui/Loading'
import DeleteAccountDialog from './DeleteAccountDialog'
import PasswordDialog from './PasswordDialog'
import { profileApi } from './api'
import type { User } from '@/shared/types'
import { message, useData } from '@/shared/lib/useData'

export default function Profile({ onChange }: { onChange: (u: User | null) => void }) {
  const { data: profile, error: failed, reload } = useData(profileApi.profile)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [changing, setChanging] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const { toast } = useAlert()
  if (!profile) return <Loading error={failed} onRetry={reload} />

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBusy(true); setError('')
    try {
      onChange(await profileApi.saveProfile({ name: String(form.get('name')).trim(), username: String(form.get('handle')).trim(), bio: String(form.get('bio')).trim() }))
      await reload()
      toast('Profile saved')
    } catch (err) { setError(message(err)) }
    setBusy(false)
  }
  return (
    <>
      <h1 className="mb-6 text-3xl">Your profile</h1>
      <div className="grid max-w-3xl gap-3 sm:gap-4">
        {/* The key shows the saved values again, such as @Asha saved as asha. */}
        <form key={`${profile.name} ${profile.username} ${profile.bio}`} onSubmit={save} className="panel"><fieldset disabled={busy} className="min-w-0 space-y-4">
          <label className="block space-y-1 font-medium">Name<input className="field" name="name" autoComplete="name" defaultValue={profile.name} maxLength={60} required /></label>
          <div className="space-y-1">
            <label className="block space-y-1 font-medium">Username<input className="field" name="handle" autoComplete="off" autoCapitalize="none" spellCheck={false} defaultValue={profile.username} maxLength={21} aria-describedby="username-help" required /></label>
            <p id="username-help" className="text-sm text-muted">Friends can add you with this. 3 to 20 letters, numbers or _, starting with a letter.</p>
          </div>
          <label className="block space-y-1 font-medium">Bio (optional)<textarea className="field" name="bio" rows={3} defaultValue={profile.bio} maxLength={160} /></label>
          {error && <p role="alert" className="text-danger">{error}</p>}
          <button className="btn w-full sm:w-auto" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
        </fieldset></form>
        <section className="panel flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-sans text-base font-medium">Email</h2>
            <p className="wrap-anywhere">{profile.email}</p>
            <p className="text-sm text-muted">Only you can see this.</p>
          </div>
          <button className="btn-quiet w-full sm:w-auto" onClick={() => setChanging(true)}><KeyRound size={18} />Change password</button>
        </section>
        <section className="panel flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-sans text-base font-medium">Delete account</h2>
            <p className="text-sm text-muted">Removes your account and everything in it.</p>
          </div>
          <button className="btn-quiet w-full text-danger sm:w-auto" onClick={() => setLeaving(true)}><Trash2 size={18} />Delete account</button>
        </section>
      </div>
      {changing && <PasswordDialog email={profile.email} onClose={() => setChanging(false)} />}
      {leaving && <DeleteAccountDialog email={profile.email} onClose={() => setLeaving(false)} onDeleted={() => onChange(null)} />}
    </>
  )
}
