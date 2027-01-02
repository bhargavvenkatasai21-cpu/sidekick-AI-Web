import type { FormEventHandler, ReactNode } from 'react'
import Logo from '@/app/Logo'

/** The green panel and the form next to it, for logging in, signing up and resetting a password. */
export default function AuthPage({ title, busy, onSubmit, children }: { title: string; busy: boolean; onSubmit: FormEventHandler<HTMLFormElement>; children: ReactNode }) {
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
        <form onSubmit={onSubmit} className="w-full max-w-sm">
          {/* What was sent can't be changed while the server is checking it. */}
          <fieldset disabled={busy} className="min-w-0 space-y-4">
            <h2 className="text-2xl">{title}</h2>
            {children}
          </fieldset>
        </form>
      </main>
    </div>
  )
}
