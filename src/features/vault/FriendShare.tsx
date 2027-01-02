import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { VaultFile } from './types'
import { message, useData } from '@/shared/lib/useData'
import { vault } from './vaultFiles'
import Progress from '@/shared/ui/Progress'

/** Shares a vault file straight with friends for 3 days, without a link or PIN. */
export default function FriendShare({ file }: { file: VaultFile }) {
  const { data, error, reload } = useData(() => vault.friends(file))
  const [busy, setBusy] = useState('')
  const [percent, setPercent] = useState<number>()
  const [problem, setProblem] = useState('')
  async function change(username: string, share: boolean) {
    setProblem(''); setBusy(username)
    try { await vault.shareWithFriend(file, username, share, setPercent) } catch (e) { setProblem(message(e)) }
    setPercent(undefined); await reload(); setBusy('')
  }
  return (
    <section aria-label="Share with a friend" className="text-left">
      <h3 className="font-sans font-medium">With a friend, no PIN needed</h3>
      {(error || problem) && <p role="alert" className="text-danger">{error || problem}</p>}
      {percent !== undefined && <Progress label="Uploading" percent={percent} />}
      {data && !data.length && <p className="text-sm text-muted"><Link to="/friends" className="font-semibold text-leaf underline">Add a friend</Link> to share files with them here.</p>}
      <ul className="max-h-48 divide-y divide-line overflow-y-auto">
        {data?.map((f) => (
          <li key={f.username} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1 wrap-anywhere">{f.name} <span className="text-sm text-muted">@{f.username}</span></span>
            <button type="button" className={f.shared ? 'btn-quiet' : 'btn'} aria-label={`${f.shared ? 'Stop sharing with' : 'Share with'} ${f.name}`} disabled={!!busy} onClick={() => change(f.username, !f.shared)}>{busy === f.username ? 'Wait…' : f.shared ? 'Stop' : 'Share'}</button>
          </li>
        ))}
      </ul>
    </section>
  )
}
