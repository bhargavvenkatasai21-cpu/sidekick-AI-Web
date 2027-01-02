import { json, keep, KEY, send, session } from '@/shared/lib/http'
import { vault } from '@/features/vault/vaultFiles'
import type { Profile } from './types'

export const profileApi = {
  changePassword: (current: string, next: string) => send('PUT', '/me/password', { current, next }),
  /** Deletes the account on the server, then this account's vault files here, and logs out. The answer is false when files are left here. */
  async deleteAccount(password: string) {
    await send('POST', '/me/delete', { password })
    const clean = await vault.clear().then(() => true, () => false)
    localStorage.removeItem(KEY)
    return clean
  },
  profile: () => json<Profile>('GET', '/profile'),
  /** Returns the user to show, with the new name. */
  async saveProfile(changes: { name: string; username: string; bio: string }) {
    const { name, email } = await json<Profile>('PUT', '/profile', changes)
    return keep({ token: session()!.token, user: { name, email } })
  },
}
