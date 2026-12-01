import type { AppState, Sale, Expense, Transaction, Customer, InventoryItem, Debt } from '../types'
import { DELETED_CUSTOMER_ID } from '../types'

/** Outstanding balance on a debt: original amount minus recorded payments. */
export function debtOutstanding(debt: Debt): number {
  return round2(debt.originalAmount - debt.payments.reduce((sum, p) => sum + p.amount, 0))
}

/** Outstanding balance for a specific customer across all open debts. */
export function customerBalance(debts: Debt[], customerId: string): number {
  return round2(
    debts
      .filter((d) => d.customerId === customerId)
      .reduce((sum, d) => sum + debtOutstanding(d), 0),
  )
}

/** Total outstanding across open debts — the source both the Dashboard card and the Debts page use. */
export function totalOutstanding(debts: Debt[]): number {
  return round2(debts.reduce((sum, d) => sum + debtOutstanding(d), 0))
}

export interface PeriodTotals {
  revenue: number
  expenses: number
  profit: number
  outstanding: number
}

/** Non-voided sales whose date falls in [start, end] (ISO strings, inclusive). */
export function salesInRange(sales: Sale[], start: string, end: string): Sale[] {
  return sales.filter((s) => !s.voided && s.date >= start && s.date <= end)
}

export function expensesInRange(expenses: Expense[], start: string, end: string): Expense[] {
  return expenses.filter((e) => e.date >= start && e.date <= end)
}

/** Headline totals for a window. Outstanding is always the full open-debt total, not windowed. */
export function periodTotals(state: AppState, start: string, end: string): PeriodTotals {
  const revenue = round2(
    salesInRange(state.sales, start, end).reduce((sum, s) => sum + s.total, 0),
  )
  const expenseTotal = round2(
    expensesInRange(state.expenses, start, end).reduce((sum, e) => sum + e.amount, 0),
  )
  return {
    revenue,
    expenses: expenseTotal,
    profit: round2(revenue - expenseTotal),
    outstanding: totalOutstanding(state.debts),
  }
}

export interface AgingBuckets {
  current: number
  days1to30: number
  days31to60: number
  days60Plus: number
}

/** Outstanding amounts bucketed by debt age (days since the debt was created). */
export function agingBuckets(debts: Debt[], today: Date = new Date()): AgingBuckets {
  const buckets: AgingBuckets = { current: 0, days1to30: 0, days31to60: 0, days60Plus: 0 }
  for (const debt of debts) {
    const outstanding = debtOutstanding(debt)
    if (outstanding <= 0.005) continue
    const age = Math.max(0, Math.floor((today.getTime() - new Date(debt.createdAt).getTime()) / 86_400_000))
    if (age <= 30) buckets.current += outstanding
    else if (age <= 60) buckets.days1to30 += outstanding
    else if (age <= 90) buckets.days31to60 += outstanding
    else buckets.days60Plus += outstanding
  }
  buckets.current = round2(buckets.current)
  buckets.days1to30 = round2(buckets.days1to30)
  buckets.days31to60 = round2(buckets.days31to60)
  buckets.days60Plus = round2(buckets.days60Plus)
  return buckets
}

/** Items at or below their reorder level — the low-stock notification source. */
export function lowStockItems(items: InventoryItem[]): InventoryItem[] {
  return items.filter((i) => i.quantity <= i.reorderLevel)
}

export interface CategoryBreakdownPoint {
  name: string
  value: number
  color?: string
}

/** Expense totals grouped by category name, for pie/bar breakdowns. */
export function expensesByCategory(
  state: AppState,
  start: string,
  end: string,
): CategoryBreakdownPoint[] {
  const totals = new Map<string, number>()
  for (const expense of expensesInRange(state.expenses, start, end)) {
    const category = state.expenseCategories.find((c) => c.id === expense.categoryId)
    const name = category?.name ?? 'Uncategorized'
    totals.set(name, (totals.get(name) ?? 0) + expense.amount)
  }
  return [...totals.entries()]
    .map(([name, value]) => {
      const category = state.expenseCategories.find((c) => c.name === name)
      return { name, value: round2(value), color: category?.color }
    })
    .sort((a, b) => b.value - a.value)
}

export interface DailyPoint {
  date: string
  revenue: number
  expenses: number
  profit: number
}

/** Daily revenue/expense/profit series across a window, zero-filled for missing days. */
export function dailySeries(state: AppState, start: string, end: string): DailyPoint[] {
  const points = new Map<string, DailyPoint>()
  const startDate = new Date(start)
  const endDate = new Date(end)
  for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
    const iso = d.toISOString().slice(0, 10)
    points.set(iso, { date: iso, revenue: 0, expenses: 0, profit: 0 })
  }
  for (const sale of salesInRange(state.sales, start, end)) {
    const point = points.get(sale.date)
    if (point) point.revenue += sale.total
  }
  for (const expense of expensesInRange(state.expenses, start, end)) {
    const point = points.get(expense.date)
    if (point) point.expenses += expense.amount
  }
  for (const point of points.values()) {
    point.revenue = round2(point.revenue)
    point.expenses = round2(point.expenses)
    point.profit = round2(point.revenue - point.expenses)
  }
  return [...points.values()]
}

export interface CustomerStat {
  customer: Customer
  lifetimeRevenue: number
  purchases: number
  openBalance: number
}

/** Per-customer aggregates over non-voided sales, sorted by revenue. */
export function customerStats(state: AppState): CustomerStat[] {
  const stats = state.customers.map((customer) => {
    const customerSales = state.sales.filter((s) => !s.voided && s.customerId === customer.id)
    return {
      customer,
      lifetimeRevenue: round2(customerSales.reduce((sum, s) => sum + s.total, 0)),
      purchases: customerSales.length,
      openBalance: customerBalance(state.debts, customer.id),
    }
  })

  // Sales of deleted customers keep their history under a synthetic contact
  // so DELETE_CUSTOMER never erases it from view.
  const deletedSales = state.sales.filter((s) => !s.voided && s.customerId === DELETED_CUSTOMER_ID)
  if (deletedSales.length > 0) {
    stats.push({
      customer: {
        id: DELETED_CUSTOMER_ID,
        name: 'Deleted customer',
        company: '',
        email: '',
        phone: '',
        notes: '',
        createdAt: '',
      },
      lifetimeRevenue: round2(deletedSales.reduce((sum, s) => sum + s.total, 0)),
      purchases: deletedSales.length,
      openBalance: customerBalance(state.debts, DELETED_CUSTOMER_ID),
    })
  }

  return stats.sort((a, b) => b.lifetimeRevenue - a.lifetimeRevenue)
}

export interface ItemStat {
  item: InventoryItem
  unitsSold: number
  revenue: number
}

/** Units sold and revenue per inventory item across non-voided sales. */
export function bestSellingItems(state: AppState): ItemStat[] {
  const stats = new Map<string, { units: number; revenue: number }>()
  for (const sale of state.sales) {
    if (sale.voided) continue
    for (const line of sale.items) {
      const current = stats.get(line.itemId) ?? { units: 0, revenue: 0 }
      current.units += line.quantity
      current.revenue += line.quantity * line.unitPrice
      stats.set(line.itemId, current)
    }
  }
  return [...stats.entries()]
    .map(([itemId, s]) => {
      const item = state.inventory.find((i) => i.id === itemId)
      return { item: item ?? null, unitsSold: s.units, revenue: round2(s.revenue) }
    })
    .filter((s): s is ItemStat & { item: InventoryItem } => s.item !== null)
    .sort((a, b) => b.revenue - a.revenue)
}

/** Merge sales and expenses into one sorted transaction list for filters and export. */
export function toTransactions(state: AppState): Transaction[] {
  const sales: Transaction[] = state.sales
    .filter((s) => !s.voided)
    .map((s) => ({
      id: s.id,
      type: 'sale' as const,
      date: s.date,
      label: customerName(state, s.customerId),
      category: s.items.map((i) => i.name).join(', '),
      amount: s.total,
      status: s.status,
    }))
  const expenses: Transaction[] = state.expenses.map((e) => ({
    id: e.id,
    type: 'expense' as const,
    date: e.date,
    label: e.vendor,
    category: state.expenseCategories.find((c) => c.id === e.categoryId)?.name ?? 'Uncategorized',
    amount: -e.amount,
    status: 'recorded',
  }))
  return [...sales, ...expenses].sort((a, b) => b.date.localeCompare(a.date))
}

export function customerName(state: AppState, customerId: string): string {
  if (customerId === DELETED_CUSTOMER_ID) return 'Deleted customer'
  return state.customers.find((c) => c.id === customerId)?.name ?? 'Unknown customer'
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100
}
