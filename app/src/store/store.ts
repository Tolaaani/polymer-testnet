import type {
  AppState,
  Customer,
  Debt,
  DebtPayment,
  Expense,
  ExpenseCategory,
  InventoryItem,
  Sale,
  SaleLineItem,
  SaleStatus,
} from '../types'
import { DELETED_CUSTOMER_ID } from '../types'
import { round2 } from './selectors'
import { uid } from '../lib/id'

export interface SaleDraft {
  date: string
  customerId: string
  items: SaleLineItem[]
  amountPaid: number
}

export type Action =
  | { type: 'ADD_SALE'; draft: SaleDraft }
  | { type: 'UPDATE_SALE'; saleId: string; draft: SaleDraft }
  | { type: 'VOID_SALE'; saleId: string }
  | { type: 'ADD_EXPENSE'; expense: Omit<Expense, 'id'> }
  | { type: 'UPDATE_EXPENSE'; expenseId: string; expense: Omit<Expense, 'id'> }
  | { type: 'DELETE_EXPENSE'; expenseId: string }
  | { type: 'ADD_CATEGORY'; name: string; color: string }
  | { type: 'UPDATE_CATEGORY'; categoryId: string; name?: string; color?: string }
  | { type: 'DELETE_CATEGORY'; categoryId: string }
  | { type: 'ADD_ITEM'; item: Omit<InventoryItem, 'id'> }
  | { type: 'UPDATE_ITEM'; itemId: string; item: Omit<InventoryItem, 'id'> }
  | { type: 'ADJUST_STOCK'; itemId: string; delta: number }
  | { type: 'ADD_CUSTOMER'; customer: Omit<Customer, 'id' | 'createdAt'> }
  | { type: 'UPDATE_CUSTOMER'; customerId: string; customer: Omit<Customer, 'id' | 'createdAt'> }
  | { type: 'DELETE_CUSTOMER'; customerId: string }
  | { type: 'RECORD_PAYMENT'; debtId: string; amount: number; date: string }
  | { type: 'ADD_DEBT'; customerId: string; amount: number; note: string; date: string }

/** Status implied by how much of a sale has been paid. */
export function statusFor(total: number, amountPaid: number): SaleStatus {
  if (amountPaid >= total - 0.005) return 'paid'
  if (amountPaid > 0) return 'partial'
  return 'pending'
}

/** Sale total from its line items. */
export function saleTotal(items: SaleLineItem[]): number {
  return round2(items.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0))
}

/**
 * Post a sale into state: decrement stock, record the sale, and open a debt
 * for any unpaid remainder.
 */
export function applySale(
  state: AppState,
  draft: SaleDraft,
  saleId: string = uid('sale'),
): AppState {
  const total = saleTotal(draft.items)
  const status = statusFor(total, draft.amountPaid)
  const sale: Sale = {
    id: saleId,
    date: draft.date,
    customerId: draft.customerId,
    items: draft.items,
    total,
    status,
    amountPaid: round2(Math.min(draft.amountPaid, total)),
    voided: false,
  }
  return {
    ...state,
    inventory: decrementStock(state.inventory, draft.items),
    sales: [...state.sales, sale],
    debts: openDebtForRemainder(state.debts, sale),
  }
}

/** Remove a sale's effects: restock, drop the sale record, close its derived debt. */
export function unapplySale(state: AppState, sale: Sale): AppState {
  const derived = state.debts.find((d) => d.saleId === sale.id)
  const debts = derived
    ? state.debts
        .map((d) =>
          d.id === derived.id && d.payments.length > 0
            ? { ...d, originalAmount: round2(d.payments.reduce((s, p) => s + p.amount, 0)) }
            : d,
        )
        .filter((d) => d.id !== derived.id || d.payments.length > 0)
    : state.debts
  return {
    ...state,
    inventory: incrementStock(state.inventory, sale.items),
    debts,
  }
}

function decrementStock(inventory: InventoryItem[], items: SaleLineItem[]): InventoryItem[] {
  const deltas = new Map<string, number>()
  for (const line of items) deltas.set(line.itemId, (deltas.get(line.itemId) ?? 0) + line.quantity)
  return inventory.map((item) => {
    const delta = deltas.get(item.id)
    return delta ? { ...item, quantity: item.quantity - delta } : item
  })
}

function incrementStock(inventory: InventoryItem[], items: SaleLineItem[]): InventoryItem[] {
  const deltas = new Map<string, number>()
  for (const line of items) deltas.set(line.itemId, (deltas.get(line.itemId) ?? 0) + line.quantity)
  return inventory.map((item) => {
    const delta = deltas.get(item.id)
    return delta ? { ...item, quantity: item.quantity + delta } : item
  })
}

/** Open (or top up) a debt for the unpaid remainder of a sale. */
function openDebtForRemainder(debts: Debt[], sale: Sale): Debt[] {
  const owed = round2(sale.total - sale.amountPaid)
  if (owed <= 0.005) return debts
  const existing = debts.find((d) => d.saleId === sale.id)
  if (existing) {
    return debts.map((d) =>
      d.id === existing.id ? { ...d, originalAmount: round2(d.originalAmount + owed) } : d,
    )
  }
  return [
    ...debts,
    {
      id: uid('debt'),
      customerId: sale.customerId,
      saleId: sale.id,
      originalAmount: owed,
      payments: [],
      createdAt: sale.date,
      note: `Balance from sale ${sale.id}`,
    },
  ]
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'ADD_SALE':
      return applySale(state, action.draft)

    case 'UPDATE_SALE': {
      const previous = state.sales.find((s) => s.id === action.saleId)
      if (!previous) return state
      // Rebuild cleanly: remove the old sale's effects, then post the new draft
      // under the same id so history and derived records stay linked.
      const stripped = {
        ...unapplySale(state, previous),
        sales: state.sales.filter((s) => s.id !== action.saleId),
      }
      const total = saleTotal(action.draft.items)
      const updated: Sale = {
        id: action.saleId,
        date: action.draft.date,
        customerId: action.draft.customerId,
        items: action.draft.items,
        total,
        status: statusFor(total, action.draft.amountPaid),
        amountPaid: round2(Math.min(action.draft.amountPaid, total)),
        voided: false,
      }
      return {
        ...stripped,
        inventory: decrementStock(stripped.inventory, action.draft.items),
        sales: [...stripped.sales, updated],
        debts: openDebtForRemainder(stripped.debts, updated),
      }
    }

    case 'VOID_SALE': {
      const sale = state.sales.find((s) => s.id === action.saleId)
      if (!sale || sale.voided) return state
      const cleared = unapplySale(state, sale)
      return {
        ...cleared,
        sales: cleared.sales.map((s) => (s.id === action.saleId ? { ...s, voided: true } : s)),
      }
    }

    case 'ADD_EXPENSE':
      return { ...state, expenses: [...state.expenses, { ...action.expense, id: uid('exp') }] }

    case 'UPDATE_EXPENSE':
      return {
        ...state,
        expenses: state.expenses.map((e) =>
          e.id === action.expenseId ? { ...e, ...action.expense } : e,
        ),
      }

    case 'DELETE_EXPENSE':
      return { ...state, expenses: state.expenses.filter((e) => e.id !== action.expenseId) }

    case 'ADD_CATEGORY':
      return {
        ...state,
        expenseCategories: [
          ...state.expenseCategories,
          { id: uid('cat'), name: action.name, color: action.color },
        ],
      }

    case 'UPDATE_CATEGORY':
      return {
        ...state,
        expenseCategories: state.expenseCategories.map((c) =>
          c.id === action.categoryId
            ? { ...c, name: action.name ?? c.name, color: action.color ?? c.color }
            : c,
        ),
      }

    case 'DELETE_CATEGORY': {
      // Never orphan expenses: reassign them to the first surviving category.
      const remaining = state.expenseCategories.filter((c) => c.id !== action.categoryId)
      if (remaining.length === 0) return state
      const fallback = remaining[0] as ExpenseCategory
      return {
        ...state,
        expenseCategories: remaining,
        expenses: state.expenses.map((e) =>
          e.categoryId === action.categoryId ? { ...e, categoryId: fallback.id } : e,
        ),
      }
    }

    case 'ADD_ITEM':
      return { ...state, inventory: [...state.inventory, { ...action.item, id: uid('itm') }] }

    case 'UPDATE_ITEM':
      return {
        ...state,
        inventory: state.inventory.map((i) =>
          i.id === action.itemId ? { ...i, ...action.item } : i,
        ),
      }

    case 'ADJUST_STOCK':
      return {
        ...state,
        inventory: state.inventory.map((i) =>
          i.id === action.itemId
            ? { ...i, quantity: Math.max(0, i.quantity + action.delta) }
            : i,
        ),
      }

    case 'ADD_CUSTOMER':
      return {
        ...state,
        customers: [
          ...state.customers,
          { ...action.customer, id: uid('cus'), createdAt: new Date().toISOString().slice(0, 10) },
        ],
      }

    case 'UPDATE_CUSTOMER':
      return {
        ...state,
        customers: state.customers.map((c) =>
          c.id === action.customerId ? { ...c, ...action.customer } : c,
        ),
      }

    case 'DELETE_CUSTOMER': {
      // Historical sales stay; their owner label becomes "Deleted customer".
      return {
        ...state,
        customers: state.customers.filter((c) => c.id !== action.customerId),
        sales: state.sales.map((s) =>
          s.customerId === action.customerId ? { ...s, customerId: DELETED_CUSTOMER_ID } : s,
        ),
        debts: state.debts.map((d) =>
          d.customerId === action.customerId ? { ...d, customerId: DELETED_CUSTOMER_ID } : d,
        ),
      }
    }

    case 'RECORD_PAYMENT': {
      if (action.amount <= 0) return state
      const payment: DebtPayment = {
        id: uid('pay'),
        date: action.date,
        amount: round2(action.amount),
      }
      return {
        ...state,
        debts: state.debts.map((d) =>
          d.id === action.debtId ? { ...d, payments: [...d.payments, payment] } : d,
        ),
      }
    }

    case 'ADD_DEBT': {
      const debt: Debt = {
        id: uid('debt'),
        customerId: action.customerId,
        saleId: null,
        originalAmount: round2(action.amount),
        payments: [],
        createdAt: action.date,
        note: action.note,
      }
      return { ...state, debts: [...state.debts, debt] }
    }

    default:
      return state
  }
}
