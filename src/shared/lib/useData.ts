import { useCallback, useEffect, useState } from 'react'

/** Loads data on mount; call reload() after a change. */
export function useData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [loader] = useState(() => load)
  const reload = useCallback(
    () => loader().then((d) => { setData(d); setError('') }, (e) => setError(message(e))),
    [loader],
  )
  useEffect(() => { void reload() }, [reload])
  return { data, error, reload }
}
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.')
