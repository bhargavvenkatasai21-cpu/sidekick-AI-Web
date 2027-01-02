import { useState, type FormEvent } from 'react'
import { profileApi } from './api'
import { message } from '@/shared/lib/useData'
import { useAlert } from '@/shared/ui/alertContext'
import Dialog from '@/shared/ui/Dialog'

export default function PasswordDialog({ email, onClose }: { email: string; onClose: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { toast } = useAlert()

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBusy(true); setError('')
    try {
      await profileApi.changePassword(String(form.get('current')), String(form.get('next')))
      onClose(); toast('Password changed')
    } catch (err) { setError(message(err)); setBusy(false) }
  }
  return (
    <Dialog title="Change password" onClose={onClose}>
      <form onSubmit={submit}><fieldset disabled={busy} className="min-w-0 space-y-4">
        {/* Tells password managers which account this is. */}
        <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
        <label className="block space-y-1 font-medium">Current password<input className="field" name="current" type="password" autoComplete="current-password" maxLength={72} required /></label>
        <label className="block space-y-1 font-medium">New password<input className="field" name="next" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
        <p className="text-sm text-muted">Use 8 or more characters. Your other devices will be logged out.</p>
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? 'One moment…' : 'Save new password'}</button>
      </fieldset></form>
    </Dialog>
  )
}
