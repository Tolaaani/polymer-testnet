import { format, startOfMonth, startOfYear, subDays, subMonths, subWeeks } from 'date-fns'

export type PeriodKey = 'week' | 'month' | 'year' | 'all'

export interface PeriodWindow {
  key: PeriodKey
  label: string
  start: string
  end: string
}

/** ISO date string (yyyy-MM-dd) from a Date. */
export function toISO(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

/** The current period window: this week / month / year / all time. */
export function currentWindow(key: PeriodKey, today: Date = new Date()): PeriodWindow {
  const end = toISO(today)
  switch (key) {
    case 'week':
      return { key, label: 'This week', start: toISO(subWeeks(startOfDay(today), 1)), end }
    case 'month':
      return { key, label: 'This month', start: toISO(startOfMonth(today)), end }
    case 'year':
      return { key, label: 'This year', start: toISO(startOfYear(today)), end }
    case 'all':
      return { key, label: 'All time', start: '0000-01-01', end }
  }
}

/** The immediately preceding comparable window (same length, shifted back). */
export function previousWindow(window: PeriodWindow): PeriodWindow {
  if (window.key === 'all') return { ...window, label: 'Previous' }
  const end = subDays(new Date(window.start), 1)
  const start =
    window.key === 'week' ? subWeeks(new Date(window.start), 1) : subMonths(new Date(window.start), 1)
  return { ...window, label: 'Previous period', start: toISO(start), end: toISO(end) }
}

function startOfDay(date: Date): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}
