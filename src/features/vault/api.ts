import { download, json, type OnProgress, send, upload, withFile } from '@/shared/lib/http'
import type { CloudFile, FileFriend, FileKind, FriendFile, Share, SharedFile } from './types'

export const vaultApi = {
  // The server only has files that are shared now. vaultFiles.ts has the rest, on this device.
  cloudFiles: () => json<CloudFile[]>('GET', '/files'),
  upload: (file: File, kind: FileKind, onProgress?: OnProgress) => upload<CloudFile>('/files', withFile(file, kind), 60_000, onProgress),
  deleteFile: (id: string) => send('DELETE', `/files/${id}`),
  fileContent: (id: string, size: number, onProgress?: OnProgress) => download('GET', `/files/${id}/content`, size, onProgress),
  createShare: (id: string) => json<Share>('POST', `/files/${id}/share`),
  stopShare: (id: string) => send('DELETE', `/files/${id}/share`),
  fileFriends: (id: string) => json<FileFriend[]>('GET', `/files/${id}/friends`),
  shareWithFriend: (id: string, username: string, share: boolean) => send(share ? 'PUT' : 'DELETE', `/files/${id}/friends/${username}`),
  friendFiles: () => json<FriendFile[]>('GET', '/friend-files'),
  removeFriendFile: (id: string) => send('DELETE', `/friend-files/${id}`),
  friendContent: (id: string, size: number, onProgress?: OnProgress) => download('GET', `/friend-files/${id}/content`, size, onProgress),
  openShare: (token: string, pin: string) => json<SharedFile>('POST', `/shared/${encodeURIComponent(token)}`, { pin }, true),
  sharedContent: (token: string, pin: string, size: number, onProgress?: OnProgress) => download('POST', `/shared/${encodeURIComponent(token)}/content`, size, onProgress, { pin }, true),
}
