import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useLedger } from '../store/StoreProvider'
import { useTheme } from '../lib/theme'
import { lowStockItems } from '../store/selectors'

const NAV_ITEMS: Array<{ to: string; label: string; icon: string }> = [
  { to: '/dashboard', label: 'Dashboard', icon: 'M3 13h8V3H3v10zm10 8h8V11h-8v10zM3 21h8v-6H3v6zm10-12h8V3h-8v6z' },
  { to: '/sales', label: 'Sales', icon: 'M7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM3 3h2l3.6 12.2A2 2 0 0 0 10.5 17h8.1a2 2 0 0 0 1.9-1.4L23 7H6' },
  { to: '/expenses', label: 'Expenses', icon: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 5v10m-4-8h8' },
  { to: '/inventory', label: 'Inventory', icon: 'M4 7l8-4 8 4v10l-8 4-8-4V7zm8 12V7m8 0l-8 4' },
  { to: '/customers', label: 'Customers', icon: 'M16 21v-2a4 4 0 0 0-8 0v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z' },
  { to: '/debts', label: 'Debts', icon: 'M3 10h18M3 14h18M7 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z' },
  { to: '/reports', label: 'Reports', icon: 'M4 20V10m6 10V4m6 16v-7' },
]

function NavIcon({ path }: { path: string }) {
  return (
    <svg
      className="h-5 w-5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  )
}

export function Layout() {
  const { state } = useLedger()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [bellOpen, setBellOpen] = useState(false)
  const lowStock = lowStockItems(state.inventory)

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault()
    navigate(`/search?q=${encodeURIComponent(query.trim())}`)
  }

  const nav = (
    <nav className="flex flex-col gap-1 px-3" aria-label="Main navigation">
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={() => setDrawerOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-accent-600/10 text-accent-700 dark:bg-accent-500/15 dark:text-accent-300'
                : 'text-slate-600 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
            }`
          }
        >
          <NavIcon path={item.icon} />
          {item.label}
        </NavLink>
      ))}
    </nav>
  )

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
        <div className="flex items-center gap-2 px-5 py-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-600 text-sm font-bold text-white">
            PL
          </div>
          <span className="text-lg font-semibold tracking-tight">PocketLedger</span>
        </div>
        {nav}
        <div className="mt-auto px-5 py-4 text-xs text-slate-400 dark:text-slate-600">
          All figures in USD
        </div>
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setDrawerOpen(false)}>
          <div className="absolute inset-0 bg-slate-950/60" />
          <aside
            className="absolute inset-y-0 left-0 w-64 border-r border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="text-lg font-semibold">PocketLedger</span>
              <button type="button" className="btn-ghost px-2" aria-label="Close menu" onClick={() => setDrawerOpen(false)}>
                ✕
              </button>
            </div>
            {nav}
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 sm:px-6">
          <button
            type="button"
            className="btn-ghost px-2 lg:hidden"
            aria-label="Open menu"
            onClick={() => setDrawerOpen(true)}
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <form className="flex-1 max-w-xl" role="search" onSubmit={submitSearch}>
            <input
              type="search"
              className="input"
              placeholder="Search sales, customers, inventory, expenses…"
              aria-label="Global search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </form>

          <div className="relative">
            <button
              type="button"
              className="btn-ghost relative px-2"
              aria-label={`Low stock notifications (${lowStock.length})`}
              onClick={() => setBellOpen((o) => !o)}
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.7 21a2 2 0 0 1-3.4 0" />
              </svg>
              {lowStock.length > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                  {lowStock.length}
                </span>
              )}
            </button>
            {bellOpen && (
              <div className="card absolute right-0 mt-2 w-72 p-3" role="region" aria-label="Low stock alerts">
                {lowStock.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">All stock levels are healthy.</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {lowStock.map((item) => (
                      <li key={item.id} className="text-sm">
                        <span className="font-medium">{item.name}</span>{' '}
                        <span className="text-red-600 dark:text-red-400">
                          {item.quantity} left (reorder at {item.reorderLevel})
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <button type="button" className="btn-ghost px-2" aria-label="Toggle dark or light theme" onClick={toggleTheme}>
            {theme === 'dark' ? (
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
              </svg>
            ) : (
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
              </svg>
            )}
          </button>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
