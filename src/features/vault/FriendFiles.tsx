import { Download, X } from 'lucide-react'
import { useState } from 'react'
import { useAlert } from '@/shared/ui/alertContext'
import Loading from '@/shared/ui/Loading'
import VaultMenu from './VaultMenu'
import Progress from '@/shared/ui/Progress'
import { vaultApi } from './api'
import { saveAs } from '@/shared/lib/download'
import { dateTime, fileSize } from '@/shared/lib/format'
import type { FriendFile } from './types'
import { message, useData } from '@/shared/lib/useData'

export default function FriendFiles() {
  const { data, error, reload } = useData(vaultApi.friendFiles)
  const [moving, setMoving] = useState<{ id: string; percent: number }>()
  const { alert, toast } = useAlert()

  async function save(f: FriendFile) {
    try { saveAs(f.name, await vaultApi.friendContent(f.id, f.size, (percent) => setMoving({ id: f.id, percent }))) }
    catch (e) { alert({ title: 'The file was not downloaded', text: message(e) }); await reload() }
    setMoving(undefined)
  }
  async function remove(f: FriendFile) {
    try { await vaultApi.removeFriendFile(f.id); toast('Removed from your list') } catch (e) { alert({ title: 'The file was not removed', text: message(e) }) }
    await reload()
  }
  return (
    <>
      <h1 className="mb-4 text-3xl">Vault</h1>
      <VaultMenu />
      {!data ? <Loading error={error} onRetry={reload} /> : <section className="panel">
        {error && <p role="alert" className="mb-2 text-danger">{error}</p>}
        {!data.length && <p className="text-muted">Nothing yet. Files that friends share with you show up here for 3 days.</p>}
        <ul className="divide-y divide-line">
          {data.map((f) => (
            <li key={f.id} className="py-2">
              <div className="flex min-h-11 items-center gap-1">
                <div className="min-w-0 flex-1"><p className="font-semibold wrap-anywhere">{f.name}</p><p className="text-sm text-muted wrap-anywhere">{f.from}, {fileSize(f.size)}, until {dateTime(f.expiresAt)}</p></div>
                <button className="icon-btn" disabled={!!moving} aria-label={`Download ${f.name} from ${f.from}`} title="Download" onClick={() => void save(f)}><Download size={20} /></button>
                <button className="icon-btn" disabled={!!moving} aria-label={`Remove ${f.name} from ${f.from}`} title="Remove from my list" onClick={() => void remove(f)}><X size={20} /></button>
              </div>
              {moving?.id === f.id && <Progress label={`Downloading ${f.name}`} percent={moving.percent} />}
            </li>
          ))}
        </ul>
      </section>}
    </>
  )
}
