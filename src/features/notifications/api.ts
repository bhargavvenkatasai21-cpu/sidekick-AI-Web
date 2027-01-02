import { json } from '@/shared/lib/http'
import type { Waiting } from './types'

export const notificationsApi = {
  waiting: () => json<Waiting>('GET', '/waiting'),
}
