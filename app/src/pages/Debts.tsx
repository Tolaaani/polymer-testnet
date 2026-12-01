import { useMemo, useState } from 'react'
import { PageHeader, Modal, Field, EmptyState } from '../components/ui'
import { useLedger } from '../store/StoreProvider'
import { agingBuckets, customerName, debtOutstanding, totalOutstanding } from '../store/selectors'
import { formatUSD } from '../lib/format'
import { formatDate } from '../lib/dates'
import { isoToday } from '../lib/dates'
import type { Debt } from '../types'

export function Debts() {
  const { state, dispatch } = useLedger()
  const [paying, setPaying] = useState<Debt | null>(null)
  const [addOpen, setAddOpen] = useState(false)

  const outstanding = useMemo(
    () => state.debts.filter((d) => debtOutstanding(d) > 0.005),
    [state.debts],
  )
  const total = useMemo(() => totalOutstanding(state.debts), [state.debts])
  const aging = useMemo(() => agingBuckets(state.debts), [state.debts])

  return (
    <div>
      <PageHeader
        title="Debts"
        subtitle={`Total outstanding: ${formatUSD(total)}`}
        actions={
          <button type="button" className="btn-primary" onClick={() => setAddOpen(true)}>
            Add manual debt
          </button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Current</p>
          <p className="mt-1 text-xl font-semibold">{formatUSD(aging.current)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">1–30 days overdue</p>
          <p className="mt-1 text-xl font-semibold">{formatUSD(aging.days1to30)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">31–60 days overdue</p>
          <p className="mt-1 text-xl font-semibold">{formatUSD(aging.days31to60)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">60+ days overdue</p>
          <p className="mt-1 text-xl font-semibold text-red-600 dark:text-red-400">{formatUSD(aging.days60Plus)}</p>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px]">
          <thead className="border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th scope="col" className="table-head">Customer</th>
              <th scope="col" className="table-head">Origin</th>
              <th scope="col" className="table-head">Original</th>
              <th scope="col" className="table-head">Paid</th>
              <th scope="col" className="table-head">Outstanding</th>
              <th scope="col" className="table-head text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {outstanding.map((debt) => {
              const outstandingAmount = debtOutstanding(debt)
              return (
                <tr key={debt.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="table-cell font-medium">{customerName(state, debt.customerId)}</td>
                  <td className="table-cell text-slate-500 dark:text-slate-400">
                    {debt.saleId ? `Sale ${formatDate(debt.createdAt)}` : debt.note || 'Manual entry'}
                  </td>
                  <td className="table-cell">{formatUSD(debt.originalAmount)}</td>
                  <td className="table-cell">{formatUSD(debt.payments.reduce((s, p) => s + p.amount, 0))}</td>
                  <td className="table-cell font-medium text-amber-600 dark:text-amber-400">{formatUSD(outstandingAmount)}</td>
                  <td className="table-cell text-right">
                    <button type="button" className="btn-primary px-2 py-1 text-xs" onClick={() => setPaying(debt)}>
                      Record payment
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {outstanding.length === 0 && (
          <EmptyState
            title="No open balances"
            hint="Every customer is settled up. Debts appear here when a sale is not fully paid or a manual balance is added."
            action={
              <button type="button" className="btn-primary" onClick={() => setAddOpen(true)}>
                Add manual debt
              </button>
            }
          />
        )}
      </div>

      {paying && (
        <PaymentModal
          key={paying.id}
          debt={paying}
          onClose={() => setPaying(null)}
          onPay={(amount, date) => {
            dispatch({ type: 'RECORD_PAYMENT', debtId: paying.id, amount, date })
            setPaying(null)
          }}
        />
      )}

      {addOpen && (
        <ManualDebtModal
          customers={state.customers.map((c) => ({ id: c.id, name: c.name }))}
          onClose={() => setAddOpen(false)}
          onSave={(customerId, amount, note) => {
            dispatch({ type: 'ADD_DEBT', customerId, amount, note, date: isoToday() })
            setAddOpen(false)
          }}
        />
      )}
    </div>
  )
}

function PaymentModal({
  debt,
  onClose,
  onPay,
}: {
  debt: Debt
  onClose: () => void
  onPay: (amount: number, date: string) => void
}) {
  const { state } = useLedger()
  const outstanding = debtOutstanding(debt)
  const [amountRaw, setAmountRaw] = useState(String(outstanding))
  const [date, setDate] = useState(isoToday())
  const [error, setError] = useState('')

  const amount = Number(amountRaw)

  return (
    <Modal title="Record payment" open onClose={onClose}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {customerName(state, debt.customerId)} owes {formatUSD(outstanding)}.
        </p>
        {debt.payments.length > 0 && (
          <div>
            <span className="label">Payment history</span>
            <ul className="flex flex-col gap-1 text-sm">
              {debt.payments.map((p) => (
                <li key={p.id} className="flex justify-between">
                  <span>{formatDate(p.date)}</span>
                  <span className="font-medium">{formatUSD(p.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount ($)">
            <input type="number" min={0} step="0.01" className="input" value={amountRaw} onChange={(e) => setAmountRaw(e.target.value)} />
          </Field>
          <Field label="Date">
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        {error && <p className="text-sm text-red-600 dark:text-red-400" role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              if (!Number.isFinite(amount) || amount <= 0) {
                setError('Enter a payment amount greater than zero.')
                return
              }
              setError('')
              onPay(amount, date)
            }}
          >
            Record payment
          </button>
        </div>
      </div>
    </Modal>
  )
}

function ManualDebtModal({
  customers,
  onClose,
  onSave,
}: {
  customers: Array<{ id: string; name: string }>
  onClose: () => void
  onSave: (customerId: string, amount: number, note: string) => void
}) {
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? '')
  const [amountRaw, setAmountRaw] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const amount = Number(amountRaw)

  return (
    <Modal title="Add manual debt" open onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Field label="Customer">
          <select className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Amount ($)">
          <input type="number" min={0} step="0.01" className="input" value={amountRaw} onChange={(e) => setAmountRaw(e.target.value)} />
        </Field>
        <Field label="Note">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What is this balance for?" />
        </Field>
        {error && <p className="text-sm text-red-600 dark:text-red-400" role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              if (!Number.isFinite(amount) || amount <= 0) {
                setError('Enter an amount greater than zero.')
                return
              }
              if (!customerId) {
                setError('Choose a customer.')
                return
              }
              setError('')
              onSave(customerId, amount, note.trim())
            }}
          >
            Add debt
          </button>
        </div>
      </div>
    </Modal>
  )
}
