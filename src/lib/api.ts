/** Every call to the Spring Boot backend is here. */
import type { Answer, Expense, FileKind, NewExpense, Report, Share, SharedFile, User, VaultFile } from './types'

export const MAX_VAULT = 50 * 1024 * 1024

/** Empty on this PC: Vite passes /api on to the backend. Online, set VITE_API_URL to the backend's address. */
const BASE = import.meta.env.VITE_API_URL ?? ''
const KEY = 'sidekick-session'
export const LOGGED_OUT = 'sidekick:logged-out'

interface Session { token: string; user: User }
function session(): Session | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null } catch { return null }
}
function keep(s: Session) {
  localStorage.setItem(KEY, JSON.stringify(s))
  return s.user
}

async function send(method: string, path: string, body?: object, open = false) {
  const headers = new Headers()
  const token = open ? undefined : session()?.token
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const form = body instanceof FormData
  if (body && !form) headers.set('Content-Type', 'application/json')
  let res: Response
  try {
    res = await fetch(`${BASE}/api${path}`, { method, headers, body: form ? body : body && JSON.stringify(body) })
  } catch {
    throw new Error('Can’t reach the server. Check your connection and try again.')
  }
  if (res.ok) return res
  if (res.status === 401 && token) {
    localStorage.removeItem(KEY)
    window.dispatchEvent(new Event(LOGGED_OUT))
    throw new Error('Your login has expired. Log in again.')
  }
  const reply = (await res.json().catch(() => null)) as { message?: string } | null
  throw new Error(reply?.message || (res.status >= 500 ? 'The server isn’t responding. Try again in a minute.' : 'That didn’t work. Try again.'))
}
const json = async <T>(method: string, path: string, body?: object, open = false) => (await send(method, path, body, open)).json() as Promise<T>

export const api = {
  currentUser: () => session()?.user ?? null,
  login: async (email: string, password: string) => keep(await json<Session>('POST', '/auth/login', { email, password }, true)),
  signup: async (name: string, email: string, password: string) => keep(await json<Session>('POST', '/auth/signup', { name, email, password }, true)),
  logout() { localStorage.removeItem(KEY) },

  expenses: () => json<Expense[]>('GET', '/expenses'),
  addExpense: (e: NewExpense) => json<Expense>('POST', '/expenses', e),
  deleteExpense: (id: string) => send('DELETE', `/expenses/${id}`),
  /** 0 means no budget has been set. */
  budget: async () => (await json<{ amount: number }>('GET', '/budget')).amount,
  setBudget: (amount: number) => send('PUT', '/budget', { amount }),

  files: () => json<VaultFile[]>('GET', '/files'),
  async upload(file: File, kind: FileKind) {
    if (file.size > MAX_VAULT) throw new Error('This file is over 50 MB. Choose a smaller one.')
    const form = new FormData()
    form.append('file', file)
    form.append('kind', kind)
    return json<VaultFile>('POST', '/files', form)
  },
  deleteFile: (id: string) => send('DELETE', `/files/${id}`),
  fileContent: async (id: string) => (await send('GET', `/files/${id}/content`)).blob(),
  createShare: (id: string, hours: number) => json<Share>('POST', `/files/${id}/share`, { hours }),
  stopShare: (id: string) => send('DELETE', `/files/${id}/share`),

  openShare: (token: string, pin: string) => json<SharedFile>('POST', `/shared/${encodeURIComponent(token)}`, { pin }, true),
  sharedContent: async (token: string, pin: string) => (await send('POST', `/shared/${encodeURIComponent(token)}/content`, { pin }, true)).blob(),

  questions: (fileId: string) => json<string[]>('GET', `/interviews/questions?fileId=${fileId}`),
  finishInterview: (fileId: string, answers: Answer[]) => json<Report>('POST', '/interviews', { fileId, answers }),
}
