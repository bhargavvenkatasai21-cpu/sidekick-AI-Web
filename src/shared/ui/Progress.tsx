/** How much of a file has moved. percent comes from the file itself, as it moves. */
export default function Progress({ label, percent }: { label: string; percent: number }) {
  return (
    <div className="space-y-2 text-left">
      <p className="flex justify-between gap-3 font-medium"><span className="min-w-0 wrap-anywhere">{percent < 100 ? label : 'Almost done…'}</span><span className="tabular-nums">{percent}%</span></p>
      <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-3 overflow-hidden rounded-full bg-mint">
        <div className="h-full rounded-full bg-leaf" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}
