import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { notificationsApi } from './api'
import type { Waiting } from './types'

const EVERY = 30_000

interface Counts { waiting?: Waiting; refresh: () => Promise<void> }
export const WaitingContext = createContext<Counts>({ refresh: async () => {} })

/** Counts what waits for me: on every page change, when I come back to the tab, and every 30 seconds while it is open. */
export function useWaiting(): Counts {
  const [waiting, setWaiting] = useState<Waiting>()
  // Without a connection the last count stays. The page itself already shows the problem.
  const refresh = useCallback(() => notificationsApi.waiting().then(setWaiting, () => {}), [])
  const { pathname } = useLocation()
  useEffect(() => { void refresh() }, [refresh, pathname])
  useEffect(() => {
    const look = () => { if (!document.hidden) void refresh() }
    const timer = setInterval(look, EVERY)
    document.addEventListener('visibilitychange', look)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', look) }
  }, [refresh])
  return { waiting, refresh }
}

/** Keeps the list on a page and the count in the menu the same. listed is the list, once it has loaded. */
export function useSameCount(kind: keyof Waiting, listed: unknown[] | undefined, reload: () => Promise<void>) {
  const { waiting, refresh } = useContext(WaitingContext)
  const count = waiting?.[kind]
  useEffect(() => { if (listed) void refresh() }, [listed, refresh])
  // Only a new count may reload the list. Otherwise the two would keep asking each other.
  const seen = useRef(count)
  useEffect(() => {
    if (count === seen.current) return
    seen.current = count
    if (listed && count !== listed.length) void reload()
  }, [count, listed, reload])
}

/** Two digits do not fit in the badge. */
export const badgeText = (n: number) => (n > 9 ? '9+' : String(n))
