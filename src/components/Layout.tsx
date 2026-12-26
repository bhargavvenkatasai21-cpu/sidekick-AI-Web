import { FolderLock, House, LogOut, Mic, ReceiptIndianRupee } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import type { User } from '../lib/types'
import Logo from './Logo'

const links = [
  { to: '/', label: 'Home', icon: House },
  { to: '/expenses', label: 'Expenses', icon: ReceiptIndianRupee },
  { to: '/vault', label: 'Vault', icon: FolderLock },
  { to: '/interview', label: 'Interview', icon: Mic },
]

export default function Layout({ user, onLogout }: { user: User; onLogout: () => void }) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <header className="flex items-center justify-between px-4 pt-4 md:sticky md:top-0 md:h-dvh md:flex-col md:items-stretch md:border-r md:border-line md:bg-white md:p-5">
        <Logo />
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-white px-2 pb-[env(safe-area-inset-bottom)] md:static md:mt-8 md:flex-1 md:flex-col md:gap-1 md:border-0 md:p-0">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) =>
              `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold md:min-h-11 md:flex-none md:flex-row md:justify-start md:gap-3 md:px-3 md:text-base ${isActive ? 'text-leaf md:bg-mint' : 'text-muted hover:text-ink'}`}>
              <Icon size={20} aria-hidden />{label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2 md:justify-between md:border-t md:border-line md:pt-3">
          <span className="hidden min-w-0 truncate text-sm text-muted md:block">{user.email}</span>
          <button className="icon-btn" aria-label="Log out" title="Log out" onClick={onLogout}><LogOut size={20} /></button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-4 pt-5 pb-24 md:px-8 md:py-9">
        <Outlet />
      </main>
    </div>
  )
}
