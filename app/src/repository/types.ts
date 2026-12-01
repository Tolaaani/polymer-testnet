import type { AppState } from '../types'

/**
 * Persistence boundary for app state. The UI only ever talks to this interface,
 * so a future server-side store can replace localStorage without touching views.
 */
export interface LedgerRepository {
  load(): AppState | null
  save(state: AppState): void
  reset(): void
}
