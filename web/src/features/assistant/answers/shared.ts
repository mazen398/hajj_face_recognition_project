// Helpers shared by the answer functions: sources, dataset readiness, small formatters.
// Every helper that returns text calls t() when it is called, never at import time.
import { isRtl, t } from '@/i18n'
import { MODEL_LABELS, datasetDescription, datasetLabel, formatNumber, identityName, percent, stageLabel } from '@/lib/format'
import type { DatasetId, DatasetSummary, ModelId, ModelSummary } from '@/lib/types'
import type { QuestionKey } from '../suggestions'
import type { Answer, Block, QuestionContext, Snapshot, Source } from '../types'

export const SOURCES = {
  get evaluation(): Source {
    return { label: t('assistant:sources.evaluation'), kind: 'real' }
  },
  get configuration(): Source {
    return { label: t('assistant:sources.configuration'), kind: 'real' }
  },
  get log(): Source {
    return { label: t('assistant:sources.log'), kind: 'real' }
  },
  get operations(): Source {
    return { label: t('assistant:sources.operations'), kind: 'simulated' }
  },
}

/** A suggested question in the current language, e.g. for follow-up chips */
export const question = (key: QuestionKey) => t(`assistant:questions.${key}`)
export const questions = (...keys: QuestionKey[]) => keys.map(question)

/**
 * Keeps a Latin fragment (algorithm name, identity, id) in its own order inside
 * an Arabic sentence: wrapped in a left-to-right isolate in RTL, unchanged in LTR.
 * A fragment that itself contains Arabic ("الشخص 20") gets a first-strong isolate instead.
 */
const LRI = String.fromCharCode(0x2066)
const FSI = String.fromCharCode(0x2068)
const PDI = String.fromCharCode(0x2069)
export const ltr = (text: string) => {
  if (!isRtl()) return text
  return `${/[؀-ۿ]/.test(text) ? FSI : LRI}${text}${PDI}`
}

/** A count with its noun, e.g. "12 identities", in the current language's plural form */
export const counted = (key: string, count: number) => t(`assistant:counts.${key}`, { count, n: formatNumber(count) })

/** A dataset that finished building, with the fields that only exist then */
export type ReadyDataset = DatasetSummary & {
  identities: number
  images: number
  reference_images: number
  held_out_images: number
  models: ModelSummary[]
}

export const isReady = (dataset: DatasetSummary): dataset is ReadyDataset =>
  dataset.status === 'ready' && Array.isArray(dataset.models) && dataset.models.length > 0

export const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)
/** Reference set name inside a sentence ("controlled enrolment set") */
export const setName = (dataset: Pick<DatasetSummary, 'id'>) => lower(datasetLabel(dataset.id))
/** Reference set name as a title (block captions, table headers) */
export const setTitle = (dataset: Pick<DatasetSummary, 'id'>) => datasetLabel(dataset.id)
export const setDescription = (dataset: Pick<DatasetSummary, 'id'>) => datasetDescription(dataset.id)
export const modelName = (id: ModelId) => MODEL_LABELS[id]
/** Algorithm name inside a sentence */
export const modelInText = (id: ModelId) => ltr(MODEL_LABELS[id])
/** Identity name for display ("Subject 07" for Yale ids, real names as written) */
export const person = (identity: string, displayName?: string | null) => identityName(identity, displayName)
/** A percentage; isolated in Arabic so it reads "97.1%" rather than "%97.1" */
export const pct = (value: number | null | undefined, digits = 1) => ltr(percent(value, digits))

export const ranked = (dataset: ReadyDataset) => [...dataset.models].sort((a, b) => b.accuracy - a.accuracy)
export const findModel = (dataset: ReadyDataset, id: ModelId) => dataset.models.find((model) => model.id === id)

/** "a", "a and b", "a, b and c" (in Arabic "أ، ب وج") */
export function joinList(items: string[]) {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(t('assistant:list.separator'))}${t('assistant:list.and')}${items[items.length - 1]}`
}

/** Like joinList, for items that are clauses with commas of their own (Arabic separates them with "؛") */
export function joinClauses(items: string[]) {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(t('assistant:list.clauseSeparator'))}${t('assistant:list.clauseAnd')}${items[items.length - 1]}`
}

/** Build stage or status of a set that is not ready, in the current language */
function stageOf(dataset: DatasetSummary) {
  if (dataset.stage) return stageLabel(dataset.stage)
  return t(`assistant:status.dataset.${dataset.status}`, { defaultValue: dataset.status })
}

/** One sentence per dataset that is not ready, with its stage and progress */
export function buildSentence(dataset: DatasetSummary) {
  if (dataset.status === 'error') {
    return dataset.error
      ? t('assistant:engine.failed', { set: setName(dataset), error: dataset.error })
      : t('assistant:engine.failedNoDetail', { set: setName(dataset) })
  }
  return t('assistant:engine.building', {
    set: setName(dataset),
    stage: lower(stageOf(dataset)),
    progress: ltr(`${Math.round(dataset.progress * 100)}%`),
  })
}

export function buildBlock(datasets: DatasetSummary[]): Block {
  return {
    kind: 'build',
    caption: t('assistant:engine.notReadyCaption'),
    items: datasets.map((dataset) => ({
      label: setTitle(dataset),
      status: dataset.status,
      stage: dataset.stage ? stageLabel(dataset.stage) : '',
      progress: dataset.progress,
      error: dataset.error,
    })),
  }
}

interface EngineScope {
  /** Ready datasets the question is about (all of them when none was named) */
  ready: ReadyDataset[]
  /** Every ready dataset, whatever the question named */
  allReady: ReadyDataset[]
}

export type EngineResult = Omit<Answer, 'intent' | 'followUps'> & { followUps?: string[] }
type EngineAnswer = (snapshot: Snapshot, context: QuestionContext, scope: EngineScope) => EngineResult

/**
 * Wraps an answer that needs the recognition engine. Handles the three states
 * every such answer shares: service unreachable, reference set still building,
 * reference set failed.
 */
export function withEngine(intent: string, followUpKeys: QuestionKey[], compute: EngineAnswer) {
  return (snapshot: Snapshot, context: QuestionContext): Answer => {
    const followUps = questions(...followUpKeys)
    if (!snapshot.datasets) {
      return {
        intent,
        text: `${t('assistant:engine.unreachable')} ${snapshot.engineError ?? ''}`.trim(),
        sources: [],
        followUps: questions('pilgrims', 'help'),
      }
    }
    const scoped = snapshot.datasets.filter((dataset) => !context.dataset || dataset.id === context.dataset)
    const ready = scoped.filter(isReady)
    const waiting = scoped.filter((dataset) => !isReady(dataset))
    const allReady = snapshot.datasets.filter(isReady)

    if (ready.length === 0) {
      return {
        intent,
        text: waiting.map(buildSentence).join(' ') || t('assistant:engine.noSet'),
        blocks: waiting.length ? [buildBlock(waiting)] : undefined,
        sources: [SOURCES.configuration],
        followUps,
      }
    }

    const answer = compute(snapshot, context, { ready, allReady })
    if (waiting.length === 0) return { intent, followUps, ...answer }
    return {
      intent,
      followUps,
      ...answer,
      text: `${answer.text}\n\n${waiting.map(buildSentence).join(' ')}`,
      blocks: [...(answer.blocks ?? []), buildBlock(waiting)],
    }
  }
}

export const coverOf = (snapshot: Snapshot, dataset: DatasetId, identity: string) =>
  snapshot.covers[dataset]?.[identity] ?? null
