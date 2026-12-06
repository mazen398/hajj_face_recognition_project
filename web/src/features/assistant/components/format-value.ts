import { VERDICT_VAR, formatMs, formatNumber, percent } from '@/lib/format'
import type { NumberFormat, Tone } from '../types'

/** Chart fill per tone, from the design tokens */
export const TONE_VAR: Record<Tone, string> = {
  primary: 'var(--chart-1)',
  brass: 'var(--brass)',
  match: VERDICT_VAR.match,
  review: VERDICT_VAR.review,
  no_match: VERDICT_VAR.no_match,
  muted: 'var(--input)',
}

export function formatValue(value: number, format: NumberFormat) {
  if (format === 'percent') return percent(value)
  if (format === 'ms') return formatMs(value)
  if (format === 'decimal') return value.toFixed(2)
  return formatNumber(Math.round(value))
}
