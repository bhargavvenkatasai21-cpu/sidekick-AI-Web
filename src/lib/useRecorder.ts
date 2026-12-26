import { useEffect, useRef, useState } from 'react'

export function useRecorder() {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const recorder = useRef<MediaRecorder | null>(null)
  const alive = useRef(true)
  const starting = useRef(false)

  useEffect(() => {
    if (!recording) return
    const started = Date.now()
    const timer = setInterval(() => setSeconds(Math.round((Date.now() - started) / 1000)), 250)
    return () => clearInterval(timer)
  }, [recording])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      if (recorder.current?.state === 'recording') recorder.current.stop()
    }
  }, [])

  async function start() {
    // A second press while the browser asks for permission would leave the first microphone on.
    if (starting.current) return
    starting.current = true
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!alive.current) return stream.getTracks().forEach((t) => t.stop())
      const chunks: Blob[] = []
      const r = new MediaRecorder(stream)
      r.ondataavailable = (e) => chunks.push(e.data)
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        if (alive.current) setUrl(URL.createObjectURL(new Blob(chunks, { type: r.mimeType })))
      }
      recorder.current = r
      setUrl(''); setSeconds(0); r.start(); setRecording(true)
    } catch {
      setError('The microphone is blocked or missing. Allow it in your browser, or type your answer.')
    } finally { starting.current = false }
  }
  function stop() { recorder.current?.stop(); setRecording(false) }
  return { recording, seconds, url, error, start, stop }
}
