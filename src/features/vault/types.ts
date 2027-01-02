
/** Times are ISO strings, as the backend sends them. */
export interface Share { token: string; pin: string; expiresAt: string; attemptsLeft: number }
export type FileKind = 'Notes' | 'Bill' | 'Resume' | 'Report'
export interface SharedFile { name: string; size: number; kind: FileKind }
/** The server's copy of a file. It exists only while the file is shared, for 3 days at most. */
export interface CloudFile extends SharedFile {
  id: string
  type: string
  uploadedAt: string
  warning: string | null
  share: Share | null
  /** Null when nobody can open it, for example after five wrong PINs. */
  sharedUntil: string | null
}
export interface VaultFile extends SharedFile {
  id: string
  type: string
  addedAt: string
  warning: string | null
  /** False for a file that was shared from another device. Only its shared copy can be reached. */
  here: boolean
  cloud: CloudFile | null
}
export interface FileFriend { username: string; name: string; shared: boolean }
export interface FriendFile { id: string; name: string; type: string; size: number; kind: FileKind; from: string; username: string; sharedAt: string; expiresAt: string }
