import { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { PageHeader, StatCard } from '../components/ui'
import { useLedger } from '../store/StoreProvider'
import { dailySeries, periodTotals, round2 } from '../store/selectors'
import { currentWindow, previousWindow, type PeriodKey } from '../lib/periods'
import { formatUSD, formatUSDCompact, percentChange } from '../lib/format'
import { formatDate } from '../lib/dates'

const PERIODS: Array<{ key: PeriodKey; label: string }> = [
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'year', label: 'This year' },
  { key: 'all', label: 'All time' },
]

const CATEGORY_COLORS = ['#3382f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f59e0b', '#22c55e', '#64748b']

function Sparkline({ data, color }: { data: number[]; color: string }) {
  const points = data.map((value, i) => ({ i, value }))
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={points} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
        <Area type="monotone" dataKey="value" stroke={color} fill={color} fillOpacity={0.15} strokeWidth={1.5} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

const axisStyle = { fill: 'currentColor', opacity: 0.6, fontSize: 12 }

export function Dashboard() {
  const { state } = useLedger()
  const [period, setPeriod] = useState<PeriodKey>('month')

  const current = useMemo(() => currentWindow(period), [period])
  const previous = useMemo(() => previousWindow(current), [current])
  const totals = useMemo(() => periodTotals(state, current.start, current.end), [state, current])
  const previousTotals = useMemo(
    () => periodTotals(state, previous.start, previous.end),
    [state, previous],
  )
  const series = useMemo(
    () => dailySeries(state, current.start, current.end).map((p) => ({ ...p, label: formatDate(p.date) })),
    [state, current],
  )
  const categories = useMemo(() => {
    const totals = new Map<string, number>()
    for (const sale of state.sales) {
      if (sale.voided || sale.date < current.start || sale.date > current.end) continue
      for (const line of sale.items) {
        totals.set(line.name, (totals.get(line.name) ?? 0) + line.quantity * line.unitPrice)
      }
    }
    return [...totals.entries()]
      .map(([name, value]) => ({ name, value: round2(value) }))
      .sort((a, b) => b.value - a.value)
  }, [state, current])

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={current.label === 'All time' ? 'All time' : `${formatDate(current.start)} – ${formatDate(current.end)}`}
        actions={
          <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700" role="tablist" aria-label="Period">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                type="button"
                role="tab"
                aria-selected={period === p.key}
                onClick={() => setPeriod(p.key)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  period === p.key
                    ? 'bg-accent-600 text-white'
                    : 'text-slate-600 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Revenue"
          value={formatUSD(totals.revenue)}
          change={percentChange(totals.revenue, previousTotals.revenue)}
        >
          <Sparkline data={series.map((p) => p.revenue)} color="#3382f6" />
        </StatCard>
        <StatCard
          label="Total Expenses"
          value={formatUSD(totals.expenses)}
          change={percentChange(totals.expenses, previousTotals.expenses)}
        >
          <Sparkline data={series.map((p) => p.expenses)} color="#f59e0b" />
        </StatCard>
        <StatCard
          label="Net Profit"
          value={formatUSD(totals.profit)}
          change={percentChange(totals.profit, previousTotals.profit)}
        >
          <Sparkline data={series.map((p) => p.profit)} color="#22c55e" />
        </StatCard>
        <StatCard label="Outstanding Payments" value={formatUSD(totals.outstanding)} change={null}>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Open customer balances — see Debts
          </p>
        </StatCard>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold">Revenue vs expenses</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis
                  dataKey="label"
                  tick={axisStyle}
                  tickFormatter={(label: string) => (series.length > 40 ? '' : label)}
                />
                <YAxis tick={axisStyle} tickFormatter={(v) => formatUSDCompact(Number(v))} width={64} />
                <Tooltip
                  formatter={(value) => formatUSD(Number(value))}
                  contentStyle={{ background: 'rgb(15 23 42)', border: 'none', borderRadius: 8, color: '#e2e8f0' }}
                />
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
              <AreaChart data={series} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis
                  dataKey="label"
                  tick={axisStyle}
                  tickFormatter={(label: string) => (series.length > 40 ? '' : label)}
                />
                <YAxis tick={axisStyle} tickFormatter={(v) => formatUSDCompact(Number(v))} width={64} />
                <Tooltip
                  formatter={(value) => formatUSD(Number(value))}
                  contentStyle={{ background: 'rgb(15 23 42)', border: 'none', borderRadius: 8, color: '#e2e8f0' }}
                />
                <Area type="monotone" dataKey="profit" name="Profit" stroke="#22c55e" fill="#22c55e" fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold">Income breakdown by product</h2>
          {categories.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">No sales in this period.</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={categories} dataKey="value" nameKey="name" innerRadius={60} outerRadius={100} paddingAngle={2}>
                    {categories.map((entry, i) => (
                      <Cell key={entry.name} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => formatUSD(Number(value))}
                    contentStyle={{ background: 'rgb(15 23 42)', border: 'none', borderRadius: 8, color: '#e2e8f0' }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <ul className="mt-2 grid grid-cols-2 gap-1 text-xs">
                {categories.slice(0, 6).map((c, i) => (
                  <li key={c.name} className="flex items-center gap-1.5">
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ background: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }}
                    />
                    <span className="truncate">{c.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold">Cash flow (daily net)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis
                  dataKey="label"
                  tick={axisStyle}
                  tickFormatter={(label: string) => (series.length > 40 ? '' : label)}
                />
                <YAxis tick={axisStyle} tickFormatter={(v) => formatUSDCompact(Number(v))} width={64} />
                <Tooltip
                  formatter={(value) => formatUSD(Number(value))}
                  contentStyle={{ background: 'rgb(15 23 42)', border: 'none', borderRadius: 8, color: '#e2e8f0' }}
                />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#3382f6" fill="#3382f6" fillOpacity={0.15} />
                <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.15} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  )
}
