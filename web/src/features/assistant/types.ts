// Shapes shared by the assistant's knowledge snapshot, intents and UI.
import type { DatasetId, DatasetStatus, DatasetSummary, Evaluation, LogEntry, LogSummary, ModelId } from '@/lib/types'
import type { Checkpoint, HourlyFlow, OperationsAlert, OperationsTotals, Zone } from '@/mock/operations'
import type { IntentRule } from './matcher'

/** Everything the assistant may answer from, gathered at the moment a question is asked. */
export interface Snapshot {
  takenAt: string
  /** REAL: null when the recognition service could not be reached */
  datasets: DatasetSummary[] | null
  /** REAL: only present for datasets whose status is "ready" */
  evaluations: Partial<Record<DatasetId, Evaluation>>
  /** REAL: identity -> cover photo URL, per dataset */
  covers: Partial<Record<DatasetId, Record<string, string>>>
  /** REAL: recognition log */
  logSummary: LogSummary | null
  log: LogEntry[] | null
  /** REAL: whether the engine has a face detector loaded; null when the health check failed */
  faceDetection: boolean | null
  /** Message from the API client when the recognition service failed */
  engineError: string | null
  /** SIMULATED: proof-of-concept operations data */
  operations: {
    totals: OperationsTotals
    zones: Zone[]
    checkpoints: Checkpoint[]
    alerts: OperationsAlert[]
    hourly: HourlyFlow[]
  }
}

export type Tone = 'primary' | 'brass' | 'match' | 'review' | 'no_match' | 'muted'
export type NumberFormat = 'number' | 'percent' | 'ms' | 'decimal'

export interface Figure {
  label: string
  value: number
  format: NumberFormat
  /** Shown after the value, e.g. "people" */
  unit?: string
  note?: string
}

export type Cell = string | { text: string; tone?: Tone; mono?: boolean }

interface BlockBase {
  caption?: string
  /** True when the block shows simulated operations numbers */
  simulated?: boolean
}

export type Block =
  | (BlockBase & { kind: 'figures'; items: Figure[] })
  | (BlockBase & { kind: 'table'; columns: { label: string; align?: 'left' | 'right' }[]; rows: Cell[][] })
  | (BlockBase & { kind: 'bars'; format: NumberFormat; unit?: string; items: { label: string; value: number; tone?: Tone }[] })
  | (BlockBase & { kind: 'identities'; items: { name: string; detail: string; url: string | null }[] })
  | (BlockBase & {
      kind: 'build'
      items: { label: string; status: DatasetStatus; stage: string; progress: number; error: string | null }[]
    })
  | (BlockBase & { kind: 'topics'; groups: { title: string; questions: string[] }[] })

export interface Source {
  label: string
  kind: 'real' | 'simulated'
}

export interface Answer {
  /** Id of the intent that produced the answer, or "fallback" */
  intent: string
  /** Paragraphs separated by a blank line */
  text: string
  blocks?: Block[]
  sources: Source[]
  followUps: string[]
}

/** What the matcher extracted from the question besides the intent */
export interface QuestionContext {
  /** Normalised question: lower case, punctuation removed */
  normalised: string
  dataset: DatasetId | null
  model: ModelId | null
}

/** A matcher rule (patterns, topic) with the function that answers it, in the current language */
export interface Intent extends IntentRule {
  answer: (snapshot: Snapshot, context: QuestionContext) => Answer
}

export interface Message {
  id: string
  role: 'operator' | 'assistant'
  /** ISO timestamp */
  at: string
  text: string
  answer?: Answer
  /** True only for answers produced in this page session, so restored ones do not replay their reveal */
  fresh?: boolean
}
