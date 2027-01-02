import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { fakeServer, open, Refuse } from '@/test/fakeServer'

const shared = { name: 'DBMS notes.pdf', size: 2048, kind: 'Notes' }

it('opens a shared file with the PIN, without an account', async () => {
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  const server = fakeServer({}, { 'POST /shared/:id': () => shared, 'POST /shared/:id/content': () => 'x' })
  open('/s/abc')
  await userEvent.type(screen.getByLabelText('6-digit PIN'), '042137')
  await userEvent.click(screen.getByRole('button', { name: 'Open file' }))
  expect(await screen.findByRole('heading', { name: 'DBMS notes.pdf' })).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Download' }))
  await waitFor(() => expect(click).toHaveBeenCalled())
  expect(server.calls.map((c) => [c.body, c.token])).toEqual([[{ pin: '042137' }, null], [{ pin: '042137' }, null]])
})

it('says how many tries are left after a wrong PIN', async () => {
  fakeServer({}, { 'POST /shared/:id': () => { throw new Refuse(403, 'Wrong PIN. 4 tries left.') } })
  open('/s/abc')
  await userEvent.type(screen.getByLabelText('6-digit PIN'), '000000')
  await userEvent.click(screen.getByRole('button', { name: 'Open file' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('4 tries left')
})

it('says why a download failed, and can try again', async () => {
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  const server = fakeServer({}, { 'POST /shared/:id': () => shared, 'POST /shared/:id/content': () => { throw new Refuse(503) } })
  open('/s/abc')
  await userEvent.type(screen.getByLabelText('6-digit PIN'), '042137')
  await userEvent.click(screen.getByRole('button', { name: 'Open file' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Download' }))
  expect(await screen.findByRole('alertdialog', { name: 'The file was not downloaded' })).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'OK' }))
  server.routes['POST /shared/:id/content'] = () => 'x'
  await userEvent.click(screen.getByRole('button', { name: 'Download' }))
  await waitFor(() => expect(click).toHaveBeenCalled())
})
