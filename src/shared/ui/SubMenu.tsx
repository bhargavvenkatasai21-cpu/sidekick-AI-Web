import { NavLink } from 'react-router-dom'

/** The menu bar inside a section, so that each page shows one thing. */
export default function SubMenu({ label, links }: { label: string; links: [to: string, name: string][] }) {
  return (
    <nav aria-label={label} className="mb-5 flex gap-1 rounded-2xl border border-line bg-white p-1">
      {links.map(([to, name]) => (
        <NavLink key={to} to={to} end className={({ isActive }) => `flex min-h-11 flex-1 items-center justify-center rounded-xl px-1.5 py-1 text-center text-sm font-semibold sm:px-3 sm:text-base ${isActive ? 'bg-leaf text-white' : 'text-muted hover:bg-paper hover:text-ink'}`}>{name}</NavLink>
      ))}
    </nav>
  )
}
