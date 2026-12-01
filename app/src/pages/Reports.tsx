import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { AppState } from '../types'
import { PageHeader } from '../components/ui'
import { useLedger } from '../store/StoreProvider'
import {
  bestSellingItems,
  customerStats,
  dailySeries,
  expensesByCategory,
  periodTotals,
  round2,
} from '../store/selectors'
import { formatUSD, formatUSDCompact } from '../lib/format'
import { formatDate } from '../lib/dates'
import { addDays, endOfMonth, endOfWeek, endOfYear, format, startOfMonth, startOfWeek, startOfYear, subMonths, subWeeks, subYears } from 'date-fns'

type Grain = 'weekly' | 'monthly' | 'yearly'

interface SummaryRow {
  label: string
  start: string
  end: string
  revenue: number
  expenses: number
  profit: number
}

const axisStyle = { fill: 'currentColor', opacity: 0.6, fontSize: 12 }

export function Reports() {
  const { state } = useLedger()
  const [grain, setGrain] = useState<Grain>('monthly')
  const [offset, setOffset] = useState(0) // 0 = current week/month/year

  const reportWin = useMemo(() => reportWindow(grain, offset), [grain, offset])
  const rows = useMemo(
    () => summaryRows(state, grain, format(reportWin.start, 'yyyy-MM-dd'), format(reportWin.end, 'yyyy-MM-dd')),
    [state, grain, reportWin],
  )

  const startISO = format(reportWin.start, 'yyyy-MM-dd')
  const endISO = format(reportWin.end, 'yyyy-MM-dd')
  const daily = useMemo(
    () =>
      dailySeries(state, startISO, endISO).map((p) => ({ ...p, label: format(new Date(p.date), 'MMM d') })),
    [state, startISO, endISO],
  )
  const expenseMix = useMemo(() => expensesByCategory(state, startISO, endISO), [state, startISO, endISO])
  const topCustomers = useMemo(
    () =>
      customerStats(state)
        .filter((s) => s.lifetimeRevenue > 0)
        .slice(0, 5)
        .map((s) => ({ name: s.customer.name, revenue: s.lifetimeRevenue })),
    [state],
  )
  const bestItems = useMemo(
    () =>
      bestSellingItems(state)
        .slice(0, 5)
        .map((s) => ({ name: s.item.name, revenue: s.revenue, units: s.unitsSold })),
    [state],
  )

  const rangeLabel = grain === 'yearly'
    ? format(reportWin.start, 'yyyy')
    : `${formatDate(startISO)} – ${formatDate(endISO)}`

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle={rangeLabel}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn-ghost px-2"
              aria-label="Earlier period"
              onClick={() => setOffset((o) => o + 1)}
            >
              ←
            </button>
            <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700" role="tablist" aria-label="Report grain">
              {(['weekly', 'monthly', 'yearly'] as Grain[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  role="tab"
                  aria-selected={grain === g}
                  onClick={() => { setGrain(g); setOffset(0) }}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                    grain === g
                      ? 'bg-accent-600 text-white'
                      : 'text-slate-600 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn-ghost px-2"
              aria-label="Later period"
              disabled={offset === 0}
              title={offset === 0 ? 'Already viewing the current period' : undefined}
              onClick={() => setOffset((o) => Math.max(0, o - 1))}
            >
              →
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold">Revenue vs expenses</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={daily} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="label" tick={axisStyle} />
                <YAxis tick={axisStyle} tickFormatter={(v) => formatUSDCompact(Number(v))} width={64} />
                <Tooltip
                  formatter={(value) => formatUSD(Number(value))}
                  contentStyle={{ background: 'rgb(15 23 42)', border: 'none', borderRadius: 8, color: '#e2e8f0' }}
                />
                <Legend />
                <Bar dataKey="revenue" name="Revenue" fill="#3382f6" radius={[3, 3, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#f59e0b" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold">Profit trend</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={daily} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="label" tick={axisStyle} />
                <YAxis tick={axisStyle} tickFormatter={(v) => formatUSDCompact(Number(v))} width={64} />
                <Tooltip
                  formatter={(value) => formatUSD(Number(value))}
                  contentStyle={{ background: 'rgb(15 23 42)', border: 'none', borderRadius: 8, color: '#e2e8f0' }}
                />
                <Legend />
                <Line type="monotone" dataKey="profit" name="Profit" stroke="#22c55e" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold">Expenses by category</h2>
          {expenseMix.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">No expenses in this period.</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={expenseMix} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis type="number" tick={axisStyle} tickFormatter={(v) => formatUSDCompact(Number(v))} />
                  <YAxis type="category" dataKey="name" tick={axisStyle} width={120} />
                  <Tooltip
                    formatter={(value) => formatUSD(Number(value))}
                    contentStyle={{ background: 'rgb(15 23 42)', border: 'none', borderRadius: 8, color: '#e2e8f0' }}
                  />
                  <Bar dataKey="value" name="Expenses" fill="#8b5cf6" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold">Top customers (all time)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topCustomers} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 40 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis type="number" tick={axisStyle} tickFormatter={(v) => formatUSDCompact(Number(v))} />
                <YAxis type="category" dataKey="name" tick={axisStyle} width={120} />
                <Tooltip
                  formatter={(value) => formatUSD(Number(value))}
                  contentStyle={{ background: 'rgb(15 23 42)', border: 'none', borderRadius: 8, color: '#e2e8f0' }}
                />
                <Bar dataKey="revenue" name="Revenue" fill="#14b8a6" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5 lg:col-span-2">
          <h2 className="mb-4 text-sm font-semibold">Best-selling items</h2>
          {bestItems.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">No sales recorded yet.</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bestItems} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis dataKey="name" tick={axisStyle} interval={0} angle={-20} height={60} />
                  <YAxis tick={axisStyle} tickFormatter={(v) => formatUSDCompact(Number(v))} width={64} />
                  <Tooltip
                    formatter={(value, name) => (name === 'Units' ? String(value) : formatUSD(Number(value)))}
                    contentStyle={{ background: 'rgb(15 23 42)', border: 'none', borderRadius: 8, color: '#e2e8f0' }}
                  />
                  <Legend />
                  <Bar dataKey="revenue" name="Revenue" fill="#ec4899" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="units" name="Units" fill="#64748b" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="card mt-6 overflow-x-auto">
        <table className="w-full min-w-[640px]">
          <thead className="border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th scope="col" className="table-head">Period</th>
              <th scope="col" className="table-head">Revenue</th>
              <th scope="col" className="table-head">Expenses</th>
              <th scope="col" className="table-head">Net profit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((row) => (
              <tr key={row.label} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="table-cell">{row.label}</td>
                <td className="table-cell">{formatUSD(row.revenue)}</td>
                <td className="table-cell">{formatUSD(row.expenses)}</td>
                <td className={`table-cell font-medium ${row.profit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                  {formatUSD(row.profit)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-slate-200 font-semibold dark:border-slate-700">
              <td className="table-cell">Total</td>
              <td className="table-cell">{formatUSD(round2(rows.reduce((s, r) => s + r.revenue, 0)))}</td>
              <td className="table-cell">{formatUSD(round2(rows.reduce((s, r) => s + r.expenses, 0)))}</td>
              <td className="table-cell">{formatUSD(round2(rows.reduce((s, r) => s + r.profit, 0)))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}

/** Summary rows are computed over the whole span of the active window. */
function summaryRows(state: AppState, grain: Grain, start: string, end: string): SummaryRow[] {
  return grainSpans(grain, start, end).map((span) => {
    const totals = periodTotals(state, span.start, span.end)
    return {
      label: span.label,
      start: span.start,
      end: span.end,
      revenue: totals.revenue,
      expenses: totals.expenses,
      profit: totals.profit,
    }
  })
}

function reportWindow(grain: Grain, offset: number): { start: Date; end: Date } {
  const now = new Date()
  if (grain === 'weekly') {
    const start = startOfWeek(subWeeks(now, offset))
    return { start, end: endOfWeek(start) }
  }
  if (grain === 'monthly') {
    const month = subMonths(startOfMonth(now), offset)
    return { start: month, end: endOfMonth(month) }
  }
  const year = subYears(startOfYear(now), offset)
  return { start: year, end: endOfYear(year) }
}

/** Split a window into per-period spans (weeks → days grouped weekly, etc.). */
function grainSpans(grain: Grain, start: string, end: string): Array<{ label: string; start: string; end: string }> {
  const startDate = new Date(start)
  const endDate = new Date(end)
  const spans: Array<{ label: string; start: string; end: string }> = []
  if (grain === 'weekly') {
    // The window is a single week; break it into days.
    for (let d = new Date(startDate); d <= endDate; d = addDays(d, 1)) {
      spans.push({
        label: format(d, 'EEE, MMM d'),
        start: format(d, 'yyyy-MM-dd'),
        end: format(d, 'yyyy-MM-dd'),
      })
    }
    return spans
  }
  if (grain === 'monthly') {
    for (let d = new Date(startDate); d <= endDate; d = addDays(d, 1)) {
      const weekStart = startOfWeek(d)
      const label = `Week of ${format(weekStart, 'MMM d')}`
      const last = spans[spans.length - 1]
      if (!last || last.label !== label) {
        spans.push({ label, start: format(d, 'yyyy-MM-dd'), end: format(d, 'yyyy-MM-dd') })
      } else {
        last.end = format(d, 'yyyy-MM-dd')
      }
    }
    return spans
  }
  for (let d = new Date(startDate); d <= endDate; d = addDays(d, 1)) {
    const label = format(d, 'MMMM yyyy')
    const last = spans[spans.length - 1]
    if (!last || last.label !== label) {
      spans.push({ label, start: format(d, 'yyyy-MM-dd'), end: format(d, 'yyyy-MM-dd') })
    } else {
      last.end = format(d, 'yyyy-MM-dd')
    }
  }
  return spans
}
