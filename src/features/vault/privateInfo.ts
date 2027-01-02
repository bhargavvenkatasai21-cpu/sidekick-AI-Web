/** Looks for private details before a file is shared. The same rules as PrivateInfo.java in the backend. */
const CHECKS: [string, RegExp][] = [
  ['a phone number', /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/],
  ['an Aadhaar-style number', /(?<!\d)\d{4}[\s-]\d{4}[\s-]\d{4}(?!\d)/],
  ['a PAN number', /\b[A-Z]{5}\d{4}[A-Z]\b/],
]
export const TEXT_CHECK_BYTES = 2 * 1024 * 1024

export function privateInfo(text: string) {
  const found = CHECKS.filter(([, pattern]) => pattern.test(text)).map(([name]) => name)
  return found.length ? `This file may contain ${found.join(' and ')}.` : null
}
