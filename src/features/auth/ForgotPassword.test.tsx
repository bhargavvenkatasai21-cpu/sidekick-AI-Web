import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { fakeServer, open, Refuse } from '@/test/fakeServer'

const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))

it('emails a code, checks it, sets a new password and returns to log in', async () => {
  const server = fakeServer()
  open('/login')
  await userEvent.click(screen.getByRole('link', { name: 'Forgot password?' }))
  await userEvent.type(screen.getByLabelText('Email'), ' Asha@Example.com')
  await click('Send code')
  await userEvent.type(await screen.findByLabelText('6-digit code'), '042 137')
  expect(screen.getByText(/If asha@example.com has an account/)).toBeVisible()
  await click('Verify code')
  await userEvent.type(await screen.findByLabelText('New password'), 'purple tiger lamp')
  await click('Save new password')
  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeVisible()
  expect(screen.getByText(/Password changed/)).toBeVisible()
  expect(server.calls.map((c) => [c.route, c.body])).toEqual([
    ['POST /auth/forgot-password', { email: 'asha@example.com' }],
    ['POST /auth/verify-code', { email: 'asha@example.com', code: '042137' }],
    ['POST /auth/reset-password', { email: 'asha@example.com', code: '042137', password: 'purple tiger lamp' }],
  ])
})

it('explains a wrong code, and sends a new one', async () => {
  const server = fakeServer({}, { 'POST /auth/verify-code': () => { throw new Refuse(400, 'This code is wrong or has expired.') } })
  open('/forgot-password')
  await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com')
  await click('Send code')
  await userEvent.type(await screen.findByLabelText('6-digit code'), '111111')
  await click('Verify code')
  expect(await screen.findByRole('alert')).toHaveTextContent('wrong or has expired')
  await click('Send a new code')
  expect(await screen.findByText('New code sent')).toBeVisible()
  expect(screen.getByLabelText('6-digit code')).toHaveValue('')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(server.sent('POST /auth/forgot-password')).toHaveLength(2)
})

it('stays on the first step when codes cannot be sent', async () => {
  fakeServer({}, { 'POST /auth/forgot-password': () => { throw new Refuse(429, 'Too many codes. Try again in 15 minutes.') } })
  open('/forgot-password')
  await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com')
  await click('Send code')
  expect(await screen.findByRole('alert')).toHaveTextContent('15 minutes')
  expect(screen.getByRole('button', { name: 'Send code' })).toBeEnabled()
})
