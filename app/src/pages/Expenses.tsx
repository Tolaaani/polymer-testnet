import { useMemo, useState } from 'react'
import { PageHeader, Modal, EmptyState, Field, SortHeader, sortRows, type SortDir } from '../components/ui'
import { useLedger } from '../store/StoreProvider'
import { formatUSD } from '../lib/format'
import { formatDate } from '../lib/dates'
import { isoToday } from '../lib/dates'
import type { Expense } from '../types'

const CATEGORY_COLORS = ['#3382f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f59e0b', '#22c55e', '#ef4444', '#06b6d4']

interface ExpenseDraft {
  date: string
  categoryId: string
  vendor: string
  note: string
  amount: number
}

export function Expenses() {
  const { state, dispatch } = useLedger()
  const [text, setText] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [sortKey, setSortKey] = useState<string | null>('date')
  const [sortDir, setSortDir] = useState<SortDir>('desc')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Expense | null>(null)
  const [categoriesOpen, setCategoriesOpen] = useState(false)

  const categoryById = useMemo(
    () => new Map(state.expenseCategories.map((c) => [c.id, c])),
    [state.expenseCategories],
  )

  const filtered = useMemo(() => {
    const needle = text.trim().toLowerCase()
    const rows = state.expenses
      .filter((e) => (categoryFilter === 'all' ? true : e.categoryId === categoryFilter))
      .filter((e) =>
        needle
          ? e.vendor.toLowerCase().includes(needle) || e.note.toLowerCase().includes(needle)
          : true,
      )
    return sortRows(rows, sortKey as keyof Expense | null, sortDir)
  }, [state.expenses, text, categoryFilter, sortKey, sortDir])

  const total = useMemo(() => filtered.reduce((sum, e) => sum + e.amount, 0), [filtered])

  const onSort = (column: string) => {
    if (sortKey === column) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortKey(column)
      setSortDir('asc')
    }
  }

  return (
    <div>
      <PageHeader
        title="Expenses"
        subtitle={`${filtered.length} expenses · ${formatUSD(total)} in view`}
        actions={
          <>
            <button type="button" className="btn-ghost" onClick={() => setCategoriesOpen(true)}>
              Manage categories
            </button>
            <button type="button" className="btn-primary" onClick={() => { setEditing(null); setModalOpen(true) }}>
              Add expense
            </button>
          </>
        }
      />

      <div className="card mb-4 flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
        <input
          type="search"
          className="input sm:max-w-xs"
          placeholder="Search vendor or note…"
          aria-label="Search expenses"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <select
          className="input sm:w-56"
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="all">All categories</option>
          {state.expenseCategories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[680px]">
          <thead className="border-b border-slate-200 dark:border-slate-800">
            <tr>
              <SortHeader label="Date" column="date" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <SortHeader label="Vendor" column="vendor" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <SortHeader label="Category" column="categoryId" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <th scope="col" className="table-head">Note</th>
              <SortHeader label="Amount" column="amount" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
              <th scope="col" className="table-head text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((expense) => (
              <tr key={expense.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="table-cell whitespace-nowrap">{formatDate(expense.date)}</td>
                <td className="table-cell">{expense.vendor}</td>
                <td className="table-cell">
                  <span className="badge" style={{ background: `${categoryById.get(expense.categoryId)?.color ?? '#64748b'}22`, color: categoryById.get(expense.categoryId)?.color }}>
                    {categoryById.get(expense.categoryId)?.name ?? 'Uncategorized'}
                  </span>
                </td>
                <td className="table-cell max-w-xs truncate text-slate-500 dark:text-slate-400">{expense.note}</td>
                <td className="table-cell font-medium">{formatUSD(expense.amount)}</td>
                <td className="table-cell text-right">
                  <button
                    type="button"
                    className="btn-ghost px-2 py-1 text-xs"
                    onClick={() => { setEditing(expense); setModalOpen(true) }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn-danger px-2 py-1 text-xs"
                    onClick={() => dispatch({ type: 'DELETE_EXPENSE', expenseId: expense.id })}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <EmptyState
            title="No expenses found"
            hint="Adjust the filters, or record your first expense to start tracking costs."
            action={
              <button type="button" className="btn-primary" onClick={() => { setEditing(null); setModalOpen(true) }}>
                Add expense
              </button>
            }
          />
        )}
      </div>

      {modalOpen && (
        <ExpenseModal
          key={editing?.id ?? 'new'}
          expense={editing}
          categories={state.expenseCategories}
          onClose={() => setModalOpen(false)}
          onSave={(draft) => {
            if (editing) dispatch({ type: 'UPDATE_EXPENSE', expenseId: editing.id, expense: draft })
            else dispatch({ type: 'ADD_EXPENSE', expense: draft })
            setModalOpen(false)
          }}
        />
      )}

      {categoriesOpen && (
        <CategoriesModal categories={state.expenseCategories} dispatch={dispatch} onClose={() => setCategoriesOpen(false)} />
      )}
    </div>
  )
}

function ExpenseModal({
  expense,
  categories,
  onClose,
  onSave,
}: {
  expense: Expense | null
  categories: { id: string; name: string; color: string }[]
  onClose: () => void
  onSave: (draft: ExpenseDraft) => void
}) {
  const [date, setDate] = useState(expense?.date ?? isoToday())
  const [categoryId, setCategoryId] = useState(expense?.categoryId ?? categories[0]?.id ?? '')
  const [vendor, setVendor] = useState(expense?.vendor ?? '')
  const [note, setNote] = useState(expense?.note ?? '')
  const [amountRaw, setAmountRaw] = useState(String(expense?.amount ?? ''))
  const [error, setError] = useState('')

  const save = () => {
    const amount = Number(amountRaw)
    if (!vendor.trim()) {
      setError('Vendor is required.')
      return
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter an amount greater than zero.')
      return
    }
    setError('')
    onSave({ date, categoryId, vendor: vendor.trim(), note: note.trim(), amount })
  }

  return (
    <Modal title={expense ? 'Edit expense' : 'Add expense'} open onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Amount ($)">
            <input type="number" min={0} step="0.01" className="input" value={amountRaw} onChange={(e) => setAmountRaw(e.target.value)} />
          </Field>
        </div>
        <Field label="Category">
          <select className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Vendor">
          <input className="input" value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="Who was paid?" />
        </Field>
        <Field label="Note">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was it for?" />
        </Field>
        {error && <p className="text-sm text-red-600 dark:text-red-400" role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary" onClick={save}>
            {expense ? 'Save changes' : 'Add expense'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

function CategoriesModal({
  categories,
  dispatch,
  onClose,
}: {
  categories: { id: string; name: string; color: string }[]
  dispatch: (action: { type: 'ADD_CATEGORY'; name: string; color: string } | { type: 'UPDATE_CATEGORY'; categoryId: string; name?: string; color?: string } | { type: 'DELETE_CATEGORY'; categoryId: string }) => void
  onClose: () => void
}) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(CATEGORY_COLORS[0]!)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')

  return (
    <Modal title="Expense categories" open onClose={onClose}>
      <div className="flex flex-col gap-4">
        <ul className="flex flex-col gap-2">
          {categories.map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              {editingId === c.id ? (
                <>
                  <input className="input" value={editName} onChange={(e) => setEditName(e.target.value)} aria-label="Category name" />
                  <button
                    type="button"
                    className="btn-primary px-2 py-1 text-xs"
                    onClick={() => {
                      if (editName.trim()) {
                        dispatch({ type: 'UPDATE_CATEGORY', categoryId: c.id, name: editName.trim() })
                      }
                      setEditingId(null)
                    }}
                  >
                    Save
                  </button>
                </>
              ) : (
                <>
                  <span className="inline-block h-4 w-4 shrink-0 rounded-full" style={{ background: c.color }} />
                  <span className="flex-1 text-sm">{c.name}</span>
                  {categories.length > 1 && (
                    <button
                      type="button"
                      className="btn-ghost px-2 py-1 text-xs"
                      onClick={() => { setEditingId(c.id); setEditName(c.name) }}
                    >
                      Rename
                    </button>
                  )}
                  {categories.length > 1 && (
                    <button
                      type="button"
                      className="btn-danger px-2 py-1 text-xs"
                      onClick={() => dispatch({ type: 'DELETE_CATEGORY', categoryId: c.id })}
                      title="Expenses in this category move to another category"
                    >
                      Delete
                    </button>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>

        <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
          <span className="label">New category</span>
          <div className="flex items-center gap-2">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Category name" aria-label="New category name" />
            <input
              type="color"
              className="h-9 w-12 rounded border border-slate-300 bg-transparent dark:border-slate-700"
              aria-label="Category color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
            <button
              type="button"
              className="btn-primary"
              disabled={!name.trim()}
              title={name.trim() ? undefined : 'Enter a name first'}
              onClick={() => {
                dispatch({ type: 'ADD_CATEGORY', name: name.trim(), color })
                setName('')
              }}
            >
              Add
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
