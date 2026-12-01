let counter = 0

/** Generate a unique id, e.g. "sale_lx9k3f2a12". */
export function uid(prefix: string): string {
  counter += 1
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`
}
