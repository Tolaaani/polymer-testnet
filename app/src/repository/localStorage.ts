import type { AppState } from '../types'
import { buildSeedState } from '../data/seed'
import type { LedgerRepository } from './types'

const STORAGE_KEY = 'pocketledger.state.v1'

/** Repository persisting the full app state as one JSON blob in localStorage. */
export class LocalStorageRepository implements LedgerRepository {
  load(): AppState | null {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (!raw) return null
      const parsed = JSON.parse(raw) as AppState
      if (!isAppState(parsed)) return null
      return parsed
    } catch (error) {
      // Corrupt or unreadable storage: fall back to a fresh seed rather than crash.
      console.error('PocketLedger: failed to read stored state, reseeding.', error)
      return null
    }
  }

  save(state: AppState): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch (error) {
      console.error('PocketLedger: failed to persist state.', error)
    }
  }

  reset(): void {
    window.localStorage.removeItem(STORAGE_KEY)
  }
}

/** In-memory repository for tests. */
export class MemoryRepository implements LedgerRepository {
  constructor(private state: AppState | null = null) {}

  load(): AppState | null {
    return this.state
  }

  save(state: AppState): void {
    this.state = state
  }

  reset(): void {
    this.state = null
  }
}

/** Repository that seeds sample data on first load. */
export class SeededRepository implements LedgerRepository {
  constructor(private inner: LedgerRepository = new LocalStorageRepository()) {}

  load(): AppState | null {
    const existing = this.inner.load()
    if (existing) return existing
    const seeded = buildSeedState()
    this.inner.save(seeded)
    return seeded
  }

  save(state: AppState): void {
    this.inner.save(state)
  }

  reset(): void {
    this.inner.reset()
  }
}

function isAppState(value: unknown): value is AppState {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return (
    Array.isArray(v.customers) &&
    Array.isArray(v.inventory) &&
    Array.isArray(v.sales) &&
    Array.isArray(v.expenseCategories) &&
    Array.isArray(v.expenses) &&
    Array.isArray(v.debts)
  )
}
