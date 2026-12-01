import { describe, expect, it } from 'vitest'
import type { AppState, InventoryItem } from '../types'
import { reducer, saleTotal, statusFor, type SaleDraft } from './store'

const item = (over: Partial<InventoryItem> = {}): InventoryItem => ({
  id: 'itm_1',
  sku: 'SKU-1',
  name: 'Notebook',
  cost: 2,
  price: 5,
  quantity: 10,
  reorderLevel: 3,
  ...over,
})

const state = (over: Partial<AppState> = {}): AppState => ({
  customers: [
    { id: 'cus_1', name: 'Ada Lovelace', company: '', email: '', phone: '', notes: '', createdAt: '2026-01-01' },
  ],
  inventory: [item()],
  sales: [],
  expenseCategories: [{ id: 'cat_1', name: 'Rent', color: '#ff0000' }],
  expenses: [],
  debts: [],
  ...over,
})

const draft = (over: Partial<SaleDraft> = {}): SaleDraft => ({
  date: '2026-06-15',
  customerId: 'cus_1',
  items: [{ itemId: 'itm_1', name: 'Notebook', quantity: 2, unitPrice: 5 }],
  amountPaid: 10,
  ...over,
})

describe('statusFor', () => {
  it('classifies paid, partial and pending', () => {
    expect(statusFor(100, 100)).toBe('paid')
    expect(statusFor(100, 40)).toBe('partial')
    expect(statusFor(100, 0)).toBe('pending')
  })
})

describe('saleTotal', () => {
  it('sums quantity × unit price across line items', () => {
    expect(
      saleTotal([
        { itemId: 'a', name: 'A', quantity: 2, unitPrice: 5 },
        { itemId: 'b', name: 'B', quantity: 1, unitPrice: 2.5 },
      ]),
    ).toBe(12.5)
  })
})

describe('sale posting (ADD_SALE)', () => {
  it('decrements stock for each sold line item', () => {
    const next = reducer(state(), { type: 'ADD_SALE', draft: draft() })
    expect(next.inventory[0]?.quantity).toBe(8)
  })

  it('records the sale with status paid when fully paid', () => {
    const next = reducer(state(), { type: 'ADD_SALE', draft: draft() })
    expect(next.sales).toHaveLength(1)
    expect(next.sales[0]).toMatchObject({ total: 10, status: 'paid', amountPaid: 10, voided: false })
  })

  it('opens a debt for the unpaid remainder of a partial sale', () => {
    const next = reducer(state(), { type: 'ADD_SALE', draft: draft({ amountPaid: 4 }) })
    expect(next.sales[0]?.status).toBe('partial')
    expect(next.debts).toHaveLength(1)
    expect(next.debts[0]).toMatchObject({ customerId: 'cus_1', originalAmount: 6 })
  })

  it('opens no debt when the sale is fully paid', () => {
    const next = reducer(state(), { type: 'ADD_SALE', draft: draft() })
    expect(next.debts).toHaveLength(0)
  })

  it('leaves stock of unrelated items untouched', () => {
    const s = state({ inventory: [item(), item({ id: 'itm_2', sku: 'SKU-2', name: 'Pen' })] })
    const next = reducer(s, { type: 'ADD_SALE', draft: draft() })
    expect(next.inventory.find((i) => i.id === 'itm_2')?.quantity).toBe(10)
  })
})

describe('UPDATE_SALE', () => {
  it('recomputes stock and debts from the new draft', () => {
    const posted = reducer(state(), { type: 'ADD_SALE', draft: draft() })
    const saleId = posted.sales[0]!.id
    const edited = reducer(posted, {
      type: 'UPDATE_SALE',
      saleId,
      draft: draft({ items: [{ itemId: 'itm_1', name: 'Notebook', quantity: 5, unitPrice: 5 }], amountPaid: 0 }),
    })
    // Old sale restocked (10) then new sale drew 5.
    expect(edited.inventory[0]?.quantity).toBe(5)
    expect(edited.sales[0]).toMatchObject({ total: 25, status: 'pending' })
    expect(edited.debts[0]).toMatchObject({ originalAmount: 25 })
  })
})

describe('VOID_SALE', () => {
  it('restocks the items and clears the derived debt', () => {
    const posted = reducer(state(), { type: 'ADD_SALE', draft: draft({ amountPaid: 0 }) })
    const saleId = posted.sales[0]!.id
    const voided = reducer(posted, { type: 'VOID_SALE', saleId })
    expect(voided.sales[0]?.voided).toBe(true)
    expect(voided.inventory[0]?.quantity).toBe(10)
    expect(voided.debts).toHaveLength(0)
  })
})

describe('RECORD_PAYMENT', () => {
  it('reduces the outstanding balance', () => {
    const posted = reducer(state(), { type: 'ADD_SALE', draft: draft({ amountPaid: 0 }) })
    const debtId = posted.debts[0]!.id
    const paid = reducer(posted, { type: 'RECORD_PAYMENT', debtId, amount: 6, date: '2026-06-20' })
    expect(paid.debts[0]?.payments).toHaveLength(1)
    expect(paid.debts[0]?.payments[0]?.amount).toBe(6)
  })

  it('ignores non-positive payments', () => {
    const s = state({ debts: [{ id: 'debt_1', customerId: 'cus_1', saleId: null, originalAmount: 10, payments: [], createdAt: '2026-06-15', note: '' }] })
    const next = reducer(s, { type: 'RECORD_PAYMENT', debtId: 'debt_1', amount: 0, date: '2026-06-20' })
    expect(next.debts[0]?.payments).toHaveLength(0)
  })
})

describe('expense categories', () => {
  it('DELETE_CATEGORY reassigns its expenses instead of orphaning them', () => {
    const s = state({
      expenseCategories: [
        { id: 'cat_1', name: 'Rent', color: '#f00' },
        { id: 'cat_2', name: 'Supplies', color: '#0f0' },
      ],
      expenses: [{ id: 'exp_1', date: '2026-06-16', categoryId: 'cat_1', vendor: 'Acme', note: '', amount: 100 }],
    })
    const next = reducer(s, { type: 'DELETE_CATEGORY', categoryId: 'cat_1' })
    expect(next.expenseCategories.map((c) => c.id)).toEqual(['cat_2'])
    expect(next.expenses[0]?.categoryId).toBe('cat_2')
  })
})

describe('DELETE_CUSTOMER', () => {
  it('keeps historical sales but relabels them as deleted', () => {
    const posted = reducer(state(), { type: 'ADD_SALE', draft: draft() })
    const next = reducer(posted, { type: 'DELETE_CUSTOMER', customerId: 'cus_1' })
    expect(next.customers).toHaveLength(0)
    expect(next.sales).toHaveLength(1)
    expect(next.sales[0]?.customerId).toBe('deleted')
  })
})
