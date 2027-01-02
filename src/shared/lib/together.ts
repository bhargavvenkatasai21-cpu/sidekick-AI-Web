/** Waits for several requests at the same time, and keeps their names. */
export async function all<T extends object>(work: T): Promise<{ [K in keyof T]: Awaited<T[K]> }> {
  const names = Object.keys(work) as (keyof T)[]
  const done = await Promise.all(names.map((name) => work[name]))
  return Object.fromEntries(names.map((name, i) => [name, done[i]])) as { [K in keyof T]: Awaited<T[K]> }
}
