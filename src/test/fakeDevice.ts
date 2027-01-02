import type { deviceFiles as Real, DeviceFile } from '@/features/vault/deviceFiles'

/** Stands in for the browser's storage, which the simulated browser does not have. */
export const disk = new Map<string, DeviceFile>()
export const deviceFiles: typeof Real = {
  all: async (owner) => [...disk.values()].filter((f) => f.owner === owner),
  get: async (id) => disk.get(id),
  put: async (f) => { disk.set(f.id, f); return f.id },
  remove: async (id) => { disk.delete(id) },
}
/** Puts a file on this device for the test user. */
export function keep(f: Partial<DeviceFile> = {}) {
  const made: DeviceFile = { id: 'f1', owner: 'asha@example.com', name: 'notes.txt', type: 'text/plain', size: 2048, kind: 'Notes', addedAt: '2026-12-26T10:00:00Z', warning: null, content: new Blob(['x']), ...f }
  disk.set(made.id, made)
  return made
}
