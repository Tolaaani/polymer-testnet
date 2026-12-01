import { parseISO, format, differenceInDays, isValid } from 'date-fns'

/** Parse an ISO date string ("2026-01-15") to a Date; null when invalid. */
export function parseDate(iso: string): Date | null {
  const d = parseISO(iso)
  return isValid(d) ? d : null
}

/** Format an ISO date as "Jan 15, 2026". */
export function formatDate(iso: string): string {
  const d = parseDate(iso)
  return d ? format(d, 'MMM d, yyyy') : '—'
}

/** Whole days from the given ISO date to today (positive = in the past). */
export function daysAgo(iso: string, today: Date = new Date()): number {
  const d = parseDate(iso)
  return d ? differenceInDays(today, d) : 0
}

/** Today's date as an ISO string (yyyy-MM-dd). */
export function isoToday(): string {
  return format(new Date(), 'yyyy-MM-dd')
}
