import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../test/harness'
import { Expenses } from './Expenses'

describe('Expenses', () => {
  it('shows the add-expense entry point', () => {
    renderWithProviders(<Expenses />)
    expect(screen.getByRole('button', { name: 'Add expense' })).toBeInTheDocument()
  })

  it('adds an expense through the modal', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Expenses />)

    await user.click(screen.getByRole('button', { name: 'Add expense' }))

    // Two "Add expense" buttons once the modal is open: the page header and the modal footer.
    const dialog = await screen.findByRole('dialog')
    await user.type(screen.getByPlaceholderText('Who was paid?'), 'Test Vendor Co')
    const amount = screen.getAllByRole('spinbutton')[0]!
    await user.clear(amount)
    await user.type(amount, '42.50')
    await user.click(within(dialog).getByRole('button', { name: 'Add expense' }))

    // The new vendor appears in the table after saving.
    expect(await screen.findByText('Test Vendor Co')).toBeInTheDocument()
  })

  it('filters by search text', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Expenses />)
    const search = screen.getByLabelText('Search expenses')
    await user.type(search, 'zzz-no-match-zzz')
    expect(screen.getByText('No expenses found')).toBeInTheDocument()
  })
})
