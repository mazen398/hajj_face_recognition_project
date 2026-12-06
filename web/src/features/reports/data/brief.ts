// Daily brief: the key figures of the three reports. Real and simulated parts are kept in separate sections.
import { t } from '@/i18n'
import { MODEL_LABELS, datasetLabel, stageLabel } from '@/lib/format'
import type { DatasetSummary } from '@/lib/types'
import type { ReportDoc, Section } from '../model'
import { alertsBlock, crowdFiguresBlock, crowdSnapshot, zonesBlock } from './crowd'
import { accuracyBlock, bandsBlock, rankedModels, type EvaluationInput } from './evaluation'
import { activityFigures, byModelBlock, keyFigureBlock, verdictBlock, type RecognitionInput } from './recognition'
import { pct, plain } from './text'

export interface BriefInput {
  recognition: RecognitionInput
  /** Missing while the reference set is still being prepared or failed to load */
  evaluation: EvaluationInput | null
  /** The reference set chosen for the evaluation part, whatever its status */
  dataset: DatasetSummary | undefined
  /** Set when the reference set is ready but its evaluation request failed */
  evaluationError?: string | null
}

/** One whole sentence per reason the evaluation part has no figures. */
function noFiguresText(dataset: DatasetSummary | undefined, evaluationError: string | null | undefined) {
  if (!dataset) return t('reports:brief.noFigures.unavailable')
  if (dataset.status === 'error') {
    return t('reports:brief.noFigures.setError', { error: plain(dataset.error ?? t('reports:brief.unknownError')) })
  }
  if (dataset.status === 'ready') {
    return t('reports:brief.noFigures.evaluationError', {
      error: plain(evaluationError ?? t('reports:brief.unknownError')),
    })
  }
  return t('reports:brief.noFigures.preparing', {
    stage: plain(dataset.stage ? stageLabel(dataset.stage) : t('reports:brief.waiting')),
    progress: pct(dataset.progress, 0),
  })
}

export function buildBriefReport({ recognition, evaluation, dataset, evaluationError }: BriefInput): ReportDoc {
  const activity = activityFigures({ ...recognition, filters: { logDataset: 'all', logModel: 'all' } })

  const activitySection: Section = {
    title: t('reports:types.recognition.title'),
    simulated: false,
    blocks:
      activity.total > 0
        ? [keyFigureBlock(activity), verdictBlock(activity), byModelBlock(activity)]
        : [{ kind: 'paragraph', text: t('reports:brief.logEmpty') }],
  }

  const setName = dataset ? datasetLabel(dataset.id) : t('reports:brief.selectedSet')
  let evaluationSection: Section
  if (evaluation) {
    const best = rankedModels(evaluation.evaluation)[0]
    evaluationSection = {
      title: t('reports:brief.accuracyOn', { set: datasetLabel(evaluation.evaluation.dataset) }),
      simulated: false,
      blocks: [
        accuracyBlock(evaluation.evaluation),
        ...(best
          ? [
              {
                kind: 'paragraph' as const,
                text: t('reports:brief.bestBands', { model: MODEL_LABELS[best.model], accuracy: pct(best.accuracy) }),
              },
              bandsBlock([best]),
            ]
          : []),
        { kind: 'paragraph', tone: 'muted', text: t('reports:brief.nearest') },
      ],
    }
  } else {
    evaluationSection = {
      title: t('reports:brief.accuracyOn', { set: setName }),
      simulated: false,
      blocks: [{ kind: 'paragraph', text: noFiguresText(dataset, evaluationError) }],
    }
  }

  const snapshot = crowdSnapshot()
  const loaded = snapshot.zones.filter((zone) => zone.status !== 'normal')

  return {
    type: 'brief',
    title: t('reports:types.brief.title'),
    summary: t('reports:brief.summary'),
    slug: 'daily-brief',
    generatedAt: new Date(),
    filters: [
      { label: t('reports:brief.filterLog'), value: t('reports:brief.filterLogValue') },
      { label: t('reports:brief.filterSet'), value: setName },
    ],
    sections: [
      activitySection,
      evaluationSection,
      {
        title: t('reports:types.crowd.title'),
        simulated: true,
        blocks: [
          crowdFiguresBlock(snapshot),
          { ...zonesBlock(loaded, t('reports:brief.noLoadedZones')), title: t('reports:brief.zonesAbove') },
          { ...alertsBlock(snapshot, true), title: t('reports:brief.openAlerts') },
        ],
      },
    ],
  }
}
