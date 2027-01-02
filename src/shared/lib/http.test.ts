import { describe, expect, it, vi } from 'vitest'
import { authApi } from '@/features/auth/api'
import { expensesApi } from '@/features/expenses/api'
import { interviewApi } from '@/features/interview/api'
import { vaultApi } from '@/features/vault/api'
import { fakeServer, file, logIn, Refuse } from '@/test/fakeServer'
import { LOGGED_OUT } from './http'

const never = () => new Promise(() => {})
const quick = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

it('gives up when the server does not answer in time', async () => {
  fakeServer({}, { 'GET /expenses': never }); quick()
  const waiting = expect(expensesApi.expenses()).rejects.toThrow('taking too long')
  await vi.advanceTimersByTimeAsync(20_000)
  await waiting
})

it('waits longer for a file to be read, but not forever', async () => {
  fakeServer({}, { 'POST /interviews/prepare': never }); quick()
  let ended = false
  const waiting = interviewApi.prepare(new File(['x'], 'cv.pdf'), 'Resume', '').catch((e: Error) => { ended = true; return e.message })
  await vi.advanceTimersByTimeAsync(60_000)
  expect(ended).toBe(false)
  await vi.advanceTimersByTimeAsync(20_000)
  expect(await waiting).toMatch('taking too long')
})

it('counts a download as its parts arrive', async () => {
  fakeServer(); const seen: number[] = []
  const part = new Uint8Array(25)
  vi.stubGlobal('fetch', async () => new Response(new ReadableStream({ start(c) { for (let i = 0; i < 4; i++) c.enqueue(part); c.close() } })))
  const content = await vaultApi.fileContent('c1', 100, (percent) => seen.push(percent))
  expect(seen).toEqual([0, 25, 50, 75, 100])
  expect(content.size).toBe(100)
})

it('stops a download that stands still', async () => {
  quick()
  vi.stubGlobal('fetch', async (_: string, init: RequestInit) => new Response(new ReadableStream({
    start(c) { c.enqueue(new Uint8Array(1)); init.signal!.addEventListener('abort', () => c.error(new Error('aborted'))) },
  })))
  const waiting = expect(vaultApi.fileContent('c1', 100)).rejects.toThrow('taking too long')
  await vi.advanceTimersByTimeAsync(30_000)
  await waiting
})

it.each([[502, '', 'isn’t responding'], [429, '', 'Too many tries'], [404, '', 'may have been deleted'], [400, 'Enter a name.', 'Enter a name.']])('explains a %i answer', async (status, text, shown) => {
  logIn(); fakeServer({}, { 'GET /expenses': () => { throw new Refuse(status, text) } })
  await expect(expensesApi.expenses()).rejects.toThrow(shown)
})

it('says so when this device is offline', async () => {
  fakeServer({}, { 'GET /expenses': () => { throw new TypeError('failed') } })
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  await expect(expensesApi.expenses()).rejects.toThrow('You’re offline')
})

describe('api', () => {
  it('sends the login token, but not when logging in', async () => {
    logIn()
    const server = fakeServer()
    await expensesApi.expenses()
    await authApi.login('a@x.com', 'pw')
    expect(server.calls.map((c) => c.token)).toEqual(['Bearer tok', null])
  })
  it('logs out when the login has expired', async () => {
    logIn()
    fakeServer({}, { 'GET /expenses': () => { throw new Refuse(401) } })
    const out = vi.fn()
    window.addEventListener(LOGGED_OUT, out, { once: true })
    await expect(expensesApi.expenses()).rejects.toThrow('Your login has expired')
    expect(out).toHaveBeenCalled()
    expect(authApi.currentUser()).toBeNull()
  })
  it('explains each kind of failure', async () => {
    fakeServer({}, { 'GET /budget': () => { throw new Refuse(400, 'Reason from the server') }, 'GET /files': () => { throw new Refuse(500) }, 'GET /expenses': () => { throw new TypeError('offline') } })
    await expect(expensesApi.budget()).rejects.toThrow('Reason from the server')
    await expect(vaultApi.cloudFiles()).rejects.toThrow('isn’t responding')
    await expect(expensesApi.expenses()).rejects.toThrow('Can’t reach the server')
  })
  it('ignores a damaged saved login', () => {
    localStorage.setItem('sidekick-session', '{oops')
    expect(authApi.currentUser()).toBeNull()
  })
  it('keeps the file name and type when uploading', async () => {
    const server = fakeServer({ files: [file()] })
    await vaultApi.upload(new File(['x'], 'cv.pdf'), 'Resume')
    expect(server.state.files[0]).toMatchObject({ name: 'cv.pdf', kind: 'Resume' })
  })
})
