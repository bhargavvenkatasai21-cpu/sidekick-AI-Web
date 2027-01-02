import { render } from '@testing-library/react'
import { createElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import App from '@/app/App'
import { dayKey } from '@/shared/lib/format'
import type { Expense } from '@/features/expenses/types'
import type { Profile } from '@/features/profile/types'
import type { CloudFile } from '@/features/vault/types'

export class Refuse extends Error {
  status: number
  constructor(status: number, message = '') { super(message); this.status = status }
}
interface Call { route: string; body: unknown; token: string | null }
type Handler = (body: never, id: string) => unknown

export const expense = (e: Partial<Expense> = {}): Expense => ({ id: crypto.randomUUID(), title: 'Tea', amount: 20, date: dayKey(), time: null, category: 'Food', ...e })
/** A file that is shared now. */
export const file = (f: Partial<CloudFile> = {}): CloudFile =>
  ({ id: 'c1', name: 'notes.txt', type: 'text/plain', size: 2048, kind: 'Notes', uploadedAt: '2026-12-26T10:00:00Z', warning: null, share: null, sharedUntil: new Date(Date.now() + 3_600_000).toISOString(), ...f })
export const profile = (p: Partial<Profile> = {}): Profile => ({ name: 'Asha', username: 'asha1234', bio: '', email: 'asha@example.com', joinedAt: '2026-12-26T10:00:00Z', ...p })
export const share = (s = {}) => ({ token: 'abc', pin: '042137', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), attemptsLeft: 5, ...s })

/** Uploads stand still at 42% until this is done. */
let uploading = async () => {}
export const holdUploads = (until: () => Promise<void>) => { uploading = until }

/** Stands in for the Spring Boot backend. Pass handlers to change how a route answers. */
export function fakeServer(data: { expenses?: Expense[]; budget?: number; files?: CloudFile[] } = {}, handlers: Record<string, Handler> = {}) {
  uploading = async () => {}
  const state = { expenses: data.expenses ?? [], budget: data.budget ?? 0, files: data.files ?? [] }
  const calls: Call[] = []
  const session = (b: { name?: string; email?: string }) => ({ token: 'tok', user: { name: b.name ?? 'Asha', email: b.email ?? 'asha@example.com' } })
  const routes: Record<string, Handler> = {
    'POST /auth/login': session, 'POST /auth/signup': session,
    'POST /auth/forgot-password': () => null, 'POST /auth/verify-code': () => null, 'POST /auth/reset-password': () => null,
    'POST /logout': () => null, 'PUT /me/password': () => null,
    'GET /expenses': () => state.expenses,
    'POST /expenses': (b: Expense) => { const e = { ...b, id: 'new' }; state.expenses = [e, ...state.expenses]; return e },
    'DELETE /expenses/:id': (_, id) => { state.expenses = state.expenses.filter((e) => e.id !== id) },
    'GET /budget': () => ({ amount: state.budget }),
    'PUT /budget': (b: { amount: number }) => { state.budget = b.amount; return b },
    'GET /files': () => state.files,
    'POST /files': (b: FormData) => { const f = file({ id: 'up', name: (b.get('file') as File).name, kind: b.get('kind') as CloudFile['kind'], sharedUntil: null }); state.files = [f, ...state.files]; return f },
    'DELETE /files/:id': (_, id) => { state.files = state.files.filter((f) => f.id !== id) },
    'GET /files/:id/content': () => 'file content',
    'POST /files/:id/share': (_, id) => { const s = share(); state.files = state.files.map((f) => (f.id === id ? { ...f, share: s, sharedUntil: s.expiresAt } : f)); return s },
    'DELETE /files/:id/share': (_, id) => { state.files = state.files.filter((f) => f.id !== id) },
    'GET /waiting': () => ({ friends: 0, trips: 0 }),
    'GET /profile': () => profile(), 'GET /friends': () => ({ friends: [], incoming: [], outgoing: [] }),
    'GET /friend-files': () => [], 'GET /files/:id/friends': () => [], 'GET /trips': () => ({ trips: [], invitations: [] }),
    'GET /ai': () => ({ on: false }), 'GET /interviews/scores': () => [],
    'POST /interviews/questions': () => ['Question A', 'Question B', 'Question C'],
    ...handlers,
  }
  async function answer(method: string, url: string, raw: unknown, token: string | null) {
    const path = url.replace(/^.*\/api/, '').replace(/\?.*/, '')
    const [, group, id, rest] = path.split('/')
    const exact = `${method} ${path}`
    const route = exact in routes ? exact : `${method} /${group}/:id${rest ? `/${rest}` : ''}`
    const body: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw
    calls.push({ route, body, token })
    if (!routes[route]) throw new Error(`The fake server has no ${route}`)
    try { return { status: 200, text: JSON.stringify((await routes[route](body as never, id)) ?? null) } }
    catch (e) {
      if (e instanceof Refuse) return { status: e.status, text: JSON.stringify({ message: e.message }) }
      throw e
    }
  }
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const ended = new Promise<never>((_, stop) => init.signal?.addEventListener('abort', () => stop(new DOMException('', 'AbortError'))))
    const r = await Promise.race([answer(init.method!, url, init.body, new Headers(init.headers).get('Authorization')), ended])
    return new Response(r.text, { status: r.status })
  })
  // Files are sent with XMLHttpRequest, which can say how far it is.
  vi.stubGlobal('XMLHttpRequest', class {
    upload = { onprogress: (() => {}) as (e: object) => void, onload: () => {} }
    onload = () => {}; onerror = () => {}; onabort = () => {}
    status = 0; responseText = ''; url = ''; token: string | null = null
    open(_: string, url: string) { this.url = url }
    setRequestHeader(name: string, value: string) { if (name === 'Authorization') this.token = value }
    abort() { this.onabort() }
    send(form: FormData) {
      queueMicrotask(async () => {
        this.upload.onprogress({ loaded: 42, total: 100 })
        await uploading()
        this.upload.onload()
        try { const r = await answer('POST', this.url, form, this.token); this.status = r.status; this.responseText = r.text; this.onload() } catch { this.onerror() }
      })
    }
  })
  return { state, calls, routes, sent: (route: string) => calls.filter((c) => c.route === route).map((c) => c.body) }
}

export const logIn = () => localStorage.setItem('sidekick-session', JSON.stringify({ token: 'tok', user: { name: 'Asha', email: 'asha@example.com' } }))
export const open = (path: string) => render(createElement(MemoryRouter, { initialEntries: [path] }, createElement(App)))
