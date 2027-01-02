import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'
import type { FriendLists } from './types'
import { fakeServer, logIn, open, profile, Refuse } from '@/test/fakeServer'

const at = '2026-12-26T10:00:00Z'
let lists: FriendLists
beforeEach(() => {
  logIn()
  lists = { friends: [{ username: 'ravi_k', name: 'Ravi Kumar', bio: 'CSE', since: at }], incoming: [{ id: 'r1', username: 'meena1', name: 'Meena', sentAt: at }], outgoing: [{ id: 'r2', sentTo: 'old@example.com', sentAt: at }] }
})

it('adds a friend by username or email', async () => {
  const server = fakeServer({}, { 'GET /friends': () => lists, 'POST /friends/requests': () => { lists.outgoing = [{ id: 'r3', sentTo: '@bala', sentAt: at }]; return { friends: false } } })
  open('/friends')
  await userEvent.type(await screen.findByLabelText(/Username or email/), ' @bala {Enter}')
  expect(await screen.findByText('Request sent')).toBeVisible()
  expect(await screen.findByText('@bala')).toBeVisible()
  expect(screen.getByLabelText(/Username or email/)).toHaveValue('')
  expect(server.sent('POST /friends/requests')).toEqual([{ to: '@bala' }])
  server.routes['POST /friends/requests'] = () => ({ friends: true })
  await userEvent.type(screen.getByLabelText(/Username or email/), 'meena1{Enter}')
  expect(await screen.findByText('You are now friends')).toBeVisible()
})

it('says why a friend cannot be added, and keeps what was typed', async () => {
  fakeServer({}, { 'POST /friends/requests': () => { throw new Refuse(404, 'Nobody has the username @bla. Check the spelling.') } })
  open('/friends')
  expect(await screen.findByText(/No friends yet/)).toBeVisible()
  await userEvent.type(screen.getByLabelText(/Username or email/), 'bla{Enter}')
  expect(await screen.findByRole('alert')).toHaveTextContent('Nobody has the username @bla')
  expect(screen.getByLabelText(/Username or email/)).toHaveValue('bla')
})

it('accepts, declines and cancels requests', async () => {
  const server = fakeServer({}, {
    'GET /friends': () => lists,
    'POST /friends/requests/r1/accept': () => { lists = { ...lists, incoming: [], friends: [...lists.friends, { username: 'meena1', name: 'Meena', bio: '', since: at }] } },
    'DELETE /friends/requests/r1': () => { lists = { ...lists, incoming: [] } },
    'DELETE /friends/requests/r2': () => { throw new Refuse(404, 'This request is no longer there.') },
  })
  open('/friends')
  await userEvent.click(await screen.findByRole('button', { name: 'Accept Meena' }))
  expect(await screen.findByRole('heading', { name: 'Your friends (2)' })).toBeVisible()
  expect(screen.queryByText('Requests for you')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Cancel request to old@example.com' }))
  expect(await screen.findByText('This request is no longer there.')).toBeVisible()
  expect(server.calls.some((c) => c.route === 'DELETE /friends/requests/r1')).toBe(false)
})

it('declines a request', async () => {
  fakeServer({}, { 'GET /friends': () => lists, 'DELETE /friends/requests/r1': () => { lists = { ...lists, incoming: [] } } })
  open('/friends')
  await userEvent.click(await screen.findByRole('button', { name: 'Decline Meena' }))
  expect(await screen.findByText('Request declined')).toBeVisible()
  await waitFor(() => expect(screen.queryByText('Requests for you')).toBeNull())
})

it('asks before removing a friend', async () => {
  const server = fakeServer({}, { 'GET /friends': () => lists, 'DELETE /friends/ravi_k': () => { lists = { ...lists, friends: [] } } })
  open('/friends')
  await userEvent.click(await screen.findByRole('button', { name: 'Remove Ravi Kumar' }))
  const box = within(screen.getByRole('alertdialog'))
  expect(server.sent('DELETE /friends/ravi_k')).toHaveLength(0)
  await userEvent.click(box.getByRole('button', { name: 'Remove' }))
  expect(await screen.findByText(/No friends yet/)).toBeVisible()
})

it('saves the profile, and greets with the new name', async () => {
  let saved = profile()
  const server = fakeServer({}, { 'GET /profile': () => saved, 'PUT /profile': () => { throw new Refuse(409, '@ravi_k is taken. Try another username.') } })
  open('/')
  await userEvent.click(await screen.findByRole('link', { name: 'Your profile' }))
  const username = await screen.findByLabelText('Username')
  await userEvent.clear(username)
  await userEvent.type(username, 'ravi_k')
  await userEvent.click(screen.getByRole('button', { name: 'Save profile' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('taken')
  expect(username).toHaveValue('ravi_k')
  server.routes['PUT /profile'] = () => (saved = profile({ name: 'Asha Rao', username: 'asha_rao' }))
  await userEvent.clear(username)
  await userEvent.type(username, '@Asha_Rao')
  await userEvent.click(screen.getByRole('button', { name: 'Save profile' }))
  expect(await screen.findByText('Profile saved')).toBeVisible()
  expect(await screen.findByDisplayValue('asha_rao')).toBeVisible()
  expect(server.sent('PUT /profile').at(-1)).toEqual({ name: 'Asha', username: '@Asha_Rao', bio: '' })
  await userEvent.click(screen.getByRole('link', { name: 'Home' }))
  expect(await screen.findByRole('heading', { name: 'Hi, Asha Rao' })).toBeVisible()
  expect(JSON.parse(localStorage.getItem('sidekick-session')!)).toEqual({ token: 'tok', user: { name: 'Asha Rao', email: 'asha@example.com' } })
})
