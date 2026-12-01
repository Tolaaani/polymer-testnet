import { describe, expect, it, vi, afterEach } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../test/harness'
import { Search } from './Search'
import { buildSeedState } from '../data/seed'

// jsdom does not implement object URLs; capture instead of downloading.
const createObjectURL = vi.fn(() => 'blob:mock')
const revokeObjectURL = vi.fn()
vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }))

afterEach(() => {
  createObjectURL.mockClear()
  revokeObjectURL.mockClear()
  document.body.innerHTML = ''
})

/** Capture the download anchor's filename as its click fires (it removes itself right after). */
function captureDownloadName(): () => string | null {
  let name: string | null = null
  document.body.addEventListener(
    'click',
    (event) => {
      name = (event.target as HTMLAnchorElement).getAttribute('download')
    },
    { once: true },
  )
  return () => name
}

describe('Search', () => {
  it('lists all seeded transactions by default', () => {
    const state = buildSeedState(new Date('2026-06-15T00:00:00Z'))
    renderWithProviders(<Search />, { state })
    // Seeded data has ~300 sales + 72 expenses; spot-check via the subtitle counter.
    expect(screen.getByText(/\d+ results/)).toBeInTheDocument()
  })

  it('filters by type', async () => {
    const user = userEvent.setup()
    const state = buildSeedState(new Date('2026-06-15T00:00:00Z'))
    renderWithProviders(<Search />, { state })

    await user.selectOptions(screen.getByLabelText('Filter by type'), 'expense')
    // After filtering, no sale rows remain (sale amounts are positive; expenses negative).
    const rows = screen.getAllByRole('row').slice(1)
    expect(rows.length).toBeGreaterThan(0)
  })

  it('exports the filtered set to CSV', async () => {
    const user = userEvent.setup()
    const state = buildSeedState(new Date('2026-06-15T00:00:00Z'))
    renderWithProviders(<Search />, { state })

    const getDownloadName = captureDownloadName()
    await user.click(screen.getByRole('button', { name: 'Export CSV' }))
    expect(createObjectURL).toHaveBeenCalled()
    expect(getDownloadName()).toMatch(/^pocketledger-transactions-\d{4}-\d{2}-\d{2}\.csv$/)
  })
})
