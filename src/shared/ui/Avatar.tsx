/** The first letter of a name, in a circle. */
export default function Avatar({ name }: { name: string }) {
  return <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-mint font-display text-lg font-semibold text-leaf uppercase">{[...name.replace(/^@/, '')][0]}</span>
}
