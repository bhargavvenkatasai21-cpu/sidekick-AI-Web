import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'
import type { Trip, TripMember } from './types'
import { keep } from '@/test/fakeDevice'
import { fakeServer, logIn, open, Refuse } from '@/test/fakeServer'

beforeEach(logIn)
const at = '2026-12-26T10:00:00Z'
const member = (username: string, name: string, paid: number, share: number, joined = true): TripMember => ({ username, name, joined, paid, share, balance: paid - share })
const parts = ['asha1234', 'bala', 'chitra'].map((username) => ({ username, amount: 200 }))
/** Three friends: one paid 300, one 600, so each share is 300. */
const goa = (t: Partial<Trip> = {}): Trip => ({
  id: 't1', name: 'Goa', createdAt: at, endedAt: null, me: 'asha1234', owner: 'asha1234', total: 900,
  members: [member('asha1234', 'Asha', 600, 300), member('bala', 'Bala', 300, 300), member('chitra', 'Chitra', 0, 300)],
  bills: [
    { id: 'b1', title: 'Hotel', amount: 600, date: '2026-12-20', time: '13:05', paidBy: 'asha1234', parts },
    { id: 'b2', title: 'Petrol', amount: 300, date: '2026-12-19', time: null, paidBy: 'bala', parts: parts.map((p) => ({ ...p, amount: 100 })) },
  ],
  toPay: [{ from: 'chitra', to: 'asha1234', amount: 300 }], payments: [], ...t,
})
const friends = { friends: [{ username: 'bala', name: 'Bala', bio: '', since: at }, { username: 'dev', name: 'Dev', bio: '', since: at }], incoming: [], outgoing: [] }

it('starts a trip with friends', async () => {
  const server = fakeServer({}, { 'GET /friends': () => friends, 'POST /trips': () => ({ id: 't1' }), 'GET /trips/t1': () => goa() })
  open('/trips')
  await userEvent.click(await screen.findByRole('button', { name: 'New trip' }))
  await userEvent.type(screen.getByLabelText('Trip name'), 'Goa')
  await userEvent.click(screen.getByRole('checkbox', { name: /Dev/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Start trip' }))
  expect(await screen.findByRole('heading', { name: 'Goa' })).toBeVisible()
  expect(server.sent('POST /trips')).toEqual([{ name: 'Goa', friends: ['dev'] }])
})

it('lists trips with my balance, and answers invitations', async () => {
  const trip = { name: 'Goa', createdAt: at, endedAt: null, people: 3, total: 900 }
  let invitations = [{ id: 't9', name: 'Ooty', from: 'Bala' }]
  const server = fakeServer({}, {
    'GET /trips': () => ({ trips: [{ ...trip, id: 't1', balance: -300 }, { ...trip, id: 't2', balance: 0, endedAt: at }], invitations }),
    'POST /trips/t9/join': () => { invitations = [] },
  })
  open('/trips')
  expect(await screen.findByText('You owe ₹300')).toBeVisible()
  expect(screen.getByText('You’re settled')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Join Ooty' }))
  expect(await screen.findByText('You joined Ooty')).toBeVisible()
  await waitFor(() => expect(screen.queryByText('Bala invited you')).toBeNull())
  expect(server.sent('POST /trips/t9/join')).toHaveLength(1)
})

it('shows the total, each share, and who pays whom', async () => {
  fakeServer({}, { 'GET /trips/t1': () => goa() })
  open('/trips/t1')
  expect(await screen.findByText('₹900')).toBeVisible()
  expect(screen.getByText('You paid ₹600. Your share is ₹300.')).toBeVisible()
  expect(screen.getByText('You get back ₹300')).toBeVisible()
  expect(screen.getByText('₹200 each for all 3')).toBeVisible()
  expect(screen.getByText('₹100 each for all 3')).toBeVisible()
  expect(screen.getByText('Pays ₹300')).toBeVisible()
  // Only my own bills can be changed, and money is marked only after the trip.
  expect(screen.getByRole('button', { name: 'Change Hotel' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Change Petrol' })).toBeNull()
  expect(screen.queryByRole('button', { name: /I got/ })).toBeNull()
})

it('adds a bill for some of the people, and shows the split while typing', async () => {
  const server = fakeServer({}, { 'GET /trips/t1': () => goa({ members: [...goa().members, member('dev', 'Dev', 0, 0, false)] }), 'POST /trips/t1/bills': () => { throw new Refuse(409, 'This trip has ended.') } })
  open('/trips/t1')
  await userEvent.click(await screen.findByRole('button', { name: 'Add bill' }))
  const box = within(screen.getByRole('dialog'))
  await userEvent.type(box.getByLabelText('Amount (₹)'), '100')
  expect(box.getByRole('status')).toHaveTextContent('₹33.33 each for 3 people')
  await userEvent.click(box.getByRole('checkbox', { name: 'Chitra' }))
  expect(box.getByRole('status')).toHaveTextContent('₹50 each for 2 people')
  expect(box.queryByRole('checkbox', { name: 'Dev' })).toBeNull()
  expect(box.getByText(/Dev: not joined yet/)).toBeVisible()
  await userEvent.type(box.getByLabelText('What was it for?'), 'Tea')
  await userEvent.click(box.getByRole('button', { name: 'Save bill' }))
  expect(await box.findByRole('alert')).toHaveTextContent('has ended')
  server.routes['POST /trips/t1/bills'] = () => ({ id: 'b3' })
  await userEvent.click(box.getByRole('button', { name: 'Save bill' }))
  expect(await screen.findByText('Bill added')).toBeVisible()
  expect(server.sent('POST /trips/:id/bills').concat(server.sent('POST /trips/t1/bills')).at(-1)).toMatchObject({ title: 'Tea', amount: 100, sharedBy: ['asha1234', 'bala'] })
})

it('changes my bill', async () => {
  const server = fakeServer({}, { 'GET /trips/t1': () => goa(), 'PUT /trips/t1/bills/b1': () => null })
  open('/trips/t1')
  await userEvent.click(await screen.findByRole('button', { name: 'Change Hotel' }))
  await userEvent.clear(screen.getByLabelText('Amount (₹)'))
  await userEvent.type(screen.getByLabelText('Amount (₹)'), '450')
  await userEvent.click(screen.getByRole('button', { name: 'Save bill' }))
  expect(await screen.findByText('Bill changed')).toBeVisible()
  expect(server.sent('PUT /trips/t1/bills/b1')).toEqual([{ title: 'Hotel', amount: 450, date: '2026-12-20', time: '13:05', sharedBy: ['asha1234', 'bala', 'chitra'] }])
})

it('ends the trip, shows the slip, and marks the money as received', async () => {
  let trip = goa()
  const server = fakeServer({}, {
    'GET /trips/t1': () => trip,
    'POST /trips/t1/end': () => { trip = goa({ endedAt: at }) },
    'POST /trips/t1/payments': () => { trip = goa({ endedAt: at, toPay: [], payments: [{ id: 'p1', from: 'chitra', to: 'asha1234', amount: 300, at }] }); return { id: 'p1' } },
    'DELETE /trips/t1/payments/p1': () => { trip = goa({ endedAt: at }) },
  })
  open('/trips/t1')
  await userEvent.click(await screen.findByRole('button', { name: 'End trip' }))
  await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'End trip' }))
  const slip = within(await screen.findByRole('region', { name: 'Trip summary' }))
  expect(slip.getByText('₹900')).toBeVisible()
  expect(slip.getAllByText('Share ₹300')).toHaveLength(3)
  expect(screen.queryByRole('button', { name: 'Add bill' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'I got ₹300 from Chitra' }))
  expect(await screen.findByText('Chitra paid you ₹300')).toBeVisible()
  expect(screen.getByText('Everyone is settled.')).toBeVisible()
  expect(server.sent('POST /trips/t1/payments')).toEqual([{ from: 'chitra', amount: 300 }])
  await userEvent.click(screen.getByRole('button', { name: 'Undo ₹300 from Chitra' }))
  expect(await screen.findByRole('button', { name: 'I got ₹300 from Chitra' })).toBeVisible()
})

it('invites a friend who is not on the trip yet', async () => {
  const server = fakeServer({}, { 'GET /trips/t1': () => goa(), 'GET /friends': () => friends, 'POST /trips/t1/members': () => null })
  open('/trips/t1')
  await userEvent.click(await screen.findByRole('button', { name: 'Invite' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Invite Dev' }))
  expect(await screen.findByText('Invited')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Invite Bala' })).toBeNull()
  expect(server.sent('POST /trips/t1/members')).toEqual([{ username: 'dev' }])
})

it('shares a vault file with a friend, and opens files from friends', async () => {
  let shared = false
  const server = fakeServer({}, {
    'GET /friends': () => ({ friends: [{ username: 'bala', name: 'Bala', bio: '', since: at }], incoming: [], outgoing: [] }),
    'GET /files/up/friends': () => [{ username: 'bala', name: 'Bala', shared }],
    'PUT /files/up/friends/bala': () => { shared = true },
    'GET /friend-files': () => [{ id: 'f7', name: 'maths.pdf', type: 'application/pdf', size: 2048, kind: 'Notes', from: 'Bala', username: 'bala', sharedAt: at, expiresAt: at }],
    'GET /friend-files/f7/content': () => 'content', 'DELETE /friend-files/:id': () => null,
  })
  keep()
  open('/vault')
  await userEvent.click(await screen.findByRole('button', { name: 'Share notes.txt' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Share with Bala' }))
  expect(await screen.findByRole('button', { name: 'Stop sharing with Bala' })).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Close' }))
  await userEvent.click(screen.getByRole('link', { name: 'From friends' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Download maths.pdf from Bala' }))
  await waitFor(() => expect(server.sent('GET /friend-files/f7/content')).toHaveLength(1))
  await userEvent.click(screen.getByRole('button', { name: 'Remove maths.pdf from Bala' }))
  expect(await screen.findByText('Removed from your list')).toBeVisible()
})

it('closes and opens the side menu, and remembers it', async () => {
  fakeServer()
  const page = open('/')
  await userEvent.click(await screen.findByRole('button', { name: 'Close menu' }))
  expect(screen.getByRole('button', { name: 'Open menu' })).toHaveAttribute('aria-expanded', 'false')
  expect(screen.getByRole('link', { name: 'Trips' })).toBeVisible()
  page.unmount()
  open('/')
  await userEvent.click(await screen.findByRole('button', { name: 'Open menu' }))
  expect(screen.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true')
})

it('opens the phone menu, and closes it after choosing a page', async () => {
  fakeServer()
  open('/')
  await userEvent.click(await screen.findByRole('button', { name: /^More/ }))
  await userEvent.click(within(screen.getByRole('dialog', { name: 'More' })).getByRole('link', { name: 'Interview' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(await screen.findByRole('heading', { level: 1, name: /interview/i })).toBeVisible()
})

it('keeps four sections and More in the phone bar, and each page under its own section', async () => {
  fakeServer({}, { 'GET /waiting': () => ({ friends: 2, trips: 0 }) })
  open('/vault/nearby')
  expect(await screen.findByRole('heading', { level: 1, name: 'Vault' })).toBeVisible()
  expect(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Vault' })).toHaveAttribute('aria-current', 'page')
  await userEvent.click(await screen.findByRole('button', { name: 'More, 2 waiting' }))
  expect(within(screen.getByRole('dialog', { name: 'More' })).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/interview', '/friends', '/profile'])
})

it('opens the form from Home, and only once', async () => {
  fakeServer()
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: 'Add expense' }))
  expect(await screen.findByRole('dialog', { name: 'Add expense' })).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('dialog', { name: 'Add expense' })).toBeNull()
  expect(screen.getByRole('heading', { level: 1, name: 'Expenses' })).toBeVisible()
})

it('keeps a deleted friend in the sums, but not for new bills', async () => {
  const [asha, bala, chitra] = goa().members
  fakeServer({}, { 'GET /trips/t1': () => goa({ members: [asha, bala, { ...chitra, name: 'Deleted account', gone: true }] }) })
  open('/trips/t1')
  expect(await screen.findByText('No longer on Sidekick')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Remove Deleted account' })).toBeNull()
  await userEvent.click(screen.getAllByRole('button', { name: 'Add bill' })[0])
  const box = within(screen.getByRole('dialog'))
  expect(box.getAllByRole('checkbox')).toHaveLength(2)
})
