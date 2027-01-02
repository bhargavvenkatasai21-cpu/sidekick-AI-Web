import { json, send } from '@/shared/lib/http'
import type { FriendLists } from './types'

export const friendsApi = {
  friends: () => json<FriendLists>('GET', '/friends'),
  /** friends is true when they had already asked, so nobody has to wait. */
  addFriend: (to: string) => json<{ friends: boolean }>('POST', '/friends/requests', { to }),
  acceptRequest: (id: string) => send('POST', `/friends/requests/${id}/accept`),
  /** Declines a request, or cancels one of your own. */
  removeRequest: (id: string) => send('DELETE', `/friends/requests/${id}`),
  removeFriend: (username: string) => send('DELETE', `/friends/${username}`),
}
