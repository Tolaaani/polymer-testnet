import { useMemo, useState } from 'react'
import { PageHeader, Modal, Field, EmptyState } from '../components/ui'
import { useLedger } from '../store/StoreProvider'
import { customerStats } from '../store/selectors'
import { formatUSD } from '../lib/format'
import { formatDate } from '../lib/dates'
import type { Customer } from '../types'

type CustomerDraft = Omit<Customer, 'id' | 'createdAt'>

export function Customers() {
  const { state, dispatch } = useLedger()
  const [text, setText] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Customer | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)

  const stats = useMemo(() => customerStats(state), [state])
  const filtered = useMemo(() => {
    const needle = text.trim().toLowerCase()
    if (!needle) return stats
    return stats.filter(
      (s) =>
        s.customer.name.toLowerCase().includes(needle) ||
        s.customer.company.toLowerCase().includes(needle),
    )
  }, [stats, text])

  const detail = detailId ? stats.find((s) => s.customer.id === detailId) ?? null : null
  const detailSales = useMemo(() => {
    if (!detail) return []
    return state.sales
      .filter((s) => !s.voided && s.customerId === detail.customer.id)
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [state.sales, detail])

  return (
    <div>
      <PageHeader
        title="Customers"
        subtitle={`${state.customers.length} contacts`}
        actions={
          <button type="button" className="btn-primary" onClick={() => { setEditing(null); setModalOpen(true) }}>
            Add customer
          </button>
        }
      />

      <div className="card mb-4 p-4">
        <input
          type="search"
          className="input sm:max-w-xs"
          placeholder="Search name or company…"
          aria-label="Search customers"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[680px]">
          <thead className="border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th scope="col" className="table-head">Name</th>
              <th scope="col" className="table-head">Company</th>
              <th scope="col" className="table-head">Email</th>
              <th scope="col" className="table-head">Purchases</th>
              <th scope="col" className="table-head">Lifetime revenue</th>
              <th scope="col" className="table-head">Open balance</th>
              <th scope="col" className="table-head text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map(({ customer, purchases, lifetimeRevenue, openBalance }) => (
              <tr key={customer.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="table-cell font-medium">{customer.name}</td>
                <td className="table-cell">{customer.company}</td>
                <td className="table-cell text-slate-500 dark:text-slate-400">{customer.email}</td>
                <td className="table-cell">{purchases}</td>
                <td className="table-cell">{formatUSD(lifetimeRevenue)}</td>
                <td className={`table-cell ${openBalance > 0 ? 'font-medium text-amber-600 dark:text-amber-400' : ''}`}>
                  {formatUSD(openBalance)}
                </td>
                <td className="table-cell text-right">
                  <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => setDetailId(customer.id)}>
                    History
                  </button>
                  <button
                    type="button"
                    className="btn-ghost px-2 py-1 text-xs"
                    onClick={() => { setEditing(customer); setModalOpen(true) }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn-danger px-2 py-1 text-xs"
                    onClick={() => {
                      if (window.confirm(`Delete ${customer.name}? Their past sales remain in history.`)) {
                        dispatch({ type: 'DELETE_CUSTOMER', customerId: customer.id })
                      }
                    }}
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
            title="No customers found"
            hint="Try a different search, or add your first customer contact."
            action={
              <button type="button" className="btn-primary" onClick={() => { setEditing(null); setModalOpen(true) }}>
                Add customer
              </button>
            }
          />
        )}
      </div>

      {modalOpen && (
        <CustomerModal
          key={editing?.id ?? 'new'}
          customer={editing}
          onClose={() => setModalOpen(false)}
          onSave={(draft) => {
            if (editing) dispatch({ type: 'UPDATE_CUSTOMER', customerId: editing.id, customer: draft })
            else dispatch({ type: 'ADD_CUSTOMER', customer: draft })
            setModalOpen(false)
          }}
        />
      )}

      {detail && (
        <Modal title={`${detail.customer.name} — purchase history`} open onClose={() => setDetailId(null)}>
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="card p-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">Purchases</p>
                <p className="text-lg font-semibold">{detail.purchases}</p>
              </div>
              <div className="card p-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">Lifetime revenue</p>
                <p className="text-lg font-semibold">{formatUSD(detail.lifetimeRevenue)}</p>
              </div>
              <div className="card p-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">Open balance</p>
                <p className="text-lg font-semibold">{formatUSD(detail.openBalance)}</p>
              </div>
            </div>
            {detailSales.length === 0 ? (
              <EmptyState title="No purchases yet" hint="Record a sale for this customer to see their history here." />
            ) : (
              <table className="w-full">
                <thead>
                  <tr>
                    <th scope="col" className="table-head">Date</th>
                    <th scope="col" className="table-head">Items</th>
                    <th scope="col" className="table-head">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {detailSales.map((sale) => (
                    <tr key={sale.id}>
                      <td className="table-cell whitespace-nowrap">{formatDate(sale.date)}</td>
                      <td className="table-cell max-w-xs truncate">{sale.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</td>
                      <td className="table-cell font-medium">{formatUSD(sale.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}

function CustomerModal({
  customer,
  onClose,
  onSave,
}: {
  customer: Customer | null
  onClose: () => void
  onSave: (draft: CustomerDraft) => void
}) {
  const [name, setName] = useState(customer?.name ?? '')
  const [company, setCompany] = useState(customer?.company ?? '')
  const [email, setEmail] = useState(customer?.email ?? '')
  const [phone, setPhone] = useState(customer?.phone ?? '')
  const [notes, setNotes] = useState(customer?.notes ?? '')
  const [error, setError] = useState('')

  const save = () => {
    if (!name.trim()) {
      setError('Name is required.')
      return
    }
    setError('')
    onSave({ name: name.trim(), company: company.trim(), email: email.trim(), phone: phone.trim(), notes: notes.trim() })
  }

  return (
    <Modal title={customer ? 'Edit customer' : 'Add customer'} open onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Field label="Name">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Company">
          <input className="input" value={company} onChange={(e) => setCompany(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Email">
            <input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Phone">
            <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
        </div>
        <Field label="Notes">
          <textarea className="input min-h-20" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {error && <p className="text-sm text-red-600 dark:text-red-400" role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary" onClick={save}>
            {customer ? 'Save changes' : 'Add customer'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
