import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import { api } from '../lib/api'
import type { User } from '../lib/types'
import { message } from '../lib/useData'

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
      onDone(signup ? await api.signup(name, email, password) : await api.login(email, password))
      navigate('/')
    } catch (err) { setError(message(err)); setBusy(false) }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <section className="flex flex-col justify-between gap-10 bg-leaf p-6 text-white lg:p-12">
        <Logo />
        <div className="max-w-md">
          <h1 className="text-3xl leading-tight lg:text-5xl">Living away from home, sorted.</h1>
          <p className="mt-4 hidden text-lg text-white/85 lg:block">Know where your money goes, share notes with a PIN, and practise for placements.</p>
        </div>
        <span className="hidden lg:block" />
      </section>
      <main className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <h2 className="text-2xl">{signup ? 'Create your account' : 'Log in'}</h2>
          {signup && <label className="block space-y-1 font-medium">Name<input className="field" name="name" autoComplete="name" required maxLength={60} /></label>}
          <label className="block space-y-1 font-medium">Email<input className="field" name="email" type="email" autoComplete="email" required /></label>
          <label className="block space-y-1 font-medium">Password
            <input className="field" name="password" type="password" minLength={signup ? 8 : undefined} maxLength={72} required autoComplete={signup ? 'new-password' : 'current-password'} />
          </label>
          {signup && <p className="text-sm text-muted">Use 8 or more characters.</p>}
          {error && <p role="alert" className="text-danger">{error}</p>}
          <button className="btn w-full" disabled={busy}>{busy ? 'One moment…' : signup ? 'Create account' : 'Log in'}</button>
          <p className="text-muted">{signup ? 'Already have an account?' : 'New here?'}{' '}
            <Link className="font-semibold text-leaf underline" to={signup ? '/login' : '/signup'}>{signup ? 'Log in' : 'Create an account'}</Link>
          </p>
        </form>
      </main>
    </div>
  )
}
