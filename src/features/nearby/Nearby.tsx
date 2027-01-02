import { Laptop } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useCallback, useState } from 'react'
import { useAlert } from '@/shared/ui/alertContext'
import VaultMenu from '@/features/vault/VaultMenu'
import RoomFiles from './RoomFiles'
import { nearbyApi } from './api'
import type { OpenedRoom } from './types'
import { message } from '@/shared/lib/useData'
import { useRoom } from './useRoom'

/** The laptop that runs Sidekick. The other one opens JoinRoom. */
export default function Nearby() {
  const { alert } = useAlert()
  const problem = useCallback((text: string) => alert({ title: 'The file was not saved', text }), [alert])
  const room = useRoom(problem)
  const [opened, setOpened] = useState<OpenedRoom>()
  const [busy, setBusy] = useState(false)
  const { view } = room

  async function start() {
    setBusy(true)
    try { const o = await nearbyApi.openRoom(); setOpened(o); room.enter(o) }
    catch (e) { alert({ title: 'Could not start', text: message(e) }) }
    setBusy(false)
  }
  const answer = (work: Promise<unknown>) => work.catch((e) => alert({ title: 'That didn’t work', text: message(e) }))

  return (
    <>
      <h1 className="mb-4 text-3xl">Vault</h1>
      <VaultMenu />
      <p className="mb-6 text-muted">Send files of any size to a laptop on the same Wi-Fi. They go straight across and are not kept here.</p>
      {!room.room && (
        <div className="panel max-w-xl space-y-4">
          {room.ended && <p role="alert" className="text-danger">{room.ended}</p>}
          <ol className="list-decimal space-y-2 pl-5">
            <li>Both laptops join the same Wi-Fi. A phone hotspot works too.</li>
            <li>The other laptop opens the address you’ll see next, and types the code.</li>
            <li>You allow it. Then either of you can send files.</li>
          </ol>
          {import.meta.env.DEV && <p className="rounded-xl bg-mint p-3 text-sm">Other laptops can only open this website when it was started with <b>npm run share</b>.</p>}
          <button className="btn w-full" disabled={busy} onClick={start}><Laptop size={18} />{busy ? 'One moment…' : 'Connect a laptop'}</button>
        </div>
      )}
      {room.room && !view && <p>Loading…</p>}
      {view?.state === 'waiting' && opened && <Invite opened={opened} onCancel={room.leave} />}
      {view?.state === 'asking' && (
        <div className="panel max-w-xl space-y-4 text-center" role="alertdialog" aria-label="Allow this laptop?">
          <h2 className="text-2xl wrap-anywhere">{view.other} wants to connect</h2>
          <p className="text-muted">Allow only someone you know and are expecting.</p>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-quiet" onClick={() => answer(nearbyApi.removeGuest(room.room!))}>Don’t allow</button>
            <button className="btn" onClick={() => answer(nearbyApi.allowGuest(room.room!))}>Allow</button>
          </div>
        </div>
      )}
      {view?.state === 'open' && <RoomFiles room={room} view={view} />}
    </>
  )
}

function Invite({ opened, onCancel }: { opened: OpenedRoom; onCancel: () => void }) {
  // On this PC the page is usually open as "localhost", which means nothing to other laptops.
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  const port = location.port && `:${location.port}`
  const [first, ...others] = local ? opened.addresses.map((a) => `${a}${port}/join`) : [`${location.host}/join`]
  if (!first) return (
    <div className="panel max-w-xl space-y-4"><p role="alert">This laptop isn’t on a Wi-Fi network. Connect to one, then try again.</p><button className="btn" onClick={onCancel}>Go back</button></div>
  )
  return (
    <div className="panel max-w-xl space-y-5 text-center">
      <div><p className="text-muted">On the other laptop, open this address in the browser</p><p className="mt-1 font-display text-2xl font-semibold wrap-anywhere select-all">{first}</p></div>
      <div><p className="text-muted">and type this code</p><p className="font-display text-5xl font-semibold tracking-widest tabular-nums">{opened.code}</p></div>
      <QRCodeSVG value={`${location.protocol}//${first}/${opened.code}`} size={132} title="QR code for the address and code" className="mx-auto" />
      <p role="status" className="font-medium text-leaf">Waiting for the other laptop…</p>
      <details className="rounded-xl bg-mint p-3 text-left">
        <summary className="font-semibold">The address doesn’t open?</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li>Check that both laptops are on the same Wi-Fi.</li>
          <li>If Windows asked about a network or firewall, it has to be allowed on this laptop.</li>
          <li>College and hostel Wi-Fi often keeps laptops apart. Use a phone hotspot for both.</li>
          {others.length > 0 && <li>Or try <span className="wrap-anywhere">{others.join(' or ')}</span></li>}
        </ul>
      </details>
      <button className="btn-quiet w-full" onClick={onCancel}>Cancel</button>
    </div>
  )
}
