import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { disk } from './fakeDevice'

vi.mock('@/features/vault/deviceFiles', () => import('./fakeDevice'))

// A busy PC can need more than the usual 1 second.
configure({ asyncUtilTimeout: 5_000 })

// The simulated browser has no <dialog> methods or object URLs.
HTMLDialogElement.prototype.showModal = function () { this.open = true }
HTMLDialogElement.prototype.close = function () { this.open = false }
URL.createObjectURL = () => 'blob:test'
URL.revokeObjectURL = () => {}

afterEach(() => { cleanup(); localStorage.clear(); disk.clear(); vi.useRealTimers() })
