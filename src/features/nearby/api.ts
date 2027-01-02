import { BASE, json, send } from '@/shared/lib/http'
import type { OpenedRoom, RoomPass, RoomView } from './types'

export const nearbyApi = {
  openRoom: () => json<OpenedRoom>('POST', '/rooms'),
  joinRoom: async (code: string, name: string): Promise<RoomPass> => ({ code, key: (await json<{ key: string }>('POST', `/rooms/${code}/join`, { name }, true)).key }),
  /** Answers when something has changed since that version, or after 15 seconds. */
  room: async ({ code, key }: RoomPass, after: number, signal: AbortSignal) => (await send('GET', `/rooms/${code}?after=${after}`, undefined, true, { key, signal, limit: 30_000 })).json() as Promise<RoomView>,
  allowGuest: ({ code, key }: RoomPass) => send('POST', `/rooms/${code}/allow`, undefined, true, { key }),
  removeGuest: ({ code, key }: RoomPass) => send('DELETE', `/rooms/${code}/guest`, undefined, true, { key }),
  /** Also used while the page is closing. */
  leaveRoom: ({ code, key }: RoomPass) => { void send('DELETE', `/rooms/${code}`, undefined, true, { key, keepalive: true }).catch(() => {}) },
  offerFiles: async ({ code, key }: RoomPass, files: File[]) =>
    (await send('POST', `/rooms/${code}/files`, { files: files.map((f) => ({ name: f.name, size: f.size })) }, true, { key })).json() as Promise<string[]>,
  /** Ends when the other laptop has the whole file. */
  sendFile: ({ code, key }: RoomPass, id: string, file: File) => send('POST', `/rooms/${code}/files/${id}/content`, file, true, { key, limit: undefined }),
  stopFile: ({ code, key }: RoomPass, id: string) => send('DELETE', `/rooms/${code}/files/${id}`, undefined, true, { key }),
  /** Returns the address that downloads the file, once, and the version from which the room shows it as started. */
  acceptFile: async ({ code, key }: RoomPass, id: string) => {
    const { ticket, version } = (await (await send('POST', `/rooms/${code}/files/${id}/accept`, undefined, true, { key })).json()) as { ticket: string; version: number }
    return { address: `${BASE}/api/rooms/${code}/files/${id}/download?ticket=${ticket}`, version }
  },
}
