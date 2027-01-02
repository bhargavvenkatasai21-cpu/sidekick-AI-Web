import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { addDays, addMonths, clockParts, longDate, monthGrid, monthName, rightNow, toTime, WEEKDAYS, type When } from '@/shared/lib/calendar'
import { dayKey, whenText } from '@/shared/lib/format'

/** The date and time of an expense. The calendar opens inside the form, so nothing gets cut off on small screens. */
export default function WhenField({ value, onChange }: { value: When; onChange: (w: When) => void }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div className="space-y-1">
      <span id={`${id}-label`} className="font-medium">Date and time</span>
      <button type="button" id={`${id}-value`} aria-labelledby={`${id}-label ${id}-value`} aria-expanded={open} onClick={() => setOpen(!open)}
        className={`field flex items-center justify-between gap-3 text-left ${open ? 'border-leaf' : ''}`}>
        {whenText(value.date, value.time)}<CalendarDays size={20} className="shrink-0 text-leaf" aria-hidden />
      </button>
      {open && <Calendar value={value} onChange={onChange} onDone={() => setOpen(false)} />}
    </div>
  )
}

function Calendar({ value, onChange, onDone }: { value: When; onChange: (w: When) => void; onDone: () => void }) {
  const [month, setMonth] = useState(value.date.slice(0, 7))
  const box = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  // On small screens the calendar would open below the visible part of the form.
  useEffect(() => { box.current?.scrollIntoView?.({ block: 'nearest' }) }, [])
  const today = dayKey()
  const { hour, minute, pm } = clockParts(value.time)
  const setClock = (part: Partial<ReturnType<typeof clockParts>>) => onChange({ ...value, time: toTime({ hour, minute, pm, ...part }) })
  const tabStop = value.date.startsWith(month) ? value.date : `${month}-01`

  function pick(date: string) { setMonth(date.slice(0, 7)); onChange({ ...value, date }) }
  function onKey(e: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = addDays(tabStop, step)
    if (next > today) return
    pick(next)
    requestAnimationFrame(() => grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus())
  }
  return (
    <div ref={box} className="pop -mx-3 mt-2 rounded-2xl border border-line bg-paper p-2 sm:mx-0 sm:p-3">
      <div className="flex items-center justify-between">
        <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={20} /></button>
        <p aria-live="polite" className="text-center font-display text-base font-semibold sm:text-lg">{monthName(month)}</p>
        <button type="button" className="icon-btn disabled:invisible" aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={20} /></button>
      </div>
      <div className="grid grid-cols-7 text-center text-xs font-semibold text-muted" aria-hidden>{WEEKDAYS.map((d) => <span key={d} className="py-1">{d}</span>)}</div>
      <div ref={grid} role="group" aria-label={monthName(month)} className="grid grid-cols-7 justify-items-center gap-y-0.5" onKeyDown={onKey}>
        {monthGrid(month).flat().map((day, i) => day ? (
          <button key={day} type="button" aria-label={longDate(day)} aria-pressed={day === value.date} aria-current={day === today ? 'date' : undefined}
            disabled={day > today} tabIndex={day === tabStop ? 0 : -1} onClick={() => pick(day)}
            className={`flex h-10 w-full max-w-11 items-center justify-center rounded-xl tabular-nums disabled:opacity-35 ${day === value.date ? 'bg-leaf font-semibold text-white' : `enabled:hover:bg-mint ${day === today ? 'font-semibold text-leaf ring-1 ring-leaf ring-inset' : ''}`}`}>
            {Number(day.slice(8))}
          </button>
        ) : <span key={i} />)}
      </div>
      <div className="mt-3 flex items-center justify-center gap-2 border-t border-line pt-3">
        <TimePart label="Hour" value={hour} min={1} max={12} onChange={(h) => setClock({ hour: h })} />
        <span className="font-display text-2xl font-semibold" aria-hidden>:</span>
        <TimePart label="Minute" value={minute} min={0} max={59} onChange={(m) => setClock({ minute: m })} />
        <div role="group" aria-label="AM or PM" className="ml-2 flex flex-col gap-1">
          {[false, true].map((p) => (
            <button key={String(p)} type="button" aria-pressed={p === pm} onClick={() => setClock({ pm: p })}
              className={`min-h-11 rounded-xl px-4 font-semibold ${p === pm ? 'bg-leaf text-white' : 'border border-line bg-white hover:border-leaf'}`}>{p ? 'PM' : 'AM'}</button>
          ))}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" className="btn-quiet" onClick={() => { const now = rightNow(); setMonth(now.date.slice(0, 7)); onChange(now) }}>Now</button>
        <button type="button" className="btn" onClick={onDone}>Done</button>
      </div>
    </div>
  )
}

function TimePart({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const [typed, setTyped] = useState<string>()
  const step = (by: number) => { setTyped(undefined); onChange(value + by > max ? min : value + by < min ? max : value + by) }
  function type(text: string) {
    // Typing 9 into 04 means 9, not 49.
    let digits = text.replace(/\D/g, '').slice(-2)
    if (Number(digits) > max) digits = digits.slice(-1)
    setTyped(digits)
    if (digits && Number(digits) >= min) onChange(Number(digits))
  }
  return (
    <div className="flex flex-col items-center">
      <button type="button" className="icon-btn h-9!" aria-label={`${label} up`} onClick={() => step(1)}><ChevronUp size={20} /></button>
      <input aria-label={label} inputMode="numeric" autoComplete="off" value={typed ?? String(value).padStart(2, '0')}
        onChange={(e) => type(e.target.value)} onFocus={(e) => e.target.select()} onBlur={() => setTyped(undefined)}
        onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); step(e.key === 'ArrowUp' ? 1 : -1) } }}
        className="field w-16! text-center font-display text-2xl! font-semibold tabular-nums" />
      <button type="button" className="icon-btn h-9!" aria-label={`${label} down`} onClick={() => step(-1)}><ChevronDown size={20} /></button>
    </div>
  )
}
