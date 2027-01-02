/** Shown while a page has nothing yet: that it is loading, or why it could not. */
export default function Loading({ error, onRetry }: { error: string; onRetry: () => Promise<void> }) {
  if (!error) return <p role="status">Loading…</p>
  return (
    <div className="panel max-w-xl space-y-4">
      <p role="alert">{error}</p>
      <button className="btn" onClick={() => void onRetry()}>Try again</button>
    </div>
  )
}
