import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHeader, EmptyState, StatusBadge, SortHeader, sortRows, type SortDir } from '../components/ui'
import { useLedger } from '../store/StoreProvider'
import { toTransactions } from '../store/selectors'
import { formatUSD } from '../lib/format'
import { formatDate } from '../lib/dates'
import { buildCsv, downloadCsv, transactionCsvColumns } from '../lib/csv'
import type { Transaction } from '../types'

type TypeFilter = 'all' | 'sale' | 'expense'

export function Search() {
  const { state } = useLedger()
  const [params] = useSearchParams()
  const query = params.get('q') ?? ''
  const [type, setType] = useState<TypeFilter>('all')
  const [category, setCategory] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [sortKey, setSortKey] = useState<string | null>('date')
  const [sortDir, setSortDir] = useState<SortDir>('desc')

  const all = useMemo(() => toTransactions(state), [state])

  const categories = useMemo(
    () => [...new Set(all.map((t) => t.category).filter((c) => !c.includes('×')))],
    [all],
  )

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const rows = all
      .filter((t) => (type === 'all' ? true : t.type === type))
      .filter((t) => (category === 'all' ? true : t.category === category))
      .filter((t) => (from ? t.date >= from : true))
      .filter((t) => (to ? t.date <= to : true))
      .filter((t) =>
        needle
          ? t.label.toLowerCase().includes(needle) || t.category.toLowerCase().includes(needle)
          : true,
      )
    return sortRows(rows, sortKey as keyof Transaction | null, sortDir)
  }, [all, query, type, category, from, to, sortKey, sortDir])

  const onSort = (column: string) => {
    if (sortKey === column) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortKey(column)
      setSortDir('asc')
    }
  }

  const exportCsv = () => {
    const csv = buildCsv(
      filtered.map((t) => ({
        date: t.date,
        type: t.type,
        label: t.label,
        category: t.category,
        amount: t.amount,
        status: t.status,
      })),
      transactionCsvColumns,
    )
    downloadCsv(`pocketledger-transactions-${new Date().toISOString().slice(0, 10)}.csv`, csv)
  }

  return (
    <div>
      <PageHeader
        title={query ? `Search: “${query}”` : 'All transactions'}
        subtitle={`${filtered.length} results`}
        actions={
          <button type="button" className="btn-primary" onClick={exportCsv} disabled={filtered.length === 0}>
            Export CSV
          </button>
        }
      />

      <div className="card mb-4 flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
        <select
          className="input sm:w-40"
          aria-label="Filter by type"
          value={type}
          onChange={(e) => setType(e.target.value as TypeFilter)}
        >
          <option value="all">All types</option>
          <option value="sale">Sales</option>
          <option value="expense">Expenses</option>
        </select>
        <select
          className="input sm:w-52"
          aria-label="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <input type="date" className="input sm:w-40" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" className="input sm:w-40" aria-label="To date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px]">
          <thead className="border-b border-slate-200 dark:border-slate-800">
            <tr>
              <SortHeader label="Date" column="date" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <SortHeader label="Type" column="type" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <SortHeader label="Description" column="label" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <SortHeader label="Category" column="category" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <SortHeader label="Amount" column="amount" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <th scope="col" className="table-head">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((t) => (
              <tr key={`${t.type}-${t.id}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="table-cell whitespace-nowrap">{formatDate(t.date)}</td>
                <td className="table-cell capitalize">{t.type}</td>
                <td className="table-cell">{t.label}</td>
                <td className="table-cell max-w-xs truncate text-slate-500 dark:text-slate-400">{t.category}</td>
                <td className={`table-cell font-medium ${t.amount >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                  {formatUSD(t.amount)}
                </td>
                <td className="table-cell"><StatusBadge status={t.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <EmptyState
            title="No matching transactions"
            hint="Widen the date range or clear some filters to see more results."
          />
        )}
      </div>
    </div>
  )
}
