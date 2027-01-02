import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { disk, keep } from '@/test/fakeDevice'
import { expense, fakeServer, logIn, open, Refuse } from '@/test/fakeServer'

it('sends visitors to log in, and logs them in', async () => {
  const server = fakeServer({ expenses: [expense()] })
  open('/expenses')
  await userEvent.type(screen.getByLabelText('Email or username'), ' Asha@Example.com')
  await userEvent.type(screen.getByLabelText('Password'), 'demo-pass-1')
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
  expect(await screen.findByRole('heading', { name: 'Hi, Asha' })).toBeVisible()
  expect(server.sent('POST /auth/login')).toEqual([{ login: 'asha@example.com', password: 'demo-pass-1' }])
})

it('logs in with a username', async () => {
  const server = fakeServer()
  open('/login')
  await userEvent.type(screen.getByLabelText('Email or username'), '@Asha_Rao ')
  await userEvent.type(screen.getByLabelText('Password'), 'demo-pass-1')
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
  expect(await screen.findByRole('heading', { name: 'Hi, Asha' })).toBeVisible()
  expect(server.sent('POST /auth/login')).toEqual([{ login: '@asha_rao', password: 'demo-pass-1' }])
})

it('shows why a login failed and lets the user try again', async () => {
  fakeServer({}, { 'POST /auth/login': () => { throw new Refuse(401, 'Wrong email, username or password.') } })
  open('/login')
  await userEvent.type(screen.getByLabelText('Email or username'), 'a@x.com')
  await userEvent.type(screen.getByLabelText('Password'), 'nope')
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email, username or password.')
  expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled()
})

it('creates an account, and asks for a real name', async () => {
  const server = fakeServer()
  open('/login')
  await userEvent.click(screen.getByRole('link', { name: 'Create an account' }))
  await userEvent.type(screen.getByLabelText('Name'), '   ')
  await userEvent.type(screen.getByLabelText('Email'), 'ravi@x.com')
  await userEvent.type(screen.getByLabelText('Password'), 'demo-pass-1')
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Enter your name.')
  expect(server.calls).toEqual([])
  await userEvent.type(screen.getByLabelText('Name'), 'Ravi')
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect(await screen.findByRole('heading', { name: 'Hi, Ravi' })).toBeVisible()
})

it('logs out', async () => {
  logIn()
  const server = fakeServer()
  open('/')
  await userEvent.click(await screen.findByRole('button', { name: 'Log out' }))
  expect(screen.getByRole('heading', { name: 'Log in' })).toBeVisible()
  expect(localStorage).toHaveLength(0)
  await waitFor(() => expect(server.calls.at(-1)).toMatchObject({ route: 'POST /logout', token: 'Bearer tok' }))
})

it('logs out here even when the server cannot be reached', async () => {
  logIn(); fakeServer({}, { 'POST /logout': () => { throw new TypeError('offline') } })
  open('/')
  await userEvent.click(await screen.findByRole('button', { name: 'Log out' }))
  expect(screen.getByRole('heading', { name: 'Log in' })).toBeVisible()
  expect(localStorage).toHaveLength(0)
})

it('changes the password, and says why when it cannot', async () => {
  logIn()
  const server = fakeServer({}, { 'PUT /me/password': () => { throw new Refuse(400, 'Your current password is wrong.') } })
  open('/profile')
  await userEvent.click(await screen.findByRole('button', { name: 'Change password' }))
  const box = within(screen.getByRole('dialog'))
  await userEvent.type(box.getByLabelText('Current password'), 'demo-pass-1')
  await userEvent.type(box.getByLabelText('New password'), 'purple tiger lamp')
  await userEvent.click(box.getByRole('button', { name: 'Save new password' }))
  expect(await box.findByRole('alert')).toHaveTextContent('current password is wrong')
  server.routes['PUT /me/password'] = () => null
  await userEvent.click(box.getByRole('button', { name: 'Save new password' }))
  expect(await screen.findByText('Password changed')).toBeVisible()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(server.sent('PUT /me/password').at(-1)).toEqual({ current: 'demo-pass-1', next: 'purple tiger lamp' })
  expect(localStorage).toHaveLength(1)
})

it('deletes the account only with the right password, with its files on this device', async () => {
  logIn(); keep({ id: 'mine' }); keep({ id: 'theirs', owner: 'bala@example.com' })
  const server = fakeServer({}, { 'POST /me/delete': () => { throw new Refuse(400, 'Your password is wrong.') } })
  open('/profile')
  await userEvent.click(await screen.findByRole('button', { name: 'Delete account' }))
  const box = within(screen.getByRole('dialog'))
  expect(box.getByText(/can’t be undone/)).toBeVisible()
  await userEvent.type(box.getByLabelText('Your password'), 'demo-pass-1')
  await userEvent.click(box.getByRole('button', { name: 'Delete my account' }))
  expect(await box.findByRole('alert')).toHaveTextContent('password is wrong')
  expect([...disk.keys()]).toEqual(['mine', 'theirs'])
  server.routes['POST /me/delete'] = () => null
  await userEvent.click(box.getByRole('button', { name: 'Delete my account' }))
  expect(await screen.findByRole('button', { name: 'Log in' })).toBeVisible()
  expect(screen.getByText('Account deleted')).toBeVisible()
  expect(server.sent('POST /me/delete').at(-1)).toEqual({ password: 'demo-pass-1' })
  expect([...disk.keys()]).toEqual(['theirs'])
  expect(localStorage).toHaveLength(0)
})

it('returns to the login page when the login expires', async () => {
  logIn(); fakeServer({}, { 'GET /expenses': () => { throw new Refuse(401) } })
  open('/')
  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeVisible()
})

it('sums up spending on the home page', async () => {
  logIn()
  fakeServer({ budget: 1000, expenses: [expense({ title: 'Lunch', amount: 850 }), expense({ title: 'Bus', amount: 50, category: 'Travel' }), expense({ title: 'Old', amount: 999, date: '2020-01-01' })] })
  keep()
  open('/')
  expect(await screen.findByText('Careful: 90% used. ₹100 left this month.')).toBeVisible()
  expect(screen.getByText('Most spent on food')).toBeVisible()
  expect(screen.getByText('1 in your vault')).toBeVisible()
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '90')
})

it('welcomes a new user with an empty home page', async () => {
  logIn(); fakeServer()
  open('/')
  expect(await screen.findByText('Set a monthly budget to get alerts.')).toBeVisible()
  expect(screen.getByText(/No expenses yet/)).toBeVisible()
})

it('shows an error when home cannot load', async () => {
  logIn(); fakeServer({}, { 'GET /budget': () => { throw new Refuse(503) } })
  open('/')
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('isn’t responding'))
})

it('opens Home from the logo when logged in', async () => {
  logIn(); fakeServer()
  open('/expenses')
  await userEvent.click(await screen.findByRole('link', { name: 'Sidekick AI' }))
  expect(await screen.findByRole('heading', { name: 'Hi, Asha' })).toBeVisible()
})

it.each(['/signup', '/forgot-password', '/s/abc'])('opens the login page from the logo on %s when logged out', async (path) => {
  fakeServer()
  open(path)
  await userEvent.click(screen.getByRole('link', { name: 'Sidekick AI' }))
  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeVisible()
})

it('locks the login form while it is being checked', async () => {
  let reply: (r: unknown) => void = () => {}
  fakeServer({}, { 'POST /auth/login': () => new Promise((done) => { reply = done }) })
  localStorage.clear()
  open('/login')
  await userEvent.type(screen.getByLabelText('Email or username'), 'asha')
  await userEvent.type(screen.getByLabelText('Password'), 'demo-pass-1')
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
  expect(screen.getByLabelText('Email or username')).toBeDisabled()
  expect(screen.getByLabelText('Password')).toBeDisabled()
  expect(screen.getByRole('button', { name: 'One moment…' })).toBeDisabled()
  reply({ token: 'tok', user: { name: 'Asha', email: 'asha@example.com' } })
  expect(await screen.findByRole('heading', { name: 'Hi, Asha' })).toBeVisible()
})
