import { json, send } from '@/shared/lib/http'
import type { NewBill, Trip, TripLists } from './types'

export const tripsApi = {
  trips: () => json<TripLists>('GET', '/trips'),
  trip: (id: string) => json<Trip>('GET', `/trips/${id}`),
  addTrip: (name: string, friends: string[]) => json<{ id: string }>('POST', '/trips', { name, friends }),
  deleteTrip: (id: string) => send('DELETE', `/trips/${id}`),
  joinTrip: (id: string) => send('POST', `/trips/${id}/join`),
  /** Also declines an invitation. */
  leaveTrip: (id: string) => send('DELETE', `/trips/${id}/members/me`),
  inviteToTrip: (id: string, username: string) => send('POST', `/trips/${id}/members`, { username }),
  removeFromTrip: (id: string, username: string) => send('DELETE', `/trips/${id}/members/${username}`),
  /** With a bill id it changes that bill. */
  saveBill: (id: string, bill: NewBill, billId?: string) => (billId ? send('PUT', `/trips/${id}/bills/${billId}`, bill) : send('POST', `/trips/${id}/bills`, bill)),
  deleteBill: (id: string, billId: string) => send('DELETE', `/trips/${id}/bills/${billId}`),
  endTrip: (id: string) => send('POST', `/trips/${id}/end`),
  reopenTrip: (id: string) => send('DELETE', `/trips/${id}/end`),
  /** Only the person who got the money can mark it. */
  markReceived: (id: string, from: string, amount: number) => send('POST', `/trips/${id}/payments`, { from, amount }),
  undoReceived: (id: string, paymentId: string) => send('DELETE', `/trips/${id}/payments/${paymentId}`),
}
