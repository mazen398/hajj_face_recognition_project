// Recognition activity report: built from the real recognition log.
import { t } from '@/i18n'
import { MODEL_LABELS, datasetLabel as setLabel, identityName } from '@/lib/format'
import type {
  DatasetId,
  DatasetSummary,
  LogAggregate,
  LogEntry,
  LogSummary,
  ModelId,
  RecognitionSource,
  Verdict,
} from '@/lib/types'
import type { Block, Cell, Column, ReportDoc, ReportFilters, Section } from '../model'
import {
  SOURCE_TEXT,
  VERDICT_TEXT,
  count,
  countFigure,
  dateTime,
  ms,
  msFigure,
  na,
  pct,
  pctFigure,
  plural,
  shortDateTime,
} from './text'

export const LATEST_ROWS = 25
const MODEL_ORDER: ModelId[] = ['lbph', 'pca_lda_knn', 'pca_knn']
const DATASET_ORDER: DatasetId[] = ['dataset1', 'dataset2']
const VERDICTS: Verdict[] = ['match', 'review', 'no_match']
const SOURCES: RecognitionSource[] = ['upload', 'held_out', 'batch']

export interface RecognitionInput {
  summary: LogSummary
  log: { total: number; items: LogEntry[] }
  datasets: DatasetSummary[] | undefined
  filters: Pick<ReportFilters, 'logDataset' | 'logModel'>
}

/** Everything the report prints, either from the server summary or recomputed for a filter. */
export interface ActivityFigures extends LogAggregate {
  first: string | null
  last: string | null
  byModel: (LogAggregate & { label: string })[]
  byDataset: (LogAggregate & { label: string })[]
  bySource: Record<RecognitionSource, number>
  topIdentities: { datasetLabel: string; displayName: string; count: number }[]
}

function aggregate(rows: LogEntry[]): LogAggregate {
  const verified = rows.filter((row) => row.correct !== null)
  const verifiedCorrect = verified.filter((row) => row.correct).length
  const mean = (pick: (row: LogEntry) => number) =>
    rows.length ? rows.reduce((total, row) => total + pick(row), 0) / rows.length : null
  return {
    total: rows.length,
    verdicts: {
      match: rows.filter((row) => row.verdict === 'match').length,
      review: rows.filter((row) => row.verdict === 'review').length,
      no_match: rows.filter((row) => row.verdict === 'no_match').length,
    },
    mean_confidence: mean((row) => row.confidence),
    mean_duration_ms: mean((row) => row.duration_ms),
    verified: verified.length,
    verified_correct: verifiedCorrect,
    verified_accuracy: verified.length ? verifiedCorrect / verified.length : null,
  }
}

/** Reference set name in the current language (the API's own label is English only). */
export function datasetLabel(_datasets: DatasetSummary[] | undefined, id: DatasetId) {
  return setLabel(id)
}

export function filterRows(rows: LogEntry[], filters: RecognitionInput['filters']) {
  return rows.filter(
    (row) =>
      (filters.logDataset === 'all' || row.dataset === filters.logDataset) &&
      (filters.logModel === 'all' || row.model === filters.logModel),
  )
}

/** Unfiltered: the server summary over the whole log. Filtered: recomputed from the loaded rows. */
export function activityFigures(input: RecognitionInput): ActivityFigures {
  const { summary, log, filters } = input
  const filtered = filters.logDataset !== 'all' || filters.logModel !== 'all'
  if (!filtered) {
    return {
      ...summary,
      first: summary.first_timestamp,
      last: summary.last_timestamp,
      byModel: MODEL_ORDER.flatMap((id) => {
        const row = summary.by_model.find((item) => item.model === id)
        return row && row.total > 0 ? [{ ...row, label: MODEL_LABELS[id] }] : []
      }),
      byDataset: summary.by_dataset.filter((row) => row.total > 0).map((row) => ({ ...row, label: setLabel(row.dataset) })),
      bySource: summary.by_source,
      topIdentities: summary.top_identities.slice(0, 8).map((item) => ({
        datasetLabel: setLabel(item.dataset),
        displayName: identityName(item.identity, item.display_name),
        count: item.count,
      })),
    }
  }

  const rows = filterRows(log.items, filters)
  const identityCounts = new Map<string, { datasetLabel: string; displayName: string; count: number }>()
  for (const row of rows) {
    const key = `${row.dataset}/${row.identity}`
    const current = identityCounts.get(key)
    if (current) current.count += 1
    else {
      identityCounts.set(key, {
        datasetLabel: setLabel(row.dataset),
        displayName: identityName(row.identity, row.display_name),
        count: 1,
      })
    }
  }
  // Rows arrive newest first
  return {
    ...aggregate(rows),
    first: rows.length ? rows[rows.length - 1].timestamp : null,
    last: rows.length ? rows[0].timestamp : null,
    byModel: MODEL_ORDER.map((id) => ({ ...aggregate(rows.filter((row) => row.model === id)), label: MODEL_LABELS[id] })).filter(
      (row) => row.total > 0,
    ),
    byDataset: DATASET_ORDER.map((id) => ({
      ...aggregate(rows.filter((row) => row.dataset === id)),
      label: setLabel(id),
    })).filter((row) => row.total > 0),
    bySource: {
      upload: rows.filter((row) => row.source === 'upload').length,
      held_out: rows.filter((row) => row.source === 'held_out').length,
      batch: rows.filter((row) => row.source === 'batch').length,
    },
    topIdentities: [...identityCounts.values()].sort((a, b) => b.count - a.count).slice(0, 8),
  }
}

export function keyFigureBlock(figures: ActivityFigures): Block {
  return {
    kind: 'figures',
    items: [
      countFigure(
        t('reports:recognition.figures.recognitions'),
        figures.total,
        t('reports:recognition.figures.recognitionsNote'),
      ),
      pctFigure(
        t('reports:recognition.figures.meanConfidence'),
        figures.mean_confidence,
        t('reports:recognition.figures.meanConfidenceNote'),
      ),
      msFigure(
        t('reports:recognition.figures.meanDuration'),
        figures.mean_duration_ms,
        t('reports:recognition.figures.meanDurationNote'),
      ),
      pctFigure(
        t('reports:recognition.figures.verifiedAccuracy'),
        figures.verified_accuracy,
        figures.verified
          ? t('reports:recognition.figures.verifiedNote', {
              correct: count(figures.verified_correct),
              verified: count(figures.verified),
            })
          : t('reports:recognition.figures.verifiedNone'),
      ),
    ],
  }
}

export function verdictBlock(figures: ActivityFigures): Block {
  return {
    kind: 'bars',
    title: t('reports:recognition.verdictSplit'),
    layout: 'rows',
    max: Math.max(1, figures.total),
    unit: t('reports:recognition.verdictUnit'),
    items: VERDICTS.map((verdict) => ({
      label: VERDICT_TEXT[verdict],
      value: figures.verdicts[verdict],
      display: t('reports:recognition.barDisplay', {
        value: count(figures.verdicts[verdict]),
        share: pct(figures.total ? figures.verdicts[verdict] / figures.total : 0),
      }),
      tone: verdict,
    })),
  }
}

const aggregateColumns = (): Column[] => [
  { header: t('reports:recognition.columns.recognitions'), align: 'right' },
  { header: t('reports:recognition.columns.match'), align: 'right' },
  { header: t('reports:recognition.columns.review'), align: 'right' },
  { header: t('reports:recognition.columns.noMatch'), align: 'right' },
  { header: t('reports:recognition.columns.meanConfidence'), align: 'right' },
  { header: t('reports:recognition.columns.meanDuration'), align: 'right' },
  { header: t('reports:recognition.columns.verifiedAccuracy'), align: 'right' },
]

const aggregateCells = (row: LogAggregate): Cell[] => [
  count(row.total),
  count(row.verdicts.match),
  count(row.verdicts.review),
  count(row.verdicts.no_match),
  pct(row.mean_confidence),
  ms(row.mean_duration_ms),
  row.verified
    ? t('reports:recognition.verifiedCell', {
        accuracy: pct(row.verified_accuracy),
        correct: count(row.verified_correct),
        verified: count(row.verified),
      })
    : na(),
]

export function byModelBlock(figures: ActivityFigures): Block {
  return {
    kind: 'table',
    columns: [{ header: t('common:model.picker') }, ...aggregateColumns()],
    rows: figures.byModel.map((row) => [row.label, ...aggregateCells(row)]),
    emptyText: t('reports:recognition.empty.byAlgorithm'),
  }
}

function correctCell(row: LogEntry): Cell {
  if (row.correct === null) return { text: t('reports:recognition.check.unknown'), tone: 'muted' }
  return row.correct
    ? { text: t('reports:recognition.check.correct'), tone: 'match' }
    : { text: t('reports:recognition.check.wrong'), tone: 'no_match' }
}

export function buildRecognitionReport(input: RecognitionInput): ReportDoc {
  const { log, filters } = input
  const figures = activityFigures(input)
  const filtered = filters.logDataset !== 'all' || filters.logModel !== 'all'
  const rows = filterRows(log.items, filters)
  const latest = rows.slice(0, LATEST_ROWS)
  const truncated = filtered && log.total > log.items.length

  const period =
    figures.first && figures.last
      ? plural('reports:recognition.period', figures.total, {
          first: dateTime(figures.first),
          last: dateTime(figures.last),
        })
      : t('reports:recognition.periodNone')
  // Two whole sentences, each translated on its own
  const coverage = truncated
    ? ` ${t('reports:recognition.coverage', { loaded: count(log.items.length), total: count(log.total) })}`
    : ''

  const sections: Section[] = [
    {
      title: t('reports:recognition.sections.summary'),
      simulated: false,
      blocks: [{ kind: 'paragraph', text: period + coverage }, keyFigureBlock(figures), verdictBlock(figures)],
    },
    { title: t('reports:recognition.sections.byAlgorithm'), simulated: false, blocks: [byModelBlock(figures)] },
    {
      title: t('reports:recognition.sections.bySet'),
      simulated: false,
      blocks: [
        {
          kind: 'table',
          columns: [{ header: t('common:dataset.picker') }, ...aggregateColumns()],
          rows: figures.byDataset.map((row) => [row.label, ...aggregateCells(row)]),
          emptyText: t('reports:recognition.empty.bySet'),
        },
      ],
    },
    {
      title: t('reports:recognition.sections.bySource'),
      simulated: false,
      blocks: [
        {
          kind: 'table',
          columns: [
            { header: t('reports:recognition.columns.source') },
            { header: t('reports:recognition.columns.recognitions'), align: 'right' },
            { header: t('reports:recognition.columns.share'), align: 'right' },
          ],
          rows: SOURCES.map((source) => [
            SOURCE_TEXT[source],
            count(figures.bySource[source]),
            pct(figures.total ? figures.bySource[source] / figures.total : 0),
          ]),
          emptyText: t('reports:recognition.empty.bySource'),
        },
        { kind: 'paragraph', tone: 'muted', text: t('reports:recognition.notes.uploads') },
      ],
    },
    {
      title: t('reports:recognition.sections.topIdentities'),
      simulated: false,
      blocks: [
        {
          kind: 'table',
          columns: [
            { header: t('reports:recognition.columns.identity') },
            { header: t('common:dataset.picker') },
            { header: t('reports:recognition.columns.timesReturned'), align: 'right' },
          ],
          rows: figures.topIdentities.map((item) => [item.displayName, item.datasetLabel, count(item.count)]),
          emptyText: t('reports:recognition.empty.topIdentities'),
        },
        { kind: 'paragraph', tone: 'muted', text: t('reports:recognition.notes.nearest') },
      ],
    },
    {
      title: plural('reports:recognition.sections.latest', latest.length),
      simulated: false,
      blocks: [
        {
          kind: 'table',
          columns: [
            { header: t('reports:recognition.columns.time'), mono: true },
            { header: t('common:dataset.picker') },
            { header: t('common:model.picker') },
            { header: t('reports:recognition.columns.source') },
            { header: t('reports:recognition.columns.returnedIdentity') },
            { header: t('reports:recognition.columns.confidence'), align: 'right' },
            { header: t('reports:recognition.columns.verdict') },
            { header: t('reports:recognition.columns.check') },
            { header: t('reports:recognition.columns.duration'), align: 'right' },
          ],
          rows: latest.map((row) => [
            shortDateTime(row.timestamp),
            setLabel(row.dataset),
            MODEL_LABELS[row.model],
            SOURCE_TEXT[row.source],
            identityName(row.identity, row.display_name),
            pct(row.confidence),
            { text: VERDICT_TEXT[row.verdict], tone: row.verdict },
            correctCell(row),
            ms(row.duration_ms),
          ]),
          emptyText: t('reports:recognition.empty.latest'),
        },
      ],
    },
  ]

  return {
    type: 'recognition',
    title: t('reports:types.recognition.title'),
    summary: t('reports:recognition.summary'),
    slug: 'recognition-activity',
    generatedAt: new Date(),
    filters: [
      {
        label: t('common:dataset.picker'),
        value: filters.logDataset === 'all' ? t('reports:filters.allSets') : setLabel(filters.logDataset),
      },
      {
        label: t('common:model.picker'),
        value: filters.logModel === 'all' ? t('reports:filters.allAlgorithms') : MODEL_LABELS[filters.logModel],
      },
    ],
    sections,
  }
}
