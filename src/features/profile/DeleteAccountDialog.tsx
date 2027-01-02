import { useState, type FormEvent } from 'react'
import { profileApi } from './api'
import { message } from '@/shared/lib/useData'
import { useAlert } from '@/shared/ui/alertContext'
import Dialog from '@/shared/ui/Dialog'

export default function DeleteAccountDialog({ email, onClose, onDeleted }: { email: string; onClose: () => void; onDeleted: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { alert, toast } = useAlert()

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const password = String(new FormData(e.currentTarget).get('password'))
    setBusy(true); setError('')
    try {
      const clean = await profileApi.deleteAccount(password)
      onDeleted()
      if (clean) toast('Account deleted')
      else alert({ title: 'Account deleted', text: 'Some vault files could not be removed from this browser. Clear this website’s data in your browser settings.' })
    } catch (err) { setError(message(err)); setBusy(false) }
  }
  return (
    <Dialog title="Delete account" onClose={onClose}>
      <form onSubmit={submit}><fieldset disabled={busy} className="min-w-0 space-y-4">
        <p>This deletes your profile, expenses, friends, interview scores and shared files, and your vault files in this browser. <strong>This can’t be undone.</strong></p>
        <p className="text-sm text-muted">Bills you share with others on a trip stay for them, without your name. Vault files on your other devices, and files you downloaded, stay there.</p>
        <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
        <label className="block space-y-1 font-medium">Your password<input className="field" name="password" type="password" autoComplete="current-password" maxLength={72} required /></label>
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button className="btn w-full bg-danger! hover:opacity-90" disabled={busy}>{busy ? 'Deleting…' : 'Delete my account'}</button>
      </fieldset></form>
    </Dialog>
  )
}
