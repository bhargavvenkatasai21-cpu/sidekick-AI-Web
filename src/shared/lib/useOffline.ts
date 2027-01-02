import { useSyncExternalStore } from 'react'

function listen(changed: () => void) {
  window.addEventListener('online', changed)
  window.addEventListener('offline', changed)
  return () => { window.removeEventListener('online', changed); window.removeEventListener('offline', changed) }
}
/** Whether this device says it has no connection at all. */
export const useOffline = () => useSyncExternalStore(listen, () => navigator.onLine === false)
