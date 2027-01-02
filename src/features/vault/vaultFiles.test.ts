import { beforeEach, describe, expect, it } from 'vitest'
import { disk, keep } from '@/test/fakeDevice'
import { fakeServer, file, logIn, Refuse } from '@/test/fakeServer'
import { MAX_SHARE } from '@/shared/lib/http'
import { privateInfo } from './privateInfo'
import { vault } from './vaultFiles'

beforeEach(logIn)
const listed = async () => (await vault.list()).files

describe('the vault', () => {
  it('keeps a new file on this device and sends nothing', async () => {
    const server = fakeServer()
    await vault.add(new File(['Call 98765 43210'], 'cv.txt', { type: 'text/plain' }), 'Resume')
    expect(await listed()).toMatchObject([{ name: 'cv.txt', kind: 'Resume', here: true, cloud: null, warning: 'This file may contain a phone number.' }])
    expect(server.calls.map((c) => c.route)).toEqual(['GET /files'])
    await expect(vault.add(new File([], 'empty.txt'), 'Notes')).rejects.toThrow('empty')
  })
  it('shows only the files of the person who is logged in', async () => {
    fakeServer(); keep(); keep({ id: 'f2', owner: 'other@example.com' })
    expect((await listed()).map((f) => f.id)).toEqual(['f1'])
  })
  it('sends a file only when it is shared, and once for two shares at the same time', async () => {
    const server = fakeServer({}, { 'PUT /files/:id/friends': () => null }); keep()
    const [f] = await listed()
    await Promise.all([vault.createLink(f), vault.shareWithFriend(f, 'bala', true)])
    await vault.createLink(f)
    expect(server.sent('POST /files')).toHaveLength(1)
    expect((server.sent('POST /files')[0] as FormData).get('kind')).toBe('Notes')
    expect(await listed()).toMatchObject([{ id: 'f1', here: true, cloud: { id: 'up' } }])
  })
  it('sends it again after the server has deleted its copy', async () => {
    const server = fakeServer(); keep({ cloudId: 'long-gone' })
    const [f] = await listed()
    expect(f.cloud).toBeNull()
    await vault.createLink(f)
    expect(server.sent('POST /files')).toHaveLength(1)
  })
  it('does not send a file over 50 MB', async () => {
    const server = fakeServer(); keep({ size: MAX_SHARE + 1 })
    await expect(vault.createLink((await listed())[0])).rejects.toThrow('up to 50 MB')
    expect(server.sent('POST /files')).toEqual([])
  })
  it('stops every share when a file is deleted, even one that has run out', async () => {
    const server = fakeServer({ files: [file()] }); keep({ cloudId: 'c1' })
    await vault.remove((await listed())[0])
    expect([disk.size, server.state.files]).toEqual([0, []])
    keep({ cloudId: 'c1' })
    server.routes['DELETE /files/:id'] = () => { throw new Refuse(404) }
    await vault.remove((await listed())[0])
    expect(disk.size).toBe(0)
  })
  it('keeps the file when its share could not be stopped', async () => {
    fakeServer({ files: [file()] }, { 'DELETE /files/:id': () => { throw new Refuse(500) } }); keep({ cloudId: 'c1' })
    await expect(vault.remove((await listed())[0])).rejects.toThrow('isn’t responding')
    expect(disk.size).toBe(1)
  })
  it('lists the files here without a connection', async () => {
    fakeServer({}, { 'GET /files': () => { throw new TypeError('offline') } }); keep()
    expect(await vault.list()).toMatchObject({ files: [{ id: 'f1' }], problem: expect.stringContaining('Can’t reach') as string })
  })
  it('shows a file shared from another device, but not one that nobody can open', async () => {
    fakeServer({ files: [file(), file({ id: 'c2', sharedUntil: null })] })
    expect(await listed()).toMatchObject([{ id: 'c1', here: false }])
  })
})

it('finds private details in text', () => {
  expect(privateInfo('Call +91-98765-43210, PAN ABCDE1234F')).toBe('This file may contain a phone number and a PAN number.')
  expect(privateInfo('ID 1234 5678 9012')).toBe('This file may contain an Aadhaar-style number.')
  expect(privateInfo('Roll number 1234567890, page 345')).toBeNull()
})
