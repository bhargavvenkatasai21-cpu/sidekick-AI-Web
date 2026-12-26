import { APP_NAME } from '../config'

export default function Logo() {
  return (
    <span className="flex items-center gap-2.5 font-display text-xl font-semibold">
      <img src="/favicon.svg" alt="" className="size-8" />{APP_NAME}
    </span>
  )
}
