import { describe, expect, it } from 'vitest'
import { buildCsv, escapeCsvField, transactionCsvColumns, type TransactionCsvRow } from './csv'

describe('escapeCsvField', () => {
  it('leaves plain fields untouched', () => {
    expect(escapeCsvField('2026-01-15')).toBe('2026-01-15')
  })

  it('wraps fields containing commas, quotes or newlines', () => {
    expect(escapeCsvField('Widget, large')).toBe('"Widget, large"')
    expect(escapeCsvField('line1\nline2')).toBe('"line1\nline2"')
  })

  it('doubles embedded quotes', () => {
    expect(escapeCsvField('the "deluxe" kit')).toBe('"the ""deluxe"" kit"')
  })
})

describe('buildCsv', () => {
  it('joins header and rows with CRLF', () => {
    const csv = buildCsv([{ a: 'x', b: 'y' }], [
      { header: 'A', value: (r) => r.a },
      { header: 'B', value: (r) => r.b },
    ])
    expect(csv).toBe('A,B\r\nx,y')
  })

  it('escapes a row value with a comma without corrupting the column count', () => {
    const csv = buildCsv([{ a: 'x,y', b: 'z' }], [
      { header: 'A', value: (r) => r.a },
      { header: 'B', value: (r) => r.b },
    ])
    expect(csv).toBe('A,B\r\n"x,y",z')
  })
})

describe('transactionCsvColumns', () => {
  const row: TransactionCsvRow = {
    date: '2026-03-04',
    type: 'sale',
    label: 'Steel shelf, 2×',
    category: 'Office supplies',
    amount: -1250.5,
    status: 'paid',
  }

  it('renders the documented header row', () => {
    const csv = buildCsv([row], transactionCsvColumns)
    expect(csv.split('\r\n')[0]).toBe(
      'Date,Type,Description,Category,Amount (USD),Status',
    )
  })

  it('formats amounts as fixed two-decimal USD values and escapes labels', () => {
    const csv = buildCsv([row], transactionCsvColumns)
    expect(csv.split('\r\n')[1]).toBe(
      '2026-03-04,sale,"Steel shelf, 2×",Office supplies,-1250.50,paid',
    )
  })
})
