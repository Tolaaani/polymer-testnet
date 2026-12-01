import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react'
import type { AppState } from '../types'
import { reducer, type Action } from './store'
import { SeededRepository, MemoryRepository } from '../repository/localStorage'
import type { LedgerRepository } from '../repository/types'

interface StoreValue {
  state: AppState
  dispatch: (action: Action) => void
}

const StoreContext = createContext<StoreValue | null>(null)

let repository: LedgerRepository = new SeededRepository()

/** Swap the persistence backend (tests inject a MemoryRepository). */
export function setRepository(repo: LedgerRepository): void {
  repository = repo
}

function bootstrapState(): AppState {
  return repository.load() ?? { customers: [], inventory: [], sales: [], expenseCategories: [], expenses: [], debts: [] }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, bootstrapState)

  useEffect(() => {
    repository.save(state)
  }, [state])

  const value = useMemo(() => ({ state, dispatch }), [state])
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

/** Access the ledger store; throws outside the provider. */
export function useLedger(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useLedger must be used within StoreProvider')
  return ctx
}

export { MemoryRepository }
