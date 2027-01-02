import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { deviceFiles, disk, keep } from '@/test/fakeDevice'
import { fakeServer, file, holdUploads, logIn, open, Refuse, share } from '@/test/fakeServer'

beforeEach(logIn)
const button = (name: string | RegExp) => screen.getByRole('button', { name })

it('keeps an added file on this computer', async () => {
  const server = fakeServer()
  const { container } = open('/vault')
  expect(await screen.findByText(/Your vault is empty/)).toBeVisible()
  await userEvent.selectOptions(screen.getByLabelText('Type of file to add'), 'Resume')
  await userEvent.upload(container.querySelector<HTMLInputElement>('input[type=file]')!, new File(['x'], 'cv.pdf', { type: 'application/pdf' }))
  expect(await screen.findByText('cv.pdf')).toBeVisible()
  expect([...disk.values()]).toMatchObject([{ kind: 'Resume' }])
  expect(server.sent('POST /files')).toEqual([])
})

it('shows why a file was not added', async () => {
  fakeServer()
  vi.spyOn(deviceFiles, 'put').mockRejectedValue(new Error('There is not enough space left.'))
  const { container } = open('/vault')
  await screen.findByText(/Your vault is empty/)
  await userEvent.upload(container.querySelector<HTMLInputElement>('input[type=file]')!, new File(['x'], 'a.txt', { type: 'text/plain' }))
  expect(await screen.findByRole('alertdialog', { name: 'The file was not added' })).toHaveTextContent('not enough space')
  await userEvent.click(button('OK'))
  expect(screen.queryByRole('alertdialog')).toBeNull()
})

it('creates a link with a PIN, copies it, and stops sharing', async () => {
  userEvent.setup() // gives the simulated browser a clipboard
  const server = fakeServer(); keep()
  open('/vault')
  await userEvent.click(await screen.findByRole('button', { name: 'Share notes.txt' }))
  expect(screen.getByText(/online for 3 days/)).toBeVisible()
  expect(server.sent('POST /files')).toEqual([])
  await userEvent.click(button('Create link and PIN'))
  expect(await screen.findByText('042137')).toBeVisible()
  expect(screen.getByLabelText('Share link')).toHaveValue(`${location.origin}/s/abc`)
  await userEvent.click(button('Copy link'))
  expect(await screen.findByText(/Link copied/)).toBeVisible()
  await userEvent.click(button('Close'))
  expect(await screen.findByText(/^Shared until/)).toBeVisible()
  await userEvent.click(button('Share notes.txt'))
  await userEvent.click(button('Stop sharing'))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(server.state.files).toEqual([])
  expect(disk.size).toBe(1)
})

it('shows why a file could not be shared', async () => {
  fakeServer({}, { 'POST /files': () => { throw new Refuse(400, 'You can share up to 50 MB at a time.') } }); keep()
  open('/vault')
  await userEvent.click(await screen.findByRole('button', { name: 'Share notes.txt' }))
  await userEvent.click(button('Create link and PIN'))
  expect(await screen.findByRole('alert')).toHaveTextContent('up to 50 MB at a time')
})

it('warns before sharing private details', async () => {
  fakeServer(); keep({ warning: 'This file may contain a phone number.' })
  open('/vault')
  await userEvent.click(await screen.findByRole('button', { name: 'Share notes.txt' }))
  expect(screen.getByText(/Check it before you share/)).toBeVisible()
  expect(button('Share anyway')).toBeVisible()
})

it('shows the same link again while it works', async () => {
  fakeServer({ files: [file({ share: share({ pin: '555555' }) })] }); keep({ cloudId: 'c1' })
  open('/vault')
  await userEvent.click(await screen.findByRole('button', { name: 'Share notes.txt' }))
  expect(screen.getByText('555555')).toBeVisible()
})

it.each([['locked by wrong PINs', { attemptsLeft: 0 }], ['expired', { expiresAt: '2020-01-01T00:00:00Z' }]])('offers a new link when the old one is %s', async (_, s) => {
  fakeServer({ files: [file({ share: share(s), sharedUntil: null })] }); keep({ cloudId: 'c1' })
  open('/vault')
  await userEvent.click(await screen.findByRole('button', { name: 'Share notes.txt' }))
  expect(button('Create link and PIN')).toBeVisible()
  expect(screen.queryByText(/Shared until/)).toBeNull()
})

it('downloads and deletes a file', async () => {
  fakeServer(); keep()
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  open('/vault')
  await userEvent.click(await screen.findByRole('button', { name: 'Download notes.txt' }))
  await waitFor(() => expect(click).toHaveBeenCalled())
  await userEvent.click(button('Delete notes.txt'))
  await userEvent.click(button('Delete'))
  expect(await screen.findByText(/Your vault is empty/)).toBeVisible()
  expect(disk.size).toBe(0)
})

it('says when a file is only here because another device shared it', async () => {
  fakeServer({ files: [file()] })
  open('/vault')
  expect(await screen.findByText(/Shared from another device/)).toBeVisible()
  expect(screen.getByText(/^Shared until/)).toBeVisible()
})

it('shows how much of a file has been sent', async () => {
  let go = () => {}
  fakeServer(); keep(); holdUploads(() => new Promise((done) => { go = done }))
  open('/vault')
  await userEvent.click(await screen.findByRole('button', { name: 'Share notes.txt' }))
  await userEvent.click(button('Create link and PIN'))
  await waitFor(() => expect(screen.getByRole('progressbar', { name: 'Uploading' })).toHaveAttribute('aria-valuenow', '42'))
  go()
  expect(await screen.findByText('042137')).toBeVisible()
  expect(screen.queryByRole('progressbar')).toBeNull()
})

it('downloads what friends shared, on a page of its own', async () => {
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  fakeServer({}, { 'GET /friend-files': () => [{ id: 'x', name: 'os.pdf', type: 'application/pdf', size: 3, kind: 'Notes', from: 'Bala', username: 'bala', sharedAt: '2026-12-26T10:00:00Z', expiresAt: '2026-12-29T10:00:00Z' }], 'GET /friend-files/:id/content': () => 'x' })
  open('/vault')
  await userEvent.click(await screen.findByRole('link', { name: 'From friends' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Download os.pdf from Bala' }))
  await waitFor(() => expect(click).toHaveBeenCalled())
})
