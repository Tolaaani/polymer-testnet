import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders, seedState } from '../test/harness'
import { Inventory } from './Inventory'

describe('Inventory', () => {
  it('renders the seeded item list with the add entry point', () => {
    const state = seedState()
    renderWithProviders(<Inventory />, { state })
    expect(screen.getByRole('button', { name: 'Add item' })).toBeInTheDocument()
    expect(screen.getByText('SKU')).toBeInTheDocument()
  })

  it('surfaces a low-stock banner when seeded items are at or below reorder level', () => {
    const state = seedState()
    const lowCount = state.inventory.filter((i) => i.quantity <= i.reorderLevel).length
    expect(lowCount).toBeGreaterThan(0)
    renderWithProviders(<Inventory />, { state })
    expect(screen.getByRole('alert')).toHaveTextContent('at or below reorder level')
  })

  it('restocks a low item via the adjust control, clearing its low badge', async () => {
    const user = userEvent.setup()
    const state = seedState()
    renderWithProviders(<Inventory />, { state })

    const low = state.inventory.find((i) => i.quantity <= i.reorderLevel)!
    const lowBadgesBefore = screen.getAllByText('low').length

    await user.click(screen.getByRole('button', { name: `Restock ${low.name} by 10` }))

    // One fewer low badge, and the item's on-hand count rose by 10.
    expect(screen.getAllByText('low')).toHaveLength(lowBadgesBefore - 1)
    expect(
      screen.getByRole('button', { name: `Restock ${low.name} by 10` }).closest('tr'),
    ).toHaveTextContent(String(low.quantity + 10))
  })

  it('adds an item through the modal', async () => {
    const user = userEvent.setup()
    const state = seedState()
    renderWithProviders(<Inventory />, { state })

    await user.click(screen.getByRole('button', { name: 'Add item' }))
    await user.type(screen.getByLabelText('SKU'), 'SKU-TEST')
    await user.type(screen.getByLabelText('Name'), 'Test Widget')
    await user.click(screen.getByRole('dialog').querySelector('button.btn-primary')!)

    expect(await screen.findByText('Test Widget')).toBeInTheDocument()
  })
})
