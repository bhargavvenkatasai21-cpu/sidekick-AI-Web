import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAlert } from '@/shared/ui/alertContext'
import AuthPage from './AuthPage'
import { authApi } from './api'
import { message } from '@/shared/lib/useData'

const STEPS = {
  email: { title: 'Forgot your password?', button: 'Send code' },
  code: { title: 'Enter the code', button: 'Verify code' },
  password: { title: 'Set a new password', button: 'Save new password' },
}

export default function ForgotPassword() {
  const [step, setStep] = useState<keyof typeof STEPS>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { toast } = useAlert()
  const navigate = useNavigate()
  const address = email.trim().toLowerCase()

  async function run(work: () => Promise<unknown>) {
    setBusy(true); setError('')
    try { await work() } catch (err) { setError(message(err)) }
    setBusy(false)
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    void run(async () => {
      if (step === 'email') { await authApi.sendResetCode(address); setStep('code') }
      else if (step === 'code') { await authApi.checkResetCode(address, code); setStep('password') }
      else { await authApi.resetPassword(address, code, password); toast('Password changed. Log in with your new password.'); navigate('/login') }
    })
  }
  const again = () => run(async () => { await authApi.sendResetCode(address); setCode(''); setStep('code'); toast('New code sent') })

  return (
    <AuthPage title={STEPS[step].title} busy={busy} onSubmit={submit}>
      {step === 'email' && <>
        <p className="text-muted">We’ll email you a 6-digit code.</p>
        <label className="block space-y-1 font-medium">Email<input className="field" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      </>}
      {step === 'code' && <>
        <p className="wrap-anywhere text-muted">If {address} has an account, a code is on its way. It works for 10 minutes. Check spam too.</p>
        <label className="block space-y-1 font-medium">6-digit code
          <input className="field text-center text-2xl tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" title="The 6 digits from the email" required autoFocus
            value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
        </label>
      </>}
      {step === 'password' && <>
        {/* Tells password managers which account this is. */}
        <input type="text" name="username" autoComplete="username" value={address} readOnly hidden />
        <label className="block space-y-1 font-medium">New password
          <input className="field" type="password" autoComplete="new-password" minLength={8} maxLength={72} required autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <p className="text-sm text-muted">Use 8 or more characters. All your devices will be logged out.</p>
      </>}
      {error && <p role="alert" className="text-danger">{error}</p>}
      <button className="btn w-full" disabled={busy}>{busy ? 'One moment…' : STEPS[step].button}</button>
      <p className="flex flex-wrap gap-x-6 gap-y-2">
        {step !== 'email' && <button type="button" className="font-semibold text-leaf underline" disabled={busy} onClick={again}>Send a new code</button>}
        <Link className="font-semibold text-leaf underline" to="/login">Back to log in</Link>
      </p>
    </AuthPage>
  )
}
