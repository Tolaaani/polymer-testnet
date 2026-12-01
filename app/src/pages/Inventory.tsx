import { useMemo, useState } from 'react'
import { PageHeader, Modal, Field } from '../components/ui'
import { useLedger } from '../store/StoreProvider'
import { lowStockItems, round2 } from '../store/selectors'
import { formatUSD } from '../lib/format'
import type { InventoryItem } from '../types'

export function Inventory() {
  const { state, dispatch } = useLedger()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<InventoryItem | null>(null)

  const lowStock = useMemo(() => lowStockItems(state.inventory), [state.inventory])
  const valueAtCost = useMemo(
    () => round2(state.inventory.reduce((sum, i) => sum + i.cost * i.quantity, 0)),
    [state.inventory],
  )
  const valueAtRetail = useMemo(
    () => round2(state.inventory.reduce((sum, i) => sum + i.price * i.quantity, 0)),
    [state.inventory],
  )

  return (
    <div>
      <PageHeader
        title="Inventory"
        subtitle={`Total value: ${formatUSD(valueAtCost)} at cost · ${formatUSD(valueAtRetail)} at retail`}
        actions={
          <button type="button" className="btn-primary" onClick={() => { setEditing(null); setModalOpen(true) }}>
            Add item
          </button>
        }
      />

      {lowStock.length > 0 && (
        <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-300" role="alert">
          <strong>{lowStock.length} item{lowStock.length === 1 ? '' : 's'} at or below reorder level:</strong>{' '}
          {lowStock.map((i) => `${i.name} (${i.quantity} left)`).join(', ')}. Restock to clear this notice.
        </div>
      )}

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead className="border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th scope="col" className="table-head">SKU</th>
              <th scope="col" className="table-head">Name</th>
              <th scope="col" className="table-head">Cost</th>
              <th scope="col" className="table-head">Price</th>
              <th scope="col" className="table-head">On hand</th>
              <th scope="col" className="table-head">Reorder at</th>
              <th scope="col" className="table-head text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.inventory.map((item) => {
              const low = item.quantity <= item.reorderLevel
              return (
                <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="table-cell font-mono text-xs">{item.sku}</td>
                  <td className="table-cell">{item.name}</td>
                  <td className="table-cell">{formatUSD(item.cost)}</td>
                  <td className="table-cell">{formatUSD(item.price)}</td>
                  <td className={`table-cell font-medium ${low ? 'text-red-600 dark:text-red-400' : ''}`}>
                    {item.quantity}
                    {low && <span className="ml-2 badge bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300">low</span>}
                  </td>
                  <td className="table-cell">{item.reorderLevel}</td>
                  <td className="table-cell text-right">
                    <button
                      type="button"
                      className="btn-ghost px-2 py-1 text-xs"
                      aria-label={`Restock ${item.name} by 10`}
                      onClick={() => dispatch({ type: 'ADJUST_STOCK', itemId: item.id, delta: 10 })}
                    >
                      +10
                    </button>
                    <button
                      type="button"
                      className="btn-ghost px-2 py-1 text-xs"
                      onClick={() => { setEditing(item); setModalOpen(true) }}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <ItemModal
          key={editing?.id ?? 'new'}
          item={editing}
          onClose={() => setModalOpen(false)}
          onSave={(draft) => {
            if (editing) dispatch({ type: 'UPDATE_ITEM', itemId: editing.id, item: draft })
            else dispatch({ type: 'ADD_ITEM', item: draft })
            setModalOpen(false)
          }}
        />
      )}
    </div>
  )
}

function ItemModal({
  item,
  onClose,
  onSave,
}: {
  item: InventoryItem | null
  onClose: () => void
  onSave: (draft: Omit<InventoryItem, 'id'>) => void
}) {
  const [sku, setSku] = useState(item?.sku ?? '')
  const [name, setName] = useState(item?.name ?? '')
  const [cost, setCost] = useState(String(item?.cost ?? ''))
  const [price, setPrice] = useState(String(item?.price ?? ''))
  const [quantity, setQuantity] = useState(String(item?.quantity ?? 0))
  const [reorderLevel, setReorderLevel] = useState(String(item?.reorderLevel ?? 10))
  const [error, setError] = useState('')

  const save = () => {
    const costN = Number(cost)
    const priceN = Number(price)
    if (!sku.trim() || !name.trim()) {
      setError('SKU and name are required.')
      return
    }
    if (!Number.isFinite(costN) || costN < 0 || !Number.isFinite(priceN) || priceN < 0) {
      setError('Cost and price must be zero or more.')
      return
    }
    setError('')
    onSave({
      sku: sku.trim(),
      name: name.trim(),
      cost: costN,
      price: priceN,
      quantity: Math.max(0, Number(quantity) || 0),
      reorderLevel: Math.max(0, Number(reorderLevel) || 0),
    })
  }

  return (
    <Modal title={item ? 'Edit item' : 'Add item'} open onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="SKU">
            <input className="input" value={sku} onChange={(e) => setSku(e.target.value)} />
          </Field>
          <Field label="Name">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Unit cost ($)">
            <input type="number" min={0} step="0.01" className="input" value={cost} onChange={(e) => setCost(e.target.value)} />
          </Field>
          <Field label="Retail price ($)">
            <input type="number" min={0} step="0.01" className="input" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Quantity on hand">
            <input type="number" min={0} className="input" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </Field>
          <Field label="Reorder level">
            <input type="number" min={0} className="input" value={reorderLevel} onChange={(e) => setReorderLevel(e.target.value)} />
          </Field>
        </div>
        {error && <p className="text-sm text-red-600 dark:text-red-400" role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary" onClick={save}>
            {item ? 'Save changes' : 'Add item'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
