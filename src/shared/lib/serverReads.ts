import { json } from './http'

/** Whether the server can use Google to read files. False when it can't say; everything else still works. */
export const serverReads = () => json<{ on: boolean }>('GET', '/ai').then((r) => r.on, () => false)
