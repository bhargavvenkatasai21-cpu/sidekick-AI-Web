import { createContext, useContext } from 'react'

export interface AlertOptions {
  title: string
  text?: string
  /** Turns the alert into a question. If run fails, the alert stays open and says why. */
  confirm?: { label: string; run: () => Promise<unknown> }
}
export interface Alerts {
  alert: (options: AlertOptions) => void
  /** A short message that goes away by itself. */
  toast: (text: string) => void
}
export const AlertContext = createContext<Alerts | null>(null)
export function useAlert() {
  const alerts = useContext(AlertContext)
  if (!alerts) throw new Error('useAlert needs an AlertProvider around the app')
  return alerts
}
