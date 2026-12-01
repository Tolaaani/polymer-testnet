/**
 * Client-side CSV export with proper escaping and USD amounts.
 */

export interface CsvColumn<T> {
  header: string
  value: (row: T) => string
}

/** Escape one CSV field: quotes doubled, the whole field wrapped when needed. */
export function escapeCsvField(field: string): string {
  if (/[",\n\r]/.test(field)) {
    return `"${field.replace(/"/g, '""')}"`
  }
  return field
}

/** Build a CSV document from rows and column definitions. */
export function buildCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const header = columns.map((c) => escapeCsvField(c.header)).join(',')
  const lines = rows.map((row) =>
    columns.map((c) => escapeCsvField(c.value(row))).join(','),
  )
  return [header, ...lines].join('\r\n')
}

export interface TransactionCsvRow {
  date: string
  type: string
  label: string
  category: string
  amount: number
  status: string
}

/** Columns for the transaction export; amounts are USD strings. */
export const transactionCsvColumns: CsvColumn<TransactionCsvRow>[] = [
  { header: 'Date', value: (r) => r.date },
  { header: 'Type', value: (r) => r.type },
  { header: 'Description', value: (r) => r.label },
  { header: 'Category', value: (r) => r.category },
  { header: 'Amount (USD)', value: (r) => r.amount.toFixed(2) },
  { header: 'Status', value: (r) => r.status },
]

/** Trigger a browser download of a CSV document. */
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
