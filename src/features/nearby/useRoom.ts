import { useCallback, useEffect, useRef, useState } from 'react'
import { nearbyApi } from './api'
import { ApiError } from '@/shared/lib/http'
import type { RoomPass, RoomView } from './types'
import { message } from '@/shared/lib/useData'

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Follows one laptop to laptop connection, sends this side's files when they are accepted, and saves the ones it accepts. */
export function useRoom(onProblem: (text: string) => void) {
  const [room, setRoom] = useState<RoomPass>()
  const [view, setView] = useState<RoomView>()
  const [ended, setEnded] = useState('')
  const [wanted, setWanted] = useState<string[]>([])
  const mine = useRef(new Map<string, File>())
  const sending = useRef(new Set<string>())
  const accepting = useRef(false)
  const started = useRef(0)

  const enter = useCallback((pass: RoomPass) => {
    mine.current.clear(); sending.current.clear(); started.current = 0
    setEnded(''); setView(undefined); setWanted([]); setRoom(pass)
  }, [])

  // The server answers as soon as something changes, so this is not a constant stream of requests.
  useEffect(() => {
    if (!room) return
    const stop = new AbortController()
    async function follow(pass: RoomPass) {
      let after = -1
      for (let failed = 0; !stop.signal.aborted;) {
        try {
          const next = await nearbyApi.room(pass, after, stop.signal)
          if (stop.signal.aborted) return
          failed = 0; after = next.version; setView(next)
        } catch (e) {
          if (stop.signal.aborted) return
          if (e instanceof ApiError || ++failed > 15) { setRoom(undefined); setView(undefined); setEnded(message(e)); return }
          await pause(1000)
        }
      }
    }
    void follow(room)
    const leave = () => nearbyApi.leaveRoom(room)
    window.addEventListener('pagehide', leave)
    return () => { stop.abort(); window.removeEventListener('pagehide', leave); leave() }
  }, [room])

  const files = view?.files
  const busy = !!files?.some((f) => f.status === 'starting' || f.status === 'moving')

  useEffect(() => {
    if (!room || !files) return
    for (const f of files) {
      const file = mine.current.get(f.id)
      if (!f.mine || f.status !== 'starting' || !file || sending.current.has(f.id)) continue
      sending.current.add(f.id)
      // If the file can no longer be read, the other side should not be left waiting for it.
      void nearbyApi.sendFile(room, f.id, file).catch((e) => (e instanceof ApiError ? undefined : nearbyApi.stopFile(room, f.id).catch(() => {})))
        .finally(() => sending.current.delete(f.id))
    }
  }, [room, files])

  // Files are saved one after another, in the order they were accepted.
  useEffect(() => {
    // The answer to accepting can arrive before the room shows it, and the next file has to wait for that.
    if (!room || !view || accepting.current || !wanted.length || view.version < started.current) return
    if (view.files.some((f) => !f.mine && (f.status === 'starting' || f.status === 'moving'))) return
    const [next] = wanted
    accepting.current = true
    void nearbyApi.acceptFile(room, next)
      .then(({ address, version }) => {
        started.current = version
        const a = document.createElement('a')
        a.href = address
        a.download = ''
        a.click()
      }, (e) => onProblem(message(e)))
      .finally(() => { accepting.current = false; setWanted((w) => w.filter((id) => id !== next)) })
  }, [room, view, wanted, onProblem])

  // Closing the page in the middle would cut the file short.
  useEffect(() => {
    if (!busy) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [busy])

  return {
    room, view, ended, enter, wanted,
    leave: () => { setRoom(undefined); setView(undefined) },
    async offer(chosen: File[]) {
      if (!room || !chosen.length) return
      const ids = await nearbyApi.offerFiles(room, chosen)
      ids.forEach((id, i) => mine.current.set(id, chosen[i]))
      setView((v) => v && { ...v }) // The files may have been accepted before their ids arrived.
    },
    accept: (ids: string[]) => setWanted((w) => [...w, ...ids.filter((id) => !w.includes(id))]),
    async stop(id: string) {
      setWanted((w) => w.filter((x) => x !== id))
      if (room) await nearbyApi.stopFile(room, id)
    },
  }
}
export type Room = ReturnType<typeof useRoom>
