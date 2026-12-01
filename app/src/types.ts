/** Core domain types for PocketLedger. All monetary values are US dollars. */

/** Sentinel owner id for sales and debts whose customer record was deleted. */
export const DELETED_CUSTOMER_ID = 'deleted'

export type SaleStatus = 'paid' | 'pending' | 'partial'

export interface Customer {
  id: string
  name: string
  company: string
  email: string
  phone: string
  notes: string
  createdAt: string // ISO date
}

export interface InventoryItem {
  id: string
  sku: string
  name: string
  cost: number // unit cost, USD
  price: number // unit retail price, USD
  quantity: number
  reorderLevel: number
}

export interface SaleLineItem {
  itemId: string
  name: string
  quantity: number
  unitPrice: number // USD at time of sale
}

export interface Sale {
  id: string
  date: string // ISO date
  customerId: string
  items: SaleLineItem[]
  total: number // USD
  status: SaleStatus
  amountPaid: number // USD
  voided: boolean
}

export interface ExpenseCategory {
  id: string
  name: string
  color: string
}

export interface Expense {
  id: string
  date: string // ISO date
  categoryId: string
  vendor: string
  note: string
  amount: number // USD
}

export interface DebtPayment {
  id: string
  date: string // ISO date
  amount: number // USD
}

/** An open customer balance, either derived from an underpaid sale or created manually. */
export interface Debt {
  id: string
  customerId: string
  saleId: string | null
  originalAmount: number // USD
  payments: DebtPayment[]
  createdAt: string // ISO date
  note: string
}

export interface AppState {
  customers: Customer[]
  inventory: InventoryItem[]
  sales: Sale[]
  expenseCategories: ExpenseCategory[]
  expenses: Expense[]
  debts: Debt[]
}

/** A sale or expense as one unified transaction row for tables, filters and CSV export. */
export interface Transaction {
  id: string
  type: 'sale' | 'expense'
  date: string
  label: string
  category: string
  amount: number // USD, signed: positive for sales, negative for expenses
  status: string
}
