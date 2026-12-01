import type {
  AppState,
  Customer,
  Debt,
  Expense,
  ExpenseCategory,
  InventoryItem,
  Sale,
} from '../types'
import { format } from 'date-fns'
import { round2 } from '../store/selectors'

/** Deterministic PRNG (mulberry32) so the sample dataset is stable per reference date. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const FIRST_NAMES = [
  'Amara', 'Diego', 'Priya', 'Ethan', 'Nadia', 'Marcus', 'Lena', 'Tobias',
  'Sofia', 'Jamal', 'Ingrid', 'Victor', 'Rosa', 'Kwame', 'Hannah',
]
const LAST_NAMES = [
  'Okafor', 'Ramirez', 'Sharma', 'Brooks', 'Haddad', 'Chen', 'Novak', 'Weber',
  'Alvarez', 'Johnson', 'Lindqvist', 'Petrov', 'Delgado', 'Mensah', 'Kowalski',
]
const COMPANIES = [
  'Bluewater Retail', 'Hearth & Home Goods', 'Summit Outfitters', 'Cedar Lane Cafe',
  'Bright Harbor Studio', 'Oakfield Market', 'Lantern Press', 'Meridian Dental',
  'Pinegrove Bakery', 'Vista Fitness', 'Copper Kettle Catering', 'Northlight Books',
  'Riverbend Hardware', 'Sunfield Farms', 'Atlas Print Shop',
]

const ITEMS: Array<[string, string, number, number]> = [
  // [name, sku, cost, price]
  ['Notebook A5 Dotted', 'STA-001', 2.4, 7.99],
  ['Gel Pen 3-Pack', 'STA-002', 1.8, 5.49],
  ['Desk Organizer', 'STA-003', 6.5, 18.99],
  ['Sticky Note Set', 'STA-004', 1.2, 4.29],
  ['Highlighter Set', 'STA-005', 2.1, 6.49],
  ['Ceramic Mug 12oz', 'KIT-010', 3.9, 12.99],
  ['French Press', 'KIT-011', 12.5, 34.99],
  ['Tea Sampler Tin', 'KIT-012', 5.2, 14.99],
  ['Cotton Tote Bag', 'APP-020', 3.3, 11.49],
  ['Wool Beanie', 'APP-021', 7.8, 22.99],
  ['Flannel Scarf', 'APP-022', 9.1, 26.99],
  ['Enamel Pin Set', 'APP-023', 1.9, 7.49],
  ['Scented Candle', 'HOM-030', 4.6, 15.99],
  ['Soap Bar Trio', 'HOM-031', 3.7, 11.99],
  ['Linen Spray', 'HOM-032', 4.1, 13.49],
  ['Photo Frame 5x7', 'HOM-033', 5.4, 16.99],
  ['Bluetooth Speaker', 'ELC-040', 21.0, 54.99],
  ['USB-C Cable', 'ELC-041', 3.2, 11.99],
  ['Phone Stand', 'ELC-042', 4.4, 14.49],
  ['Wireless Charger', 'ELC-043', 14.8, 39.99],
  ['Puzzle 500pc', 'TOY-050', 6.8, 19.99],
  ['Playing Cards', 'TOY-051', 2.6, 8.99],
  ['Water Bottle 750ml', 'TOY-052', 5.9, 18.49],
  ['Trail Socks', 'APP-024', 4.2, 13.99],
  ['Gift Card $25', 'GIF-060', 20.0, 25.0],
]

const CATEGORY_DEFS: Array<[string, string]> = [
  ['Rent & Utilities', '#3382f6'],
  ['Supplies', '#8b5cf6'],
  ['Marketing', '#ec4899'],
  ['Software', '#14b8a6'],
  ['Shipping', '#f59e0b'],
  ['Professional Services', '#22c55e'],
]

const EXPENSE_TEMPLATES: Array<[number, string, string]> = [
  // [categoryId index, vendor, note]
  [0, 'City Power & Light', 'Monthly electricity bill'],
  [0, 'Fiberline Internet', 'Business broadband'],
  [0, 'Harbor Property Group', 'Storefront rent'],
  [1, 'PaperSource Wholesale', 'Packaging and paper goods'],
  [1, 'CleanPro Supply', 'Cleaning supplies'],
  [2, 'BrightLocal Ads', 'Local ad campaign'],
  [2, 'Postmark Mailers', 'Direct mail flyers'],
  [3, 'LedgerSoft', 'Accounting software subscription'],
  [3, 'Cloudline Hosting', 'Website hosting'],
  [4, 'SwiftShip', 'Outbound shipping'],
  [4, 'PackRight Co', 'Boxes and padding'],
  [5, 'Alvarez & Vaughn CPA', 'Quarterly bookkeeping'],
  [5, 'Shield Insurance', 'Liability insurance'],
]

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/**
 * Build the seeded sample dataset: 12 months of sales with seasonal variation,
 * 60+ expenses, 25 inventory items (4 low on stock), and 15 customers
 * (4 with open debt). Deterministic for a given reference date.
 */
export function buildSeedState(today: Date = new Date()): AppState {
  const rand = mulberry32(20261201)
  const dayMs = 86_400_000

  const customers: Customer[] = FIRST_NAMES.map((first, i) => ({
    id: `cus-${String(i + 1).padStart(3, '0')}`,
    name: `${first} ${LAST_NAMES[i]}`,
    company: COMPANIES[i] ?? '',
    email: `${first.toLowerCase()}.${LAST_NAMES[i]!.toLowerCase()}@example.com`,
    phone: `(555) ${String(200 + i)}-${String(1000 + i * 37).padStart(4, '0')}`,
    notes: '',
    createdAt: format(new Date(today.getTime() - (330 - i * 3) * dayMs), 'yyyy-MM-dd'),
  }))

  const inventory: InventoryItem[] = ITEMS.map(([name, sku, cost, price], i) => ({
    id: `itm-${String(i + 1).padStart(3, '0')}`,
    sku,
    name,
    cost,
    price,
    // Four items deliberately at or below reorder level.
    quantity: i === 2 ? 4 : i === 7 ? 2 : i === 16 ? 6 : i === 20 ? 1 : 20 + Math.floor(rand() * 120),
    reorderLevel: i === 2 ? 5 : i === 7 ? 4 : i === 16 ? 8 : i === 20 ? 6 : 10,
  }))

  const expenseCategories: ExpenseCategory[] = CATEGORY_DEFS.map(([name, color], i) => ({
    id: `cat-${String(i + 1).padStart(3, '0')}`,
    name,
    color,
  }))

  // 12 months of sales, weighted by season and weekday.
  const sales: Sale[] = []
  const debts: Debt[] = []
  const debtCustomers = new Set(['cus-001', 'cus-004', 'cus-007', 'cus-012'])
  let saleSeq = 1
  for (let daysBack = 364; daysBack >= 0; daysBack--) {
    const date = new Date(today.getTime() - daysBack * dayMs)
    const month = date.getMonth()
    // Holiday bump (Nov-Dec), summer bump (Jun-Jul), January slump.
    const seasonal = month >= 10 ? 1.45 : month >= 5 && month <= 6 ? 1.2 : month === 0 ? 0.7 : 1
    const weekday = date.getDay()
    const weekendBoost = weekday === 5 || weekday === 6 ? 1.35 : 1
    const expected = 0.8 * seasonal * weekendBoost
    let count = Math.floor(expected)
    if (rand() < expected - count) count += 1

    for (let n = 0; n < count; n++) {
      const customer = customers[Math.floor(rand() * customers.length)]!
      const lineCount = 1 + Math.floor(rand() * 3)
      const chosen = new Map<number, number>()
      for (let l = 0; l < lineCount; l++) {
        const idx = Math.floor(rand() * inventory.length)
        chosen.set(idx, (chosen.get(idx) ?? 0) + 1 + Math.floor(rand() * 3))
      }
      const items = [...chosen.entries()].map(([idx, qty]) => {
        const item = inventory[idx]!
        return { itemId: item.id, name: item.name, quantity: qty, unitPrice: item.price }
      })
      const total = round2(items.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0))

      const isDebtCustomer = debtCustomers.has(customer.id) && daysBack <= 80
      const roll = rand()
      let status: Sale['status'] = roll < 0.82 ? 'paid' : roll < 0.93 ? 'pending' : 'partial'
      if (isDebtCustomer && daysBack < 5) status = 'pending'
      const amountPaid = status === 'paid' ? total : status === 'partial' ? round2(total * (0.3 + rand() * 0.4)) : 0
      const saleId = `sale-${String(saleSeq++).padStart(4, '0')}`
      const sale: Sale = {
        id: saleId,
        date: format(date, 'yyyy-MM-dd'),
        customerId: customer.id,
        items,
        total,
        status,
        amountPaid,
        voided: false,
      }
      sales.push(sale)

      if (amountPaid < total - 0.005) {
        const owed = round2(total - amountPaid)
        // Keep four designated customers carrying open balances; others may too.
        if (isDebtCustomer || rand() < 0.15) {
          debts.push({
            id: `debt-${saleId}`,
            customerId: customer.id,
            saleId,
            originalAmount: owed,
            payments: [],
            createdAt: sale.date,
            note: `Balance from sale ${saleId}`,
          })
        } else {
          // Otherwise treat it as collected later: mark fully paid.
          sale.amountPaid = total
          sale.status = 'paid'
        }
      }
    }
  }

  // Age some of the designated debts so every aging bucket is populated.
  const designated = debts.filter((d) => debtCustomers.has(d.customerId))
  const ageTargets = [10, 25, 45, 100]
  designated.slice(0, 4).forEach((debt, i) => {
    const created = new Date(today.getTime() - ageTargets[i]! * dayMs)
    debt.createdAt = format(created, 'yyyy-MM-dd')
  })

  // 72 expenses across the year.
  const expenses: Expense[] = []
  for (let monthsBack = 11; monthsBack >= 0; monthsBack--) {
    const count = 6 + Math.floor(rand() * 2)
    for (let e = 0; e < count; e++) {
      const template = EXPENSE_TEMPLATES[Math.floor(rand() * EXPENSE_TEMPLATES.length)]!
      const day = 1 + Math.floor(rand() * 27)
      const base = new Date(today.getFullYear(), today.getMonth() - monthsBack, day)
      if (base > today) continue
      const amount = round2(40 + rand() * 960)
      expenses.push({
        id: `exp-${expenses.length + 1}`,
        date: format(base, 'yyyy-MM-dd'),
        categoryId: expenseCategories[template[0]]!.id,
        vendor: template[1],
        note: template[2],
        amount,
      })
    }
  }

  return { customers, inventory, sales, expenseCategories, expenses, debts }
}

/** Weekday labels for chart axes. */
export const weekdayLabels = DAY_NAMES
