import { BASE, json, keep, KEY, send, type Session, session } from '@/shared/lib/http'

export const authApi = {
  currentUser: () => session()?.user ?? null,
  login: async (login: string, password: string) => keep(await json<Session>('POST', '/auth/login', { login, password }, true)),
  signup: async (name: string, email: string, password: string) => keep(await json<Session>('POST', '/auth/signup', { name, email, password }, true)),
  /** Emails a code. The answer is the same when the email has no account. */
  sendResetCode: (email: string) => send('POST', '/auth/forgot-password', { email }, true),
  checkResetCode: (email: string, code: string) => send('POST', '/auth/verify-code', { email, code }, true),
  resetPassword: (email: string, code: string, password: string) => send('POST', '/auth/reset-password', { email, code, password }, true),
  /** Logs out here at once, and tells the server so that the token stops working everywhere. */
  logout() {
    const token = session()?.token
    localStorage.removeItem(KEY)
    if (token) void fetch(`${BASE}/api/logout`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, keepalive: true }).catch(() => {})
  },
}
