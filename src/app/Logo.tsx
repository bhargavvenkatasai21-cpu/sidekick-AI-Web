import { Link } from 'react-router-dom'
import { APP_NAME } from '@/shared/config'

/** Opens Home. Without a login, App.tsx sends Home on to the login page. small hides the name while the side menu is closed. */
export default function Logo({ small }: { small?: boolean }) {
  return (
    <Link to="/" className="flex min-h-11 w-fit items-center gap-2.5 rounded-xl font-display text-xl font-semibold whitespace-nowrap">
      <img src="/favicon.svg" alt="" className="size-8" /><span className={small ? 'md:sr-only' : ''}>{APP_NAME}</span>
    </Link>
  )
}
