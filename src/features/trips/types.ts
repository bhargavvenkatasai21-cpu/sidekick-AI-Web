export interface TripSummary { id: string; name: string; createdAt: string; endedAt: string | null; people: number; total: number; balance: number }
export interface TripLists { trips: TripSummary[]; invitations: { id: string; name: string; from: string }[] }
/** gone: this person deleted their account. They stay for the sums, but cannot share a new bill. */
export interface TripMember { username: string; name: string; joined: boolean; gone?: boolean; paid: number; share: number; balance: number }
export interface TripBill { id: string; title: string; amount: number; date: string; time: string | null; paidBy: string; parts: { username: string; amount: number }[] }
export interface NewBill { title: string; amount: number; date: string; time: string | null; sharedBy: string[] }
/** People are named by their username. toPay is what is still open. */
export interface Trip {
  id: string; name: string; createdAt: string; endedAt: string | null; me: string; owner: string; total: number
  members: TripMember[]
  bills: TripBill[]
  toPay: { from: string; to: string; amount: number }[]
  payments: { id: string; from: string; to: string; amount: number; at: string }[]
}
