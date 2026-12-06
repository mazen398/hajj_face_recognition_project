import { dateLocale, isRtl, numberLocale, t } from '@/i18n'
import type { DatasetId, ModelId, RawMetric, Verdict } from './types'

// The label maps below are read at render time, so they follow the current
// language (the app is re-mounted when the language changes).

export const MODEL_LABELS: Record<ModelId, string> = {
  get pca_knn() {
    return t('common:model.pca_knn.label')
  },
  get pca_lda_knn() {
    return t('common:model.pca_lda_knn.label')
  },
  get lbph() {
    return t('common:model.lbph.label')
  },
}

export const MODEL_DESCRIPTIONS: Record<ModelId, string> = {
  get pca_knn() {
    return t('common:model.pca_knn.description')
  },
  get pca_lda_knn() {
    return t('common:model.pca_lda_knn.description')
  },
  get lbph() {
    return t('common:model.lbph.description')
  },
}

export const VERDICT_LABELS: Record<Verdict, string> = {
  get match() {
    return t('common:verdict.match')
  },
  get review() {
    return t('common:verdict.review')
  },
  get no_match() {
    return t('common:verdict.no_match')
  },
}

/** Tailwind text / background classes per verdict (colors come from index.css tokens) */
export const VERDICT_TEXT: Record<Verdict, string> = {
  match: 'text-match',
  review: 'text-review',
  no_match: 'text-no-match',
}
export const VERDICT_BG: Record<Verdict, string> = {
  match: 'bg-match',
  review: 'bg-review',
  no_match: 'bg-no-match',
}
/** CSS variable per verdict, for charts and inline styles */
export const VERDICT_VAR: Record<Verdict, string> = {
  match: 'var(--verdict-match)',
  review: 'var(--verdict-review)',
  no_match: 'var(--verdict-no-match)',
}

export const RAW_METRIC_LABELS: Record<RawMetric, string> = {
  get vote_share() {
    return t('common:rawMetric.vote_share')
  },
  get chi_square_distance() {
    return t('common:rawMetric.chi_square_distance')
  },
}

/**
 * "97.1%". In Arabic the figure is wrapped in a left-to-right isolate (U+2066 ... U+2069),
 * so the sign stays after the number wherever the figure lands inside Arabic text.
 */
export const percent = (value: number | null | undefined, digits = 1) => {
  if (value === null || value === undefined) return '–'
  const text = `${(value * 100).toFixed(digits)}%`
  return isRtl() ? `⁦${text}⁩` : text
}

export const formatRaw = (metric: RawMetric, value: number) =>
  metric === 'vote_share' ? `${(value * 100).toFixed(0)}%` : value.toFixed(1)

export const formatMs = (ms: number | null | undefined) =>
  ms === null || ms === undefined
    ? '–'
    : t('common:units.ms', { value: ms < 10 ? ms.toFixed(1) : String(Math.round(ms)) })

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(dateLocale(), {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })

export const formatNumber = (value: number) => value.toLocaleString(numberLocale())

// ---------------------------------------------------------------------------
// Text that the API sends in English, shown in the current language
// ---------------------------------------------------------------------------

/** Reference set name by id (the API's `label` is English only). */
export const datasetLabel = (id: DatasetId | string) => t(`common:dataset.${id}.label`, { defaultValue: id })
export const datasetDescription = (id: DatasetId | string) =>
  t(`common:dataset.${id}.description`, { defaultValue: '' })

/**
 * Identity name for display. "yaleB07" becomes "Subject 07" or its Arabic
 * equivalent; real names from the in-the-wild set are kept as written.
 */
export function identityName(identity: string, displayName?: string | null) {
  const yale = /^yaleB(\d+)$/i.exec(identity)
  if (yale) return t('common:identity.subject', { number: yale[1] })
  return displayName ?? identity.replace(/^pins_/, '')
}

/** Build stage sent by the API ("Training LBPH", ...), in the current language. */
export function stageLabel(stage: string) {
  const training = /^Training (.+)$/.exec(stage)
  if (training) return t('common:stage.training', { model: training[1] })
  const known: Record<string, string> = {
    'Waiting to start': 'waiting',
    'Reading reference photos': 'reading',
    'Preprocessing reference photos': 'preprocessing',
    'Evaluating LBPH on held-out photos': 'evaluatingLbph',
    Ready: 'ready',
    Failed: 'failed',
  }
  return known[stage] ? t(`common:stage.${known[stage]}`) : stage
}
