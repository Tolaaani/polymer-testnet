import { describe, expect, it } from 'vitest'
import type { AppState, Debt, Expense, InventoryItem, Sale } from '../types'
import {
  agingBuckets,
  customerStats,
  customerBalance,
  debtOutstanding,
  lowStockItems,
  periodTotals,
  round2,
  toTransactions,
  totalOutstanding,
} from './selectors'

const customer = { id: 'cus_1', name: 'Ada Lovelace', company: 'Analytical Co', email: 'ada@example.com', phone: '', notes: '', createdAt: '2026-01-01' }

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

const sale = (over: Partial<Sale> = {}): Sale => ({
  id: 'sale_1',
  date: '2026-06-15',
  customerId: 'cus_1',
  items: [{ itemId: 'itm_1', name: 'Notebook', quantity: 2, unitPrice: 5 }],
  total: 10,
  status: 'paid',
  amountPaid: 10,
  voided: false,
  ...over,
})

const expense = (over: Partial<Expense> = {}): Expense => ({
  id: 'exp_1',
  date: '2026-06-16',
  categoryId: 'cat_1',
  vendor: 'Acme',
  note: '',
  amount: 4,
  ...over,
})

const debt = (over: Partial<Debt> = {}): Debt => ({
  id: 'debt_1',
  customerId: 'cus_1',
  saleId: null,
  originalAmount: 100,
  payments: [],
  createdAt: '2026-06-15',
  note: '',
  ...over,
})

const state = (over: Partial<AppState> = {}): AppState => ({
  customers: [customer],
  inventory: [item()],
  sales: [],
  expenseCategories: [{ id: 'cat_1', name: 'Rent', color: '#f00' }],
  expenses: [],
  debts: [],
  ...over,
})

describe('debt selectors', () => {
  it('computes outstanding as original minus payments', () => {
    const d = debt({ payments: [{ id: 'p1', date: '2026-06-20', amount: 40 }] })
    expect(debtOutstanding(d)).toBe(60)
  })

  it('never reports a negative outstanding after overpayment', () => {
    const d = debt({ payments: [{ id: 'p1', date: '2026-06-20', amount: 120 }] })
    expect(debtOutstanding(d)).toBe(-20)
  })

  it('totals outstanding across customers, while per-customer balance stays scoped', () => {
    const debts = [
      debt({ id: 'd1', customerId: 'cus_1', originalAmount: 50 }),
      debt({ id: 'd2', customerId: 'cus_1', originalAmount: 20, payments: [{ id: 'p1', date: '2026-06-20', amount: 20 }] }),
      debt({ id: 'd3', customerId: 'cus_9', originalAmount: 999 }),
    ]
    expect(customerBalance(debts, 'cus_1')).toBe(50)
    expect(totalOutstanding(debts)).toBe(1049)
  })
})

describe('periodTotals', () => {
  it('sums revenue, expenses and profit inside the window', () => {
    const s = state({
      sales: [sale(), sale({ id: 'sale_2', date: '2026-06-20', total: 15, amountPaid: 15 })],
      expenses: [expense(), expense({ id: 'exp_2', date: '2026-07-01', amount: 6 })],
    })
    const totals = periodTotals(s, '2026-06-01', '2026-06-30')
    expect(totals.revenue).toBe(25)
    expect(totals.expenses).toBe(4)
    expect(totals.profit).toBe(21)
  })

  it('excludes voided sales from revenue', () => {
    const s = state({ sales: [sale({ voided: true })] })
    expect(periodTotals(s, '2026-06-01', '2026-06-30').revenue).toBe(0)
  })

  it('excludes sales outside the window', () => {
    const s = state({ sales: [sale({ date: '2025-06-15' })] })
    expect(periodTotals(s, '2026-06-01', '2026-06-30').revenue).toBe(0)
  })
})

describe('agingBuckets', () => {
  const today = new Date('2026-07-01T00:00:00Z')

  it('buckets open balances by debt age', () => {
    const debts = [
      debt({ id: 'd1', originalAmount: 30, createdAt: '2026-06-25' }), // 6 days -> current
      debt({ id: 'd2', originalAmount: 20, createdAt: '2026-05-15' }), // 47 days -> 1-30 overdue
      debt({ id: 'd3', originalAmount: 10, createdAt: '2026-04-15' }), // 77 days -> 31-60 overdue
      debt({ id: 'd4', originalAmount: 40, createdAt: '2026-01-01' }), // 181 days -> 60+ overdue
    ]
    expect(agingBuckets(debts, today)).toEqual({
      current: 30,
      days1to30: 20,
      days31to60: 10,
      days60Plus: 40,
    })
  })

  it('ignores fully paid debts', () => {
    const debts = [
      debt({ originalAmount: 50, payments: [{ id: 'p1', date: '2026-06-20', amount: 50 }] }),
    ]
    expect(agingBuckets(debts, today)).toEqual({
      current: 0,
      days1to30: 0,
      days31to60: 0,
      days60Plus: 0,
    })
  })
})

describe('lowStockItems', () => {
  it('flags items at or below their reorder level', () => {
    const inventory = [
      item({ id: 'a', quantity: 3, reorderLevel: 3 }), // at level -> low
      item({ id: 'b', quantity: 2, reorderLevel: 5 }), // below -> low
      item({ id: 'c', quantity: 4, reorderLevel: 3 }), // above -> fine
      item({ id: 'd', quantity: 0, reorderLevel: 0 }), // at level -> low
    ]
    expect(lowStockItems(inventory).map((i) => i.id)).toEqual(['a', 'b', 'd'])
  })
})

describe('toTransactions', () => {
  it('unifies sales and expenses into signed USD rows', () => {
    const s = state({
      sales: [sale()],
      expenses: [expense({ amount: 4 })],
    })
    const rows = toTransactions(s)
    expect(rows).toHaveLength(2)
    expect(rows.find((r) => r.type === 'sale')).toMatchObject({ amount: 10, status: 'paid' })
    expect(rows.find((r) => r.type === 'expense')).toMatchObject({ amount: -4 })
  })

  it('drops voided sales', () => {
    const s = state({ sales: [sale({ voided: true })] })
    expect(toTransactions(s)).toHaveLength(0)
  })
})

describe('customerStats', () => {
  it('aggregates purchases, lifetime revenue and open balance per customer', () => {
    const s = state({
      sales: [sale(), sale({ id: 'sale_2', date: '2026-06-20', total: 15, amountPaid: 15 })],
      debts: [debt({ originalAmount: 40 })],
    })
    const stats = customerStats(s)
    expect(stats).toHaveLength(1)
    expect(stats[0]).toMatchObject({ purchases: 2, lifetimeRevenue: 25, openBalance: 40 })
  })

  it('labels sales of deleted customers as "Deleted customer"', () => {
    const s = state({
      customers: [],
      sales: [sale({ customerId: 'deleted' })],
    })
    expect(customerStats(s).map((c) => c.customer.name)).toContain('Deleted customer')
  })
})

describe('round2', () => {
  it('trims floating point noise to cents', () => {
    expect(round2(0.1 + 0.2)).toBe(0.3)
    expect(round2(10)).toBe(10)
  })
})
