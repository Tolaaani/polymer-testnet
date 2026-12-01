import { useMemo, useState } from 'react'
import { PageHeader, Modal, EmptyState, StatusBadge, Field, SortHeader, sortRows, type SortDir } from '../components/ui'
import { useLedger } from '../store/StoreProvider'
import { saleTotal, type SaleDraft } from '../store/store'
import { customerName } from '../store/selectors'
import { formatUSD } from '../lib/format'
import { formatDate } from '../lib/dates'
import { isoToday } from '../lib/dates'
import type { Sale, SaleLineItem, SaleStatus } from '../types'

interface Filters {
  text: string
  status: 'all' | SaleStatus
  from: string
  to: string
}

const EMPTY_FILTERS: Filters = { text: '', status: 'all', from: '', to: '' }

export function Sales() {
  const { state, dispatch } = useLedger()
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [sortKey, setSortKey] = useState<string | null>('date')
  const [sortDir, setSortDir] = useState<SortDir>('desc')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Sale | null>(null)

  const filtered = useMemo(() => {
    const text = filters.text.trim().toLowerCase()
    const rows = state.sales
      .filter((s) => !s.voided)
      .filter((s) => (filters.status === 'all' ? true : s.status === filters.status))
      .filter((s) => (filters.from ? s.date >= filters.from : true))
      .filter((s) => (filters.to ? s.date <= filters.to : true))
      .filter((s) => {
        if (!text) return true
        const customer = customerName(state, s.customerId)
        const items = s.items.map((i) => i.name).join(' ')
        return (
          customer.toLowerCase().includes(text) ||
          items.toLowerCase().includes(text) ||
          s.id.toLowerCase().includes(text)
        )
      })
    return sortRows(rows, sortKey as keyof Sale | null, sortDir)
  }, [state, filters, sortKey, sortDir])

  const onSort = (column: string) => {
    if (sortKey === column) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(column)
      setSortDir('asc')
    }
  }

  return (
    <div>
      <PageHeader
        title="Sales"
        subtitle={`${filtered.length} of ${state.sales.filter((s) => !s.voided).length} transactions`}
        actions={
          <button type="button" className="btn-primary" onClick={() => { setEditing(null); setModalOpen(true) }}>
            New sale
          </button>
        }
      />

      <div className="card mb-4 flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
        <input
          type="search"
          className="input sm:max-w-xs"
          placeholder="Search customer or item…"
          aria-label="Search sales"
          value={filters.text}
          onChange={(e) => setFilters({ ...filters, text: e.target.value })}
        />
        <select
          className="input sm:w-40"
          aria-label="Filter by status"
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value as Filters['status'] })}
        >
          <option value="all">All statuses</option>
          <option value="paid">Paid</option>
          <option value="pending">Pending</option>
          <option value="partial">Partial</option>
        </select>
        <input
          type="date"
          className="input sm:w-40"
          aria-label="From date"
          value={filters.from}
          onChange={(e) => setFilters({ ...filters, from: e.target.value })}
        />
        <input
          type="date"
          className="input sm:w-40"
          aria-label="To date"
          value={filters.to}
          onChange={(e) => setFilters({ ...filters, to: e.target.value })}
        />
        {(filters.text || filters.status !== 'all' || filters.from || filters.to) && (
          <button type="button" className="btn-ghost" onClick={() => setFilters(EMPTY_FILTERS)}>
            Clear
          </button>
        )}
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px]">
          <thead className="border-b border-slate-200 dark:border-slate-800">
            <tr>
              <SortHeader label="Date" column="date" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <SortHeader label="Customer" column="customerId" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <th scope="col" className="table-head">Items</th>
              <SortHeader label="Amount" column="total" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <SortHeader label="Status" column="status" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <th scope="col" className="table-head text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((sale) => (
              <tr key={sale.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="table-cell whitespace-nowrap">{formatDate(sale.date)}</td>
                <td className="table-cell">{customerName(state, sale.customerId)}</td>
                <td className="table-cell max-w-xs truncate">
                  {sale.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                </td>
                <td className="table-cell font-medium">{formatUSD(sale.total)}</td>
                <td className="table-cell"><StatusBadge status={sale.status} /></td>
                <td className="table-cell text-right">
                  <button
                    type="button"
                    className="btn-ghost px-2 py-1 text-xs"
                    onClick={() => { setEditing(sale); setModalOpen(true) }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn-danger px-2 py-1 text-xs"
                    onClick={() => dispatch({ type: 'VOID_SALE', saleId: sale.id })}
                  >
                    Void
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <EmptyState
            title="No sales match your filters"
            hint="Try clearing the search box or widening the date range, or record a new sale."
            action={
              <button type="button" className="btn-primary" onClick={() => { setEditing(null); setModalOpen(true) }}>
                New sale
              </button>
            }
          />
        )}
      </div>

      {modalOpen && (
        <SaleModal
          key={editing?.id ?? 'new'}
          sale={editing}
          customers={state.customers.map((c) => ({ id: c.id, name: c.name }))}
          onClose={() => setModalOpen(false)}
          onSave={(draft) => {
            if (editing) dispatch({ type: 'UPDATE_SALE', saleId: editing.id, draft })
            else dispatch({ type: 'ADD_SALE', draft })
            setModalOpen(false)
          }}
        />
      )}
    </div>
  )
}

interface LineDraft {
  itemId: string
  quantity: number
}

function SaleModal({
  sale,
  customers,
  onClose,
  onSave,
}: {
  sale: Sale | null
  customers: Array<{ id: string; name: string }>
  onClose: () => void
  onSave: (draft: SaleDraft) => void
}) {
  const { state } = useLedger()
  const [date, setDate] = useState(sale?.date ?? isoToday())
  const [customerId, setCustomerId] = useState(
    sale?.customerId && sale.customerId !== 'deleted' ? sale.customerId : customers[0]?.id ?? '',
  )
  const [lines, setLines] = useState<LineDraft[]>(
    sale ? sale.items.map((i) => ({ itemId: i.itemId, quantity: i.quantity })) : [{ itemId: state.inventory[0]?.id ?? '', quantity: 1 }],
  )
  const [amountPaidRaw, setAmountPaidRaw] = useState(String(sale?.amountPaid ?? 0))
  const [error, setError] = useState('')

  const draftItems: SaleLineItem[] = lines
    .filter((l) => l.itemId && l.quantity > 0)
    .map((l) => {
      const item = state.inventory.find((i) => i.id === l.itemId)
      return { itemId: l.itemId, name: item?.name ?? 'Unknown item', quantity: l.quantity, unitPrice: item?.price ?? 0 }
    })
  const total = saleTotal(draftItems)
  const amountPaid = Number(amountPaidRaw) || 0

  const save = () => {
    if (draftItems.length === 0) {
      setError('Add at least one line item with a quantity.')
      return
    }
    if (!customerId) {
      setError('Choose a customer for this sale.')
      return
    }
    if (amountPaid < 0) {
      setError('Amount paid cannot be negative.')
      return
    }
    setError('')
    onSave({ date, customerId, items: draftItems, amountPaid })
  }

  return (
    <Modal title={sale ? 'Edit sale' : 'New sale'} open onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Customer">
            <select className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
        </div>

        <div>
          <span className="label">Line items</span>
          <div className="flex flex-col gap-2">
            {lines.map((line, idx) => {
              const item = state.inventory.find((i) => i.id === line.itemId)
              return (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    className="input"
                    aria-label={`Item for line ${idx + 1}`}
                    value={line.itemId}
                    onChange={(e) => {
                      const next = [...lines]
                      next[idx] = { ...line, itemId: e.target.value }
                      setLines(next)
                    }}
                  >
                    {state.inventory.map((i) => (
                      <option key={i.id} value={i.id}>{i.name}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    className="input w-20"
                    aria-label={`Quantity for line ${idx + 1}`}
                    value={line.quantity}
                    onChange={(e) => {
                      const next = [...lines]
                      next[idx] = { ...line, quantity: Math.max(1, Number(e.target.value) || 1) }
                      setLines(next)
                    }}
                  />
                  <span className="w-20 text-right text-sm text-slate-500 dark:text-slate-400">
                    {formatUSD((item?.price ?? 0) * line.quantity)}
                  </span>
                  <button
                    type="button"
                    className="btn-danger px-2 py-1 text-xs"
                    aria-label={`Remove line ${idx + 1}`}
                    onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                    disabled={lines.length === 1}
                  >
                    Remove
                  </button>
                </div>
              )
            })}
            <button
              type="button"
              className="btn-ghost self-start text-xs"
              onClick={() => setLines([...lines, { itemId: state.inventory[0]?.id ?? '', quantity: 1 }])}
            >
              + Add line
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount paid now ($)">
            <input
              type="number"
              min={0}
              step="0.01"
              className="input"
              value={amountPaidRaw}
              onChange={(e) => setAmountPaidRaw(e.target.value)}
            />
          </Field>
          <div>
            <span className="label">Sale total</span>
            <p className="text-lg font-semibold">{formatUSD(total)}</p>
          </div>
        </div>

        {amountPaid < total && (
          <p className="text-xs text-amber-600 dark:text-amber-400">
            A debt of {formatUSD(total - amountPaid)} will be recorded for this customer.
          </p>
        )}
        {error && <p className="text-sm text-red-600 dark:text-red-400" role="alert">{error}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary" onClick={save}>
            {sale ? 'Save changes' : 'Record sale'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
