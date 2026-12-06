// Formatters for report content. In English every helper returns plain ASCII, because the
// English PDF uses the built-in fonts. In Arabic the same helpers return Arabic text: the
// Arabic PDF is an image of the preview, so it has no such limit.
import { currentLanguage, dateLocale, isRtl, numberLocale, t } from '@/i18n'
import { ApiError } from '@/lib/api'
import { VERDICT_LABELS } from '@/lib/format'
import type { RecognitionSource, Verdict } from '@/lib/types'
import type { Figure } from '../model'

/** "n/a" in the current language */
export const na = () => t('reports:format.na')

/** Western digits with thousands separators in both languages */
export const count = (value: number) => Math.round(value).toLocaleString(numberLocale())

/** Translation with a plural: `{{count}}` picks the form, `{{formatted}}` is the number as printed. */
export const plural = (key: string, value: number, values: Record<string, string | number> = {}) =>
  t(key, { ...values, count: Math.round(value), formatted: count(value) })

export const pct = (value: number | null | undefined, digits = 1) =>
  value === null || value === undefined ? na() : `${(value * 100).toFixed(digits)}%`

export const ms = (value: number | null | undefined) =>
  value === null || value === undefined ? na() : t('common:units.ms', { value: value.toFixed(1) })

export const signed = (value: number) => `${value > 0 ? '+' : ''}${count(value)}`

/** "27 Nov 2026, 14:05:09" in the viewer's time zone */
export const dateTime = (value: string | Date) =>
  new Date(value).toLocaleString(dateLocale(), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })

export const shortDateTime = (value: string) =>
  new Date(value).toLocaleString(dateLocale(), {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })

export const VERDICT_TEXT: Record<Verdict, string> = VERDICT_LABELS

export const SOURCE_TEXT: Record<RecognitionSource, string> = {
  get upload() {
    return t('reports:source.upload')
  },
  get held_out() {
    return t('reports:source.held_out')
  },
  get batch() {
    return t('reports:source.batch')
  },
}

/** Replaces the few non-ASCII characters that appear in source data and drops the rest. English PDF only. */
export function ascii(text: string) {
  return text
    .replace(/²/g, '2')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/·/g, '-')
    .replace(/[^\x20-\x7e]/g, '')
}

/** Source text for a report: ASCII in English (for the PDF fonts), untouched in Arabic. */
export const plain = (text: string) => (isRtl() ? text : ascii(text))

/**
 * Message for a failed request in the current language. The server writes its messages in
 * English, so known cases are translated by status and the rest falls back to the server text.
 */
export function errorText(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    if (error.status === 0) return t('common:errors.unreachable')
    if (error.status === 503 && currentLanguage() !== 'en') return t('reports:errors.preparing')
  }
  return error instanceof Error && error.message ? error.message : fallback
}

export function countFigure(label: string, value: number, note?: string): Figure {
  return { label, value: count(value), numeric: { value: Math.round(value), decimals: 0 }, note }
}

export function pctFigure(label: string, value: number | null | undefined, note?: string): Figure {
  if (value === null || value === undefined) return { label, value: na(), note }
  return { label, value: pct(value), numeric: { value: Number((value * 100).toFixed(1)), decimals: 1, suffix: '%' }, note }
}

export function msFigure(label: string, value: number | null | undefined, note?: string): Figure {
  if (value === null || value === undefined) return { label, value: na(), note }
  const text = ms(value)
  const number = value.toFixed(1)
  // The count-up needs "number + suffix"; skip it if a language ever puts the unit first
  if (!text.startsWith(number)) return { label, value: text, note }
  return { label, value: text, numeric: { value: Number(number), decimals: 1, suffix: text.slice(number.length) }, note }
}
