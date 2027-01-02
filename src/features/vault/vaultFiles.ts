/** The vault. Files stay on this device; a copy goes to the server only when the user shares one, and is deleted there after 3 days. */
import { authApi } from '@/features/auth/api'
import { friendsApi } from '@/features/friends/api'
import { vaultApi } from './api'
import { ApiError, MAX_SHARE, type OnProgress } from '@/shared/lib/http'
import { deviceFiles, type DeviceFile } from './deviceFiles'
import { privateInfo, TEXT_CHECK_BYTES } from './privateInfo'
import type { CloudFile, FileFriend, FileKind, VaultFile } from './types'
import { message } from '@/shared/lib/useData'

const owner = () => authApi.currentUser()?.email.toLowerCase() ?? ''
/** crypto.randomUUID is missing when the website is opened by the laptop's Wi-Fi address. */
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
const sending = new Map<string, Promise<string>>()

const mine = (f: DeviceFile, cloud: CloudFile | null): VaultFile =>
  ({ id: f.id, name: f.name, type: f.type, size: f.size, kind: f.kind, addedAt: f.addedAt, warning: f.warning, here: true, cloud })
const elsewhere = (c: CloudFile): VaultFile =>
  ({ id: c.id, name: c.name, type: c.type, size: c.size, kind: c.kind, addedAt: c.uploadedAt, warning: c.warning, here: false, cloud: c })

async function kept(id: string) {
  const f = await deviceFiles.get(id)
  if (!f) throw new Error('This file is no longer on this device.')
  return f
}
/** The server's copy, if the file is shared now. */
async function cloudCopy(f: VaultFile) {
  const id = f.here ? (await kept(f.id)).cloudId : f.id
  return id ? (await vaultApi.cloudFiles()).find((c) => c.id === id) : undefined
}
/** Sends the file to the server if it is not there. Two shares tapped at once send it once. */
function send(f: VaultFile, onProgress?: OnProgress) {
  const now = sending.get(f.id) ?? (async () => {
    const there = await cloudCopy(f)
    if (there) return there.id
    if (!f.here) throw new Error('This file is no longer shared. Share it again from the device it is on.')
    const file = await kept(f.id)
    if (file.size > MAX_SHARE) throw new Error('Only files up to 50 MB can be shared this way. Use Laptop to laptop for bigger ones.')
    const { id } = await vaultApi.upload(new File([file.content], file.name, { type: file.type }), file.kind, onProgress)
    await deviceFiles.put({ ...file, cloudId: id })
    return id
  })().finally(() => sending.delete(f.id))
  sending.set(f.id, now)
  return now
}

export const vault = {
  /** Removes every file of this account from this browser, for an account that was deleted. */
  async clear() { for (const f of await deviceFiles.all(owner())) await deviceFiles.remove(f.id) },
  /** problem says why shares can't be shown. The files on this device are listed even without a connection. */
  async list(): Promise<{ files: VaultFile[]; problem: string }> {
    let problem = ''
    const [here, cloud] = await Promise.all([deviceFiles.all(owner()), vaultApi.cloudFiles().catch((e: unknown) => { problem = message(e); return [] as CloudFile[] })])
    const files = here.map((f) => mine(f, cloud.find((c) => c.id === f.cloudId) ?? null))
    const others = cloud.filter((c) => c.sharedUntil && !here.some((f) => f.cloudId === c.id)).map(elsewhere)
    return { files: [...files, ...others].sort((a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt)), problem }
  },
  async add(file: File, kind: FileKind) {
    if (!file.size) throw new Error('This file is empty. Choose another one.')
    // Asks the browser not to clear these files when the computer runs low on space.
    void navigator.storage?.persist?.().catch(() => false)
    const warning = file.type.startsWith('text/') ? privateInfo(await file.slice(0, TEXT_CHECK_BYTES).text()) : null
    const f: DeviceFile = { id: newId(), owner: owner(), name: file.name, type: file.type || 'application/octet-stream', size: file.size, kind, addedAt: new Date().toISOString(), warning, content: file }
    await deviceFiles.put(f)
    return mine(f, null)
  },
  async content(f: VaultFile, onProgress?: OnProgress): Promise<File> {
    const content = f.here ? (await kept(f.id)).content : await vaultApi.fileContent(f.id, f.size, onProgress)
    return new File([content], f.name, { type: f.type })
  },
  /** Removes it from this device and stops every share. */
  async remove(f: VaultFile) {
    const cloudId = f.here ? (await kept(f.id)).cloudId : f.id
    // Its shared copy may have run out already.
    if (cloudId) await vaultApi.deleteFile(cloudId).catch((e: unknown) => { if (!(e instanceof ApiError && e.status === 404)) throw e })
    if (f.here) await deviceFiles.remove(f.id)
  },
  createLink: async (f: VaultFile, onProgress?: OnProgress) => vaultApi.createShare(await send(f, onProgress)),
  async stopLink(f: VaultFile) {
    const there = await cloudCopy(f)
    if (there) await vaultApi.stopShare(there.id)
  },
  async friends(f: VaultFile): Promise<FileFriend[]> {
    const there = await cloudCopy(f)
    return there ? vaultApi.fileFriends(there.id) : (await friendsApi.friends()).friends.map(({ username, name }) => ({ username, name, shared: false }))
  },
  async shareWithFriend(f: VaultFile, username: string, on: boolean, onProgress?: OnProgress) {
    const id = on ? await send(f, onProgress) : (await cloudCopy(f))?.id
    if (id) await vaultApi.shareWithFriend(id, username, on)
  },
}
