import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fakeServer, logIn, open } from '@/test/fakeServer'

beforeEach(logIn)
afterEach(() => { vi.useRealTimers() })
const at = '2026-12-26T10:00:00Z'
const bala = { id: 'r1', username: 'bala', name: 'Bala', sentAt: at }
const link = (name: string) => screen.findAllByRole('link', { name })

it('shows no count when nothing waits', async () => {
  const server = fakeServer()
  open('/')
  await waitFor(() => expect(server.sent('GET /waiting').length).toBeGreaterThan(0))
  expect(await link('Trips')).not.toHaveLength(0)
  expect(screen.queryByText(/waiting/)).toBeNull()
})

it('counts requests and invitations, and clears the count after an answer', async () => {
  let incoming = [bala]
  fakeServer({}, {
    'GET /waiting': () => ({ friends: incoming.length, trips: 12 }),
    'GET /friends': () => ({ friends: [], incoming, outgoing: [] }),
    'POST /friends/requests/r1/accept': () => { incoming = [] },
  })
  open('/friends')
  expect(await link('Friends, 1 waiting')).not.toHaveLength(0)
  expect(await link('Trips, 12 waiting')).not.toHaveLength(0)
  expect(screen.getAllByText('9+')).not.toHaveLength(0)
  await userEvent.click(await screen.findByRole('button', { name: 'Accept Bala' }))
  await waitFor(() => expect(screen.queryByRole('link', { name: /Friends, / })).toBeNull())
})

it('notices a new invitation while the page is open, and stops asking after that', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  let invitations: { id: string; name: string; from: string }[] = []
  const server = fakeServer({}, {
    'GET /waiting': () => ({ friends: 0, trips: invitations.length }),
    'GET /trips': () => ({ trips: [], invitations }),
  })
  open('/trips')
  await screen.findByText(/No trips yet/)
  invitations = [{ id: 't9', name: 'Ooty', from: 'Bala' }]
  await act(() => vi.advanceTimersByTimeAsync(30_000))
  expect(await screen.findByText('Bala invited you')).toBeVisible()
  expect(await link('Trips, 1 waiting')).not.toHaveLength(0)
  const asked = server.calls.length
  await act(() => vi.advanceTimersByTimeAsync(5_000))
  expect(server.calls.length).toBe(asked)
})
