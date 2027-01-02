import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { timeLeft } from '@/shared/lib/format'
import type { RoomFile, RoomView } from './types'
import { fakeServer, logIn, open, Refuse } from '@/test/fakeServer'

const GB = 1024 ** 3
const film = (f: Partial<RoomFile> = {}): RoomFile => ({ id: 'f1', name: 'film.mkv', size: 10 * GB, mine: false, status: 'offered', moved: 0, perSecond: 0, ...f })

/** Answers like the real one: at once when something is new, and otherwise only when it changes. */
function fakeRoom() {
  let news: RoomView[] = [], wake = () => {}
  let version = 0
  return {
    show(state: RoomView['state'], files: RoomFile[] = [], more: Partial<RoomView> = {}) {
      news = [{ code: '042137', state, other: state === 'waiting' ? null : 'Ravi', away: false, version: ++version, files, ...more }]
      wake()
    },
    async next() {
      while (!news.length) await new Promise<void>((r) => { wake = r })
      return news.shift()
    },
  }
}
const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))

it('shows the address and code, then asks before letting the other laptop in', async () => {
  logIn()
  const room = fakeRoom(); room.show('waiting')
  const server = fakeServer({}, {
    'POST /rooms': () => ({ code: '042137', key: 'host-key', addresses: ['192.168.1.5', '172.20.0.1'] }), 'GET /rooms/:id': room.next,
    'POST /rooms/:id/allow': () => null, 'DELETE /rooms/:id': () => null,
  })
  open('/vault')
  await userEvent.click(await screen.findByRole('link', { name: /Laptop to laptop/ }))
  await click('Connect a laptop')
  expect(await screen.findByText('042137')).toBeVisible()
  expect(screen.getByText(/^192\.168\.1\.5.*\/join$/)).toBeVisible()
  room.show('asking')
  expect(await screen.findByText('Ravi wants to connect')).toBeVisible()
  await click('Allow')
  room.show('open')
  expect(await screen.findByText('Connected to Ravi')).toBeVisible()
  expect(server.calls.find((c) => c.route === 'POST /rooms')?.token).toBe('Bearer tok')
  await click('Disconnect')
  await userEvent.click(screen.getAllByRole('button', { name: 'Disconnect' }).at(-1)!)
  expect(await screen.findByRole('button', { name: 'Connect a laptop' })).toBeVisible()
  await waitFor(() => expect(server.sent('DELETE /rooms/:id')).toHaveLength(1))
})

it('sends a chosen file only after the other side accepts it, and shows live progress', async () => {
  logIn()
  const room = fakeRoom(); room.show('open')
  const server = fakeServer({}, {
    'POST /rooms': () => ({ code: '042137', key: 'k', addresses: ['192.168.1.5'] }), 'GET /rooms/:id': room.next,
    'POST /rooms/:id/files': () => ['f1'], 'POST /rooms/042137/files/f1/content': () => null, 'DELETE /rooms/:id': () => null,
  })
  open('/vault/nearby')
  await click('Connect a laptop')
  await screen.findByText('Connected to Ravi')
  const file = new File(['hello'], 'film.mkv')
  await userEvent.upload(document.querySelector<HTMLInputElement>('input[type=file]')!, file)
  await waitFor(() => expect(server.sent('POST /rooms/:id/files')).toEqual([{ files: [{ name: 'film.mkv', size: 5 }] }]))
  room.show('open', [film({ mine: true })])
  expect(await screen.findByText(/Waiting for Ravi to save it/)).toBeVisible()
  expect(server.sent('POST /rooms/042137/files/f1/content')).toEqual([])
  room.show('open', [film({ mine: true, status: 'starting' })])
  await waitFor(() => expect(server.sent('POST /rooms/042137/files/f1/content')).toEqual([file]))
  room.show('open', [film({ mine: true, status: 'moving', moved: 2.5 * GB, perSecond: 25 * 1024 ** 2 })])
  expect(await screen.findByText('25%')).toBeVisible()
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25')
  expect(screen.getByText('7.50 GB left, about 6 min, 25.0 MB a second')).toBeVisible()
  room.show('open', [film({ mine: true, status: 'done', moved: 10 * GB })])
  expect(await screen.findByText(/Sent to Ravi/)).toBeVisible()
})

it('lets a laptop without an account join, and saves files one after another', async () => {
  const saved: string[] = []
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { saved.push(this.getAttribute('href')!) })
  const room = fakeRoom(); room.show('asking')
  const server = fakeServer({}, {
    'POST /rooms/:id/join': () => ({ key: 'guest-key' }), 'GET /rooms/:id': room.next, 'DELETE /rooms/:id': () => null,
    'POST /rooms/042137/files/f1/accept': () => ({ ticket: 't1', version: 3 }), 'POST /rooms/042137/files/f2/accept': () => ({ ticket: 't2', version: 5 }),
  })
  open('/join/042137')
  await userEvent.type(screen.getByLabelText('Your name'), 'Asha')
  await click('Connect')
  expect(await screen.findByText('Waiting for Ravi')).toBeVisible()
  expect(server.sent('POST /rooms/:id/join')).toEqual([{ name: 'Asha' }])
  const second = film({ id: 'f2', name: 'notes.pdf', size: 1024 })
  room.show('open', [film(), second])
  await userEvent.click(await screen.findByRole('button', { name: 'Save all 2 files (10.00 GB)' }))
  await waitFor(() => expect(saved).toEqual(['/api/rooms/042137/files/f1/download?ticket=t1']))
  expect(screen.getByText(/Waiting for its turn/)).toBeVisible()
  room.show('open', [film({ status: 'moving', moved: GB }), second])
  expect(await screen.findByText('10%')).toBeVisible()
  expect(saved).toHaveLength(1)
  room.show('open', [film({ status: 'done', moved: 10 * GB }), second])
  await waitFor(() => expect(saved[1]).toBe('/api/rooms/042137/files/f2/download?ticket=t2'))
  expect(screen.getByText(/Look in your Downloads/)).toBeVisible()
})

it('explains a wrong code, a stopped file and an ended connection', async () => {
  const room = fakeRoom(); room.show('open', [film({ status: 'stopped' })], { away: true })
  const server = fakeServer({}, { 'POST /rooms/:id/join': () => { throw new Refuse(404, 'No laptop is waiting with this code.') }, 'GET /rooms/:id': room.next, 'DELETE /rooms/:id': () => null })
  open('/join')
  await userEvent.type(screen.getByLabelText('Your name'), 'Asha')
  await userEvent.type(screen.getByLabelText('6-digit code'), '000 000')
  await click('Connect')
  expect(await screen.findByRole('alert')).toHaveTextContent('No laptop is waiting')
  server.routes['POST /rooms/:id/join'] = () => ({ key: 'guest-key' })
  await click('Connect')
  expect(await screen.findByText(/Stopped before the end/)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Save film.mkv' })).toBeVisible()
  expect(screen.getByText(/isn’t answering/)).toBeVisible()
  server.routes['GET /rooms/:id'] = () => { throw new Refuse(404, 'This connection has ended.') }
  room.show('open')
  expect(await screen.findByRole('alert')).toHaveTextContent('This connection has ended.')
  expect(screen.queryByText(/Connected to/)).toBeNull()
})

it('says how long is left in plain words', () => {
  expect(timeLeft(GB, 0)).toBe('working out the time')
  expect(timeLeft(1024, 1024)).toBe('less than a minute')
  expect(timeLeft(90 * 60, 1)).toBe('about 1 hr 30 min')
})
