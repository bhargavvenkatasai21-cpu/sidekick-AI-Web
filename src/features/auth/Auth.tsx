import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthPage from './AuthPage'
import { authApi } from './api'
import type { User } from '@/shared/types'
import { message } from '@/shared/lib/useData'

export default function Auth({ signup = false, onDone }: { signup?: boolean; onDone: (u: User) => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const email = String(form.get('email')).trim().toLowerCase()
    const name = String(form.get('name') ?? '').trim()
    const password = String(form.get('password'))
    if (signup && !name) return setError('Enter your name.')
    setBusy(true); setError('')
    try {
      onDone(signup ? await authApi.signup(name, email, password) : await authApi.login(email, password))
      navigate('/')
    } catch (err) { setError(message(err)); setBusy(false) }
  }

  return (
    <AuthPage title={signup ? 'Create your account' : 'Log in'} busy={busy} onSubmit={submit}>
      {signup && <label className="block space-y-1 font-medium">Name<input className="field" name="name" autoComplete="name" required maxLength={60} /></label>}
      <label className="block space-y-1 font-medium">{signup ? 'Email' : 'Email or username'}
        <input className="field" name="email" type={signup ? 'email' : 'text'} autoComplete={signup ? 'email' : 'username'} autoCapitalize="none" spellCheck={false} maxLength={254} required />
      </label>
      <label className="block space-y-1 font-medium">Password
        <input className="field" name="password" type="password" minLength={signup ? 8 : undefined} maxLength={72} required autoComplete={signup ? 'new-password' : 'current-password'} />
      </label>
      {signup && <p className="text-sm text-muted">Use 8 or more characters.</p>}
      {!signup && <Link className="inline-block font-semibold text-leaf underline" to="/forgot-password">Forgot password?</Link>}
      {error && <p role="alert" className="text-danger">{error}</p>}
      <button className="btn w-full" disabled={busy}>{busy ? 'One moment…' : signup ? 'Create account' : 'Log in'}</button>
      <p className="text-muted">{signup ? 'Already have an account?' : 'New here?'}{' '}
        <Link className="font-semibold text-leaf underline" to={signup ? '/login' : '/signup'}>{signup ? 'Log in' : 'Create an account'}</Link>
      </p>
    </AuthPage>
  )
}
