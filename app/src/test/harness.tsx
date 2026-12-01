import type { ReactElement, ReactNode } from 'react'
import { render, type RenderOptions } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { StoreProvider, setRepository, MemoryRepository } from '../store/StoreProvider'
import { buildSeedState } from '../data/seed'
import type { AppState } from '../types'

const FIXED_TODAY = new Date('2026-06-15T00:00:00Z')

/** Deterministic seed state for component tests. */
export function seedState(): AppState {
  return buildSeedState(FIXED_TODAY)
}

interface RenderOptionsWithState {
  state?: AppState
  route?: string
}

/** Render a page inside the store provider (memory-backed) and a router. */
export function renderWithProviders(
  ui: ReactElement,
  { state = seedState(), route = '/', ...options }: RenderOptionsWithState & RenderOptions = {},
) {
  setRepository(new MemoryRepository(state))
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[route]}>
      <StoreProvider>{children}</StoreProvider>
    </MemoryRouter>
  )
  return render(ui, { wrapper, ...options })
}
