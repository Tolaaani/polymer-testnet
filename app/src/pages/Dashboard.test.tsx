import { describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { totalOutstanding } from '../store/selectors'
import { formatUSD } from '../lib/format'
import { renderWithProviders, seedState } from '../test/harness'
import { Dashboard } from './Dashboard'

describe('Dashboard', () => {
  it('renders the four headline cards with USD figures', () => {
    renderWithProviders(<Dashboard />)
    expect(screen.getByText('Total Revenue')).toBeInTheDocument()
    expect(screen.getByText('Total Expenses')).toBeInTheDocument()
    expect(screen.getByText('Net Profit')).toBeInTheDocument()
    expect(screen.getByText('Outstanding Payments')).toBeInTheDocument()
    // Seeded data guarantees non-zero aggregates on first load.
    expect(screen.getAllByText(/[$]/).length).toBeGreaterThan(0)
  })

  it('reconciles the Outstanding Payments card with the open-debt total', () => {
    const state = seedState()
    renderWithProviders(<Dashboard />, { state })
    const expected = formatUSD(totalOutstanding(state.debts))
    expect(screen.getByText(expected)).toBeInTheDocument()
  })

  it('switches the period window on the period selector', () => {
    renderWithProviders(<Dashboard />)
    // fireEvent: user-event's async loop can stall on Recharts animation timers.
    fireEvent.click(screen.getByRole('tab', { name: 'All time' }))
    // The label now appears both as the active tab and in the page subtitle.
    expect(screen.getAllByText('All time').length).toBeGreaterThanOrEqual(2)
  })
})
