// One prepared report object feeds both the on-page preview and the PDF, so the
// two can never show different numbers. A ReportDoc is written in the current
// language. In English every string is plain ASCII because the English PDF uses
// the built-in fonts; the Arabic PDF is an image of the preview.
import { t } from '@/i18n'
import type { DatasetId, ModelId, Verdict } from '@/lib/types'

export type ReportType = 'recognition' | 'evaluation' | 'crowd' | 'brief'

export type Tone = Verdict | 'muted' | 'brass'

export interface Figure {
  label: string
  /** Exactly what is printed, e.g. "97.1%" */
  value: string
  /** When set, the preview counts up to this number and then shows `value` */
  numeric?: { value: number; decimals: number; suffix?: string }
  note?: string
}

export type Cell = string | { text: string; tone: Tone }

export interface Column {
  header: string
  /** 'right' marks a numeric column: right in the English PDF, the end side in the preview */
  align?: 'left' | 'right'
  /** Monospace column (ids, timestamps) */
  mono?: boolean
}

export interface BarItem {
  label: string
  /** Bar length, in the same unit as `max` */
  value: number
  /** Text printed next to the bar */
  display: string
  tone?: Tone
}

export type Block =
  | { kind: 'figures'; items: Figure[] }
  | { kind: 'paragraph'; text: string; tone?: 'muted' }
  | { kind: 'table'; title?: string; columns: Column[]; rows: Cell[][]; emptyText: string }
  | { kind: 'bars'; title?: string; layout: 'rows' | 'columns'; max: number; items: BarItem[]; unit: string }

export interface Section {
  title: string
  /** True when the numbers come from mock/operations rather than the API */
  simulated: boolean
  blocks: Block[]
}

export interface ReportDoc {
  type: ReportType
  title: string
  summary: string
  /** File name part, e.g. "recognition-activity" */
  slug: string
  generatedAt: Date
  filters: { label: string; value: string }[]
  sections: Section[]
}

export interface ReportFilters {
  /** Recognition activity: which reference set's log entries to include */
  logDataset: DatasetId | 'all'
  /** Recognition activity: which algorithm's log entries to include */
  logModel: ModelId | 'all'
  /** Algorithm evaluation and daily brief: which reference set to evaluate */
  evaluationDataset: DatasetId
}

export interface ReportTypeInfo {
  id: ReportType
  /** In the current language (read at render time) */
  readonly title: string
  readonly description: string
  simulated: 'none' | 'all' | 'part'
}

const reportType = (id: ReportType, simulated: ReportTypeInfo['simulated']): ReportTypeInfo => ({
  id,
  simulated,
  get title() {
    return t(`reports:types.${id}.title`)
  },
  get description() {
    return t(`reports:types.${id}.description`)
  },
})

export const REPORT_TYPES: ReportTypeInfo[] = [
  reportType('recognition', 'none'),
  reportType('evaluation', 'none'),
  reportType('crowd', 'all'),
  reportType('brief', 'part'),
]

export type TableBlock = Extract<Block, { kind: 'table' }>

export const cellText = (cell: Cell) => (typeof cell === 'string' ? cell : cell.text)
export const cellTone = (cell: Cell) => (typeof cell === 'string' ? undefined : cell.tone)
