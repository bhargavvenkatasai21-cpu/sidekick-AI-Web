/** Keeps files in this browser's own storage (IndexedDB), on this computer. Nothing here is sent anywhere. */
import type { FileKind } from './types'

export interface DeviceFile { id: string; owner: string; name: string; type: string; size: number; kind: FileKind; addedAt: string; warning: string | null; cloudId?: string; content: Blob }

let opened: Promise<IDBDatabase> | undefined
const finish = <T>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })

function database() {
  opened ??= new Promise<IDBDatabase>((ok, no) => {
    // The first version of the website used the name 'sidekick' for a different layout, so some browsers still have it.
    const r = indexedDB.open('sidekick-vault', 1)
    r.onupgradeneeded = () => { r.result.createObjectStore('files', { keyPath: 'id' }).createIndex('owner', 'owner') }
    r.onsuccess = () => {
      // The browser may close it, for example when its data is cleared. The next use opens it again.
      r.result.onclose = () => { opened = undefined }
      r.result.onversionchange = () => { r.result.close(); opened = undefined }
      ok(r.result)
    }
    r.onerror = () => { opened = undefined; no(r.error) }
  })
  return opened
}
async function run<T>(mode: IDBTransactionMode, action: (files: IDBObjectStore) => IDBRequest<T>) {
  try {
    const change = (await database()).transaction('files', mode)
    const saved = new Promise<void>((ok, no) => { change.oncomplete = () => ok(); change.onabort = () => no(change.error); change.onerror = () => no(change.error) })
    const [result] = await Promise.all([finish(action(change.objectStore('files'))), saved])
    return result
  } catch (e) {
    throw new Error(e instanceof DOMException && e.name === 'QuotaExceededError'
      ? 'There is not enough space left on this computer for this file.'
      : 'This browser can’t keep files. Leave private browsing, or allow site data, then try again.')
  }
}

export const deviceFiles = {
  /** Files of one account, so that two people using this browser don't see each other's. */
  all: (owner: string): Promise<DeviceFile[]> => run('readonly', (s) => s.index('owner').getAll(owner)),
  get: (id: string): Promise<DeviceFile | undefined> => run('readonly', (s) => s.get(id)),
  put: (f: DeviceFile) => run('readwrite', (s) => s.put(f)),
  remove: (id: string) => run('readwrite', (s) => s.delete(id)),
}
