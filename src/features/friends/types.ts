export interface Friend { username: string; name: string; bio: string; since: string }
export interface FriendLists {
  friends: Friend[]
  incoming: { id: string; username: string; name: string; sentAt: string }[]
  /** sentTo is the @username or the email, as it was asked for. */
  outgoing: { id: string; sentTo: string; sentAt: string }[]
}
