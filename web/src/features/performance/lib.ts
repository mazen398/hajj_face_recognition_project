// Helpers shared by the performance report: labels, raw-score formatting, cover lookup.
import { useQuery } from '@tanstack/react-query'
import type { TOptions } from 'i18next'
import { currentLanguage, t } from '@/i18n'
import { ApiError, api } from '@/lib/api'
import { MODEL_LABELS, RAW_METRIC_LABELS, datasetLabel, formatNumber, stageLabel } from '@/lib/format'
import type { DatasetId, ModelEvaluation, ModelId, ModelSummary, RawMetric } from '@/lib/types'

export const MODEL_ORDER: ModelId[] = ['lbph', 'pca_lda_knn', 'pca_knn']

/** Translate a key of the "performance" namespace outside React (takeaway sentences, formatters). */
export const tp = (key: string, options: TOptions = {}): string => t(`performance:${key}`, options)

/** A count for a pluralised sentence: `count` selects the plural form, `n` is the figure as displayed. */
export const counted = (count: number) => ({ count, n: formatNumber(count) })

// English writes a label in lower case in the middle of a sentence; Arabic has no letter case.
const midSentence = (label: string) => (currentLanguage() === 'en' ? label.toLowerCase() : label)

/** Reference set name as written inside a sentence */
export const setInline = (id: DatasetId) => midSentence(datasetLabel(id))

/** Raw metric name as written inside a sentence */
export const metricInline = (metric: RawMetric) => midSentence(RAW_METRIC_LABELS[metric])

/**
 * Model name as written inside a sentence. In Arabic the Latin name ("PCA + LDA + KNN") sits in an
 * isolate, and a line break inside it would split the name across lines in the wrong order, so its
 * spaces become non-breaking there.
 */
export const modelInline = (id: ModelId) =>
  currentLanguage() === 'ar' ? MODEL_LABELS[id].replace(/ /g, ' ') : MODEL_LABELS[id]

/** Difference between two 0-1 rates, in percentage points (the figure only; the sentence names the unit) */
export const points = (a: number, b: number, digits = 1) => (Math.abs(a - b) * 100).toFixed(digits)

/** Axis title for the raw score of a model, with its direction. `chart` picks the wording of the figure. */
export function rawAxisLabel(
  chart: 'reliability' | 'histogram',
  model: Pick<ModelEvaluation, 'raw_metric' | 'higher_is_better'>,
) {
  return tp(`charts.${chart}.xAxis.${model.raw_metric}.${model.higher_is_better ? 'higher' : 'lower'}`)
}

/** One end of a raw-score bin. Narrow bins get one more decimal so labels stay distinct. */
export function formatRawTick(metric: RawMetric, value: number, binWidth: number) {
  if (metric === 'vote_share') return (value * 100).toFixed(binWidth < 0.02 ? 1 : 0)
  return value.toFixed(binWidth < 2 ? 1 : 0)
}

/** A raw-score range in words ("40 to 60"). `withUnit` adds the percent sign of a vote share. */
export function formatRawRange(metric: RawMetric, min: number, max: number, withUnit = false) {
  const width = max - min
  return tp(withUnit && metric === 'vote_share' ? 'charts.range.percent' : 'charts.range.plain', {
    min: formatRawTick(metric, min, width),
    max: formatRawTick(metric, max, width),
  })
}

/** A raw-score range as a compact axis tick ("40-60"); numeric, so it is the same in every language. */
export function formatRawBin(metric: RawMetric, min: number, max: number) {
  const width = max - min
  return `${formatRawTick(metric, min, width)}-${formatRawTick(metric, max, width)}`
}

export interface ParameterRow {
  /** Stable identifier of the parameter, for React keys */
  id: string
  label: string
  value: string
}

/** Readable key parameters from ModelSummary.parameters */
export function parameterRows(model: ModelSummary): ParameterRow[] {
  const p = model.parameters
  const rows: ParameterRow[] = []
  const label = (id: string) => tp(`headline.params.${id}`)
  if (p.pca_components !== undefined) {
    rows.push({
      id: 'pcaComponents',
      label: label('pcaComponents'),
      value:
        typeof p.pca_variance_retained === 'number'
          ? tp('headline.params.pcaComponentsVariance', {
              components: p.pca_components,
              percent: Math.round(p.pca_variance_retained * 100),
            })
          : String(p.pca_components),
    })
  }
  if (p.lda_components !== undefined) {
    rows.push({ id: 'ldaComponents', label: label('ldaComponents'), value: String(p.lda_components) })
  }
  if (p.knn_neighbors !== undefined) {
    rows.push({ id: 'knnNeighbors', label: label('knnNeighbors'), value: String(p.knn_neighbors) })
  }
  if (p.knn_weights !== undefined) {
    const known = p.knn_weights === 'distance' || p.knn_weights === 'uniform'
    rows.push({
      id: 'knnWeights',
      label: label('knnWeights'),
      value: known
        ? tp(`headline.params.knnWeightsValue.${p.knn_weights}`)
        : tp('headline.params.knnWeightsValue.other', { value: p.knn_weights }),
    })
  }
  if (p.radius !== undefined) {
    rows.push({ id: 'radius', label: label('radius'), value: tp('headline.params.radiusValue', { value: p.radius }) })
  }
  if (p.neighbors !== undefined) rows.push({ id: 'neighbors', label: label('neighbors'), value: String(p.neighbors) })
  if (p.grid_x !== undefined && p.grid_y !== undefined) {
    rows.push({ id: 'grid', label: label('grid'), value: tp('headline.params.gridValue', { x: p.grid_x, y: p.grid_y }) })
  }
  return rows
}

export const formatSeconds = (seconds: number) =>
  tp('units.seconds', { value: seconds < 10 ? seconds.toFixed(2) : seconds.toFixed(1) })

export interface ErrorText {
  text: string
  /** True when the text is the English message of the service, shown as received */
  fromServer: boolean
}

/**
 * A request error in the current language. The service answers in English, so the message is
 * rebuilt from the status where it is known and shown as received otherwise.
 */
export function apiErrorText(error: Error | null | undefined, dataset?: DatasetId): ErrorText | null {
  if (!error) return null
  if (error instanceof ApiError) {
    if (error.status === 0) return { text: t('common:errors.unreachable'), fromServer: false }
    const preparing = /is still being prepared: (.*)$/.exec(error.message)
    if (error.status === 503 && preparing && dataset) {
      return {
        text: tp('errors.preparing', { set: datasetLabel(dataset), stage: stageLabel(preparing[1]) }),
        fromServer: false,
      }
    }
  }
  return { text: error.message, fromServer: true }
}

/** Cover photo URL per identity, for the per-identity table and the confusion pairs. */
export function useCovers(dataset: DatasetId, enabled: boolean) {
  return useQuery({
    queryKey: ['performance', 'covers', dataset],
    queryFn: async () => {
      const page = await api.identities(dataset, { limit: 500 })
      return new Map(page.items.map((item) => [item.identity, item.cover.url]))
    },
    enabled,
    staleTime: Infinity,
  })
}

export type CoverMap = Map<string, string> | undefined
