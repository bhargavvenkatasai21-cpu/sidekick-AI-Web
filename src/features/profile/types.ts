import type { User } from '@/shared/types'

/** Only its owner sees the email. */
export interface Profile extends User { username: string; bio: string; joinedAt: string }
