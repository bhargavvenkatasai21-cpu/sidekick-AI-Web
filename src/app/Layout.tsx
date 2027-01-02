import { FolderLock, House, LogOut, Menu, Mic, PanelLeftClose, PanelLeftOpen, Plane, ReceiptIndianRupee, UserRound, UsersRound, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import type { User } from '@/shared/types'
import { badgeText, useWaiting, WaitingContext } from '@/features/notifications/waiting'
import { useOffline } from '@/shared/lib/useOffline'
import Logo from './Logo'

const links = [
  { to: '/', label: 'Home', icon: House },
  { to: '/expenses', label: 'Expenses', icon: ReceiptIndianRupee },
  { to: '/trips', label: 'Trips', icon: Plane, counts: 'trips' as const },
  { to: '/vault', label: 'Vault', icon: FolderLock },
  // On phones the bar at the bottom holds the links above. These are under More.
  { to: '/interview', label: 'Interview', icon: Mic, more: true },
  { to: '/friends', label: 'Friends', icon: UsersRound, counts: 'friends' as const, more: true },
]
const moreLinks = [...links.filter((l) => l.more), { to: '/profile', label: 'Your profile', icon: UserRound, counts: undefined }]
const MENU = 'sidekick-menu'

export default function Layout({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [wide, setWide] = useState(() => localStorage.getItem(MENU) !== 'closed')
  const counts = useWaiting()
  const offline = useOffline()
  const { pathname } = useLocation()
  const underMore = moreLinks.some((l) => pathname.startsWith(l.to))
  const drawer = useRef<HTMLDialogElement>(null)
  const close = () => drawer.current?.close()

  function toggle() {
    if (wide) localStorage.setItem(MENU, 'closed')
    else localStorage.removeItem(MENU)
    setWide(!wide)
  }
  const label = wide ? 'Close menu' : 'Open menu'
  return (
    <div className={`min-h-dvh md:grid md:transition-[grid-template-columns] md:duration-200 md:ease-out motion-reduce:transition-none ${wide ? 'md:grid-cols-[15rem_1fr]' : 'md:grid-cols-[4.75rem_1fr]'}`}>
      <header className={`flex items-center justify-between px-4 pt-4 md:sticky md:top-0 md:z-20 md:h-dvh md:min-w-0 md:flex-col md:items-stretch md:border-r md:border-line md:bg-white md:py-5 ${wide ? 'md:px-5' : 'md:px-3.5'}`}>
        <div className={`flex items-center justify-between gap-1 ${wide ? '' : 'md:flex-col md:gap-3'}`}>
          <Logo small={!wide} />
          <button className="icon-btn group relative max-md:hidden" aria-label={label} aria-expanded={wide} aria-controls="main-menu" onClick={toggle}>
            {wide ? <PanelLeftClose size={20} /> : <PanelLeftOpen size={20} />}<Tip text={label} />
          </button>
        </div>
        <nav id="main-menu" aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-white px-2 pb-[env(safe-area-inset-bottom)] md:static md:mt-6 md:flex-1 md:flex-col md:gap-1 md:border-0 md:p-0">
          {links.map(({ to, label, icon: Icon, counts: kind, more }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) =>
              `group relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold md:min-h-11 md:flex-none md:flex-row md:gap-3 md:px-3 md:text-base ${wide ? 'md:justify-start' : ''} ${more ? 'max-md:hidden' : ''} ${isActive ? 'text-leaf md:bg-mint' : 'text-muted hover:text-ink md:hover:bg-paper'}`}>
              <span className="relative shrink-0"><Icon size={20} aria-hidden /><Badge n={kind && counts.waiting?.[kind]} place={`absolute -top-2.5 left-3.5 ring-2 ring-white ${wide ? 'md:hidden' : ''}`} /></span><span className={wide ? '' : 'md:sr-only'}>{label}</span>{wide && <Badge n={kind && counts.waiting?.[kind]} place="ml-auto max-md:hidden" />}<Spoken n={kind && counts.waiting?.[kind]} />{!wide && <Tip text={label} />}
            </NavLink>
          ))}
          <button aria-haspopup="dialog" onClick={() => drawer.current?.showModal()} className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold md:hidden ${underMore ? 'text-leaf' : 'text-muted'}`}>
            <span className="relative shrink-0"><Menu size={20} aria-hidden /><Badge n={counts.waiting?.friends} place="absolute -top-2.5 left-3.5 ring-2 ring-white" /></span>More<Spoken n={counts.waiting?.friends} />
          </button>
        </nav>
        <div className={`flex items-center max-md:hidden md:border-t md:border-line md:pt-3 ${wide ? '' : 'flex-col'}`}>
          {wide && <span className="min-w-0 flex-1 truncate text-sm text-muted">{user.email}</span>}
          <Link to="/profile" className="icon-btn group relative" aria-label="Your profile"><UserRound size={20} /><Tip text="Your profile" above={wide} /></Link>
          <button className="icon-btn group relative" aria-label="Log out" onClick={onLogout}><LogOut size={20} /><Tip text="Log out" above={wide} /></button>
        </div>
      </header>

      {/* More, on phones. A tap beside it lands on the dialog itself, which closes it. */}
      <dialog ref={drawer} aria-label="More" className="drawer" onClick={(e) => { if (e.target === e.currentTarget) close() }}>
        <div className="flex min-h-full flex-col p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="min-w-0"><p className="truncate font-display text-lg font-semibold">{user.name}</p><p className="truncate text-sm text-muted">{user.email}</p></div>
            <button className="icon-btn" aria-label="Close menu" onClick={close}><X size={24} /></button>
          </div>
          <nav aria-label="More" className="space-y-1 border-t border-line pt-3">
            {moreLinks.map(({ to, label, icon: Icon, counts: kind }) => (
              <NavLink key={to} to={to} onClick={close} className={({ isActive }) =>
                `flex min-h-12 items-center gap-3 rounded-xl px-3 font-semibold ${isActive ? 'bg-mint text-leaf' : 'text-ink'}`}><Icon size={20} aria-hidden />{label}<Badge n={kind && counts.waiting?.[kind]} place="ml-auto" /><Spoken n={kind && counts.waiting?.[kind]} /></NavLink>
            ))}
          </nav>
          <button className="btn-quiet mt-auto w-full" onClick={onLogout}><LogOut size={18} />Log out</button>
        </div>
      </dialog>

      <main className="mx-auto w-full max-w-5xl min-w-0 px-4 pt-5 pb-24 md:px-8 md:py-9">
        {offline && <p role="status" className="mb-4 rounded-2xl bg-sun p-3 font-medium">Your internet is off. Files in your vault still open, but saving and sharing online have to wait.</p>}
        <WaitingContext value={counts}><Outlet /></WaitingContext>
      </main>
    </div>
  )
}

/** A count: on the corner of an icon, or at the end of a row that has room. Spoken says it to screen readers, after the link's name. */
const Badge = ({ n, place }: { n?: number; place: string }) => !!n && <span aria-hidden className={`flex h-5 min-w-5 items-center justify-center rounded-full bg-sun px-1 text-xs leading-none font-bold text-ink ${place}`}>{badgeText(n)}</span>
const Spoken = ({ n }: { n?: number }) => !!n && <span className="sr-only">, {n} waiting</span>

/** Names an icon on hover or keyboard focus. Screen readers use the button's own label. */
function Tip({ text, above }: { text: string; above?: boolean }) {
  return (
    <span aria-hidden className={`pointer-events-none absolute z-30 hidden rounded-lg bg-ink px-2.5 py-1.5 text-sm font-semibold whitespace-nowrap text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 md:block ${above ? 'right-0 bottom-full mb-1' : 'left-full ml-2'}`}>{text}</span>
  )
}
