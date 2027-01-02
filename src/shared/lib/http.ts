/** Talks to the Spring Boot backend: logins, time limits, errors and progress. The calls are in each feature’s api.ts. */
import type { User } from '@/shared/types'
import type { FileKind } from '@/features/vault/types'

/** The most that can be shared online at one time. */
export const MAX_SHARE = 50 * 1024 * 1024

/** Empty on this PC: Vite passes /api on to the backend. Online, set VITE_API_URL to the backend's address. */
export const BASE = import.meta.env.VITE_API_URL ?? ''
export const KEY = 'sidekick-session'
export const LOGGED_OUT = 'sidekick:logged-out'

/** The server's own answer, unlike losing the connection to it. */
export class ApiError extends Error {
  status: number
  constructor(text: string, status: number) { super(text); this.status = status }
}

export interface Session { token: string; user: User }
export function session(): Session | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null } catch { return null }
}
export function keep(s: Session) {
  localStorage.setItem(KEY, JSON.stringify(s))
  return s.user
}

/** How long to wait, in milliseconds. Google can need a minute to read a file. */
export const USUAL = 20_000
export const READING = 75_000
/** A file may take as long as it needs, but not stand still for this long. */
export const SILENT = 30_000

/** Ends a request that takes too long. again() starts the time over. No limit means it may take forever. */
export function stopwatch(limit?: number, outer?: AbortSignal) {
  const control = new AbortController()
  const end = () => control.abort()
  let timer: ReturnType<typeof setTimeout> | undefined
  const watch = {
    late: false, signal: control.signal, end,
    stop: () => clearTimeout(timer),
    again(next = limit) {
      clearTimeout(timer)
      if (next) timer = setTimeout(() => { watch.late = true; end() }, next)
    },
  }
  if (outer?.aborted) end()
  outer?.addEventListener('abort', end, { once: true })
  watch.again()
  return watch
}
export const lost = (late: boolean) => new Error(
  late ? 'The server is taking too long to answer. Try again in a minute.'
    : navigator.onLine === false ? 'You’re offline. Connect to the internet and try again.'
      : 'Can’t reach the server. Check your connection and try again.')

export function refused(status: number, body: string, loggedIn: boolean) {
  if (status === 401 && loggedIn) {
    localStorage.removeItem(KEY)
    window.dispatchEvent(new Event(LOGGED_OUT))
    return new Error('Your login has expired. Log in again.')
  }
  let text: string | undefined
  try { text = (JSON.parse(body) as { message?: string } | null)?.message } catch { /* not from our backend */ }
  return new ApiError(text || (status >= 500 ? 'The server isn’t responding. Try again in a minute.'
    : status === 429 ? 'Too many tries. Wait a minute and try again.'
      : status === 404 ? 'This was not found. It may have been deleted.' : 'That didn’t work. Try again.'), status)
}

export interface Extra { key?: string; signal?: AbortSignal; keepalive?: boolean; limit?: number }
export async function send(method: string, path: string, body?: object, open = false, extra: Extra = {}) {
  const headers = new Headers()
  const token = open ? undefined : session()?.token
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (extra.key) headers.set('X-Room-Key', extra.key)
  // Files are read from the disk as they are sent, so their size does not matter.
  const raw = body instanceof FormData || body instanceof Blob
  if (body && !raw) headers.set('Content-Type', 'application/json')
  if (body instanceof Blob) headers.set('Content-Type', 'application/octet-stream')
  const watch = stopwatch('limit' in extra ? extra.limit : USUAL, extra.signal)
  let res: Response
  try {
    res = await fetch(`${BASE}/api${path}`, { method, headers, body: raw ? body : body && JSON.stringify(body), signal: watch.signal, keepalive: extra.keepalive })
  } catch { throw lost(watch.late) }
  finally { watch.stop() }
  if (res.ok) return res
  throw refused(res.status, await res.text().catch(() => ''), !!token)
}
export const json = async <T>(method: string, path: string, body?: object, open = false, extra?: Extra) => (await send(method, path, body, open, extra)).json() as Promise<T>

/** Called with how much of a file has moved, from 0 to 100. */
export type OnProgress = (percent: number) => void
export const percent = (moved: number, size: number) => Math.min(100, Math.floor((moved / Math.max(1, size)) * 100))

/** Downloads a file and says how far it is. The size comes from the file's details, because some connections leave it out. */
export async function download(method: string, path: string, size: number, onProgress?: OnProgress, body?: object, open = false) {
  const watch = stopwatch(SILENT)
  onProgress?.(0)
  try {
    const res = await send(method, path, body, open, { signal: watch.signal })
    const reader = res.body!.getReader()
    const parts: BlobPart[] = []
    let moved = 0
    for (;;) {
      watch.again()
      const { done, value } = await reader.read().catch(() => { throw lost(watch.late) })
      if (done) return new Blob(parts)
      parts.push(value as BlobPart)
      onProgress?.(percent(moved += value.length, size))
    }
  } finally { watch.stop() }
}

/** Sends a file and says how far it is. fetch can't do that. wait is how long the server may think once it has the file. */
export function upload<T>(path: string, form: FormData, wait: number, onProgress?: OnProgress): Promise<T> {
  return new Promise((done, failed) => {
    const token = session()?.token
    const request = new XMLHttpRequest()
    const watch = stopwatch(SILENT)
    const end = (e: Error) => { watch.stop(); failed(e) }
    watch.signal.addEventListener('abort', () => request.abort())
    request.open('POST', `${BASE}/api${path}`)
    if (token) request.setRequestHeader('Authorization', `Bearer ${token}`)
    onProgress?.(0)
    request.upload.onprogress = (e) => { watch.again(); if (e.total) onProgress?.(percent(e.loaded, e.total)) }
    request.upload.onload = () => { watch.again(wait); onProgress?.(100) }
    request.onerror = () => end(lost(false))
    request.onabort = () => end(lost(watch.late))
    request.onload = () => {
      if (request.status >= 300) return end(refused(request.status, request.responseText, !!token))
      watch.stop()
      try { done(JSON.parse(request.responseText) as T) } catch { failed(refused(500, '', false)) }
    }
    request.send(form)
  })
}

export function withFile(file: File, kind: FileKind) {
  const form = new FormData()
  form.append('file', file)
  form.append('kind', kind)
  return form
}
