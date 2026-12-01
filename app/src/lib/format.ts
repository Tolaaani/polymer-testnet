const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

/** Format a number as US dollars, e.g. 1234.5 -> "$1,234.50". */
export function formatUSD(value: number): string {
  return usd.format(value)
}

/** Format a compact dollar figure for chart axes, e.g. 1234.5 -> "$1.2k". */
export function formatUSDCompact(value: number): string {
  const abs = Math.abs(value)
  if (abs >= 1000) {
    const short = (value / 1000).toFixed(1).replace(/\.0$/, '')
    return `$${short}k`
  }
  return usd.format(value)
}

/** Percentage change from a previous value; null when the previous value is zero. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null
  return ((current - previous) / Math.abs(previous)) * 100
}
