export function formatDate(value: string | null): string {
  if (!value) {
    return '—'
  }
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`
}

export const tableClass = 'w-full min-w-[640px] text-left text-sm'
export const thClass =
  'border-b border-forest-green/10 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted'
export const tdClass = 'border-b border-forest-green/5 px-3 py-3 align-middle'
