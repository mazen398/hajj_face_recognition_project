// Algorithm evaluation report: built from the real held-out evaluation of one reference set.
import { t } from '@/i18n'
import { MODEL_LABELS, RAW_METRIC_LABELS, datasetDescription, datasetLabel, identityName } from '@/lib/format'
import type { DatasetSummary, Evaluation, ModelEvaluation, ModelId, Verdict } from '@/lib/types'
import type { Block, Cell, ReportDoc, Section } from '../model'
import { VERDICT_TEXT, count, countFigure, na, pct, pctFigure } from './text'

const VERDICTS: Verdict[] = ['match', 'review', 'no_match']

export interface EvaluationInput {
  evaluation: Evaluation
  dataset: DatasetSummary
}

/** Models ordered from most to least accurate */
export function rankedModels(evaluation: Evaluation): ModelEvaluation[] {
  return [...evaluation.models].sort((a, b) => b.accuracy - a.accuracy)
}

export function accuracyBlock(evaluation: Evaluation): Block {
  return {
    kind: 'bars',
    title: t('reports:evaluation.heldOutAccuracy'),
    layout: 'rows',
    max: 1,
    unit: t('reports:evaluation.accuracyUnit'),
    items: rankedModels(evaluation).map((model) => ({
      label: MODEL_LABELS[model.model],
      value: model.accuracy,
      display: t('reports:evaluation.accuracyDisplay', {
        accuracy: pct(model.accuracy),
        correct: count(model.correct),
        total: count(model.test_images),
      }),
    })),
  }
}

export function bandsBlock(models: ModelEvaluation[]): Block {
  const rows: Cell[][] = models.flatMap((model) =>
    VERDICTS.map((verdict) => {
      const band = model.verdict_bands.find((item) => item.verdict === verdict)
      return [
        MODEL_LABELS[model.model],
        { text: VERDICT_TEXT[verdict], tone: verdict },
        count(band?.count ?? 0),
        pct(band?.share ?? 0),
        pct(band?.accuracy ?? null),
      ]
    }),
  )
  return {
    kind: 'table',
    columns: [
      { header: t('common:model.picker') },
      { header: t('reports:evaluation.columns.verdictBand') },
      { header: t('reports:evaluation.columns.heldOutPhotos'), align: 'right' },
      { header: t('reports:evaluation.columns.shareOfPhotos'), align: 'right' },
      { header: t('reports:evaluation.columns.accuracyInBand'), align: 'right' },
    ],
    rows,
    emptyText: t('reports:evaluation.empty.bands'),
  }
}

function hardestIdentities(models: ModelEvaluation[]): Cell[][] {
  const byIdentity = new Map<string, { name: string; photos: number; accuracy: Partial<Record<ModelId, number>> }>()
  for (const model of models) {
    for (const item of model.per_identity) {
      const entry = byIdentity.get(item.identity) ?? {
        name: identityName(item.identity, item.display_name),
        photos: item.test_images,
        accuracy: {},
      }
      entry.accuracy[model.model] = item.accuracy
      byIdentity.set(item.identity, entry)
    }
  }
  const mean = (entry: { accuracy: Partial<Record<ModelId, number>> }) => {
    const values = Object.values(entry.accuracy)
    return values.length ? values.reduce((total, value) => total + value, 0) / values.length : 1
  }
  return [...byIdentity.values()]
    .map((entry) => ({ ...entry, mean: mean(entry) }))
    .sort((a, b) => a.mean - b.mean || b.photos - a.photos)
    .slice(0, 10)
    .map((entry) => [
      entry.name,
      count(entry.photos),
      ...models.map((model) => pct(entry.accuracy[model.model] ?? null)),
      pct(entry.mean),
    ])
}

export function buildEvaluationReport({ evaluation, dataset }: EvaluationInput): ReportDoc {
  const models = rankedModels(evaluation)
  const best = models[0]
  const testShare = dataset.test_size ?? 0.2
  const seed = dataset.random_state ?? 42
  const summaries = dataset.models ?? []
  const setName = datasetLabel(evaluation.dataset)

  const sections: Section[] = [
    {
      title: t('reports:evaluation.sections.set'),
      simulated: false,
      blocks: [
        {
          kind: 'paragraph',
          text: t('reports:evaluation.setIntro', { label: setName, description: datasetDescription(evaluation.dataset) }),
        },
        {
          kind: 'figures',
          items: [
            countFigure(t('reports:evaluation.figures.identities'), evaluation.identities),
            countFigure(
              t('reports:evaluation.figures.referencePhotos'),
              evaluation.reference_images,
              t('reports:evaluation.figures.referencePhotosNote'),
            ),
            countFigure(
              t('reports:evaluation.figures.heldOutPhotos'),
              evaluation.held_out_images,
              t('reports:evaluation.figures.heldOutPhotosNote'),
            ),
            pctFigure(t('reports:evaluation.figures.bestAccuracy'), best?.accuracy, best ? MODEL_LABELS[best.model] : undefined),
          ],
        },
      ],
    },
    {
      title: t('reports:evaluation.sections.accuracy'),
      simulated: false,
      blocks: [
        accuracyBlock(evaluation),
        {
          kind: 'table',
          columns: [
            { header: t('common:model.picker') },
            { header: t('reports:evaluation.columns.heldOutPhotos'), align: 'right' },
            { header: t('reports:evaluation.columns.correct'), align: 'right' },
            { header: t('reports:evaluation.columns.accuracy'), align: 'right' },
            { header: t('reports:evaluation.columns.meanConfidence'), align: 'right' },
            { header: t('reports:evaluation.columns.rawScore') },
            { header: t('reports:evaluation.columns.trainingTime'), align: 'right' },
          ],
          rows: models.map((model) => {
            const trained = summaries.find((item) => item.id === model.model)?.train_seconds
            return [
              MODEL_LABELS[model.model],
              count(model.test_images),
              count(model.correct),
              pct(model.accuracy),
              pct(model.mean_confidence),
              t(model.higher_is_better ? 'reports:evaluation.rawHigher' : 'reports:evaluation.rawLower', {
                metric: RAW_METRIC_LABELS[model.raw_metric],
              }),
              trained === undefined ? na() : t('reports:format.seconds', { value: trained.toFixed(2) }),
            ]
          }),
          emptyText: t('reports:evaluation.empty.algorithms'),
        },
      ],
    },
    {
      title: t('reports:evaluation.sections.bands'),
      simulated: false,
      blocks: [{ kind: 'paragraph', text: t('reports:evaluation.notes.bands') }, bandsBlock(models)],
    },
    {
      title: t('reports:evaluation.sections.hardest'),
      simulated: false,
      blocks: [
        {
          kind: 'table',
          columns: [
            { header: t('reports:evaluation.columns.identity') },
            { header: t('reports:evaluation.columns.heldOutPhotos'), align: 'right' },
            ...models.map((model) => ({ header: MODEL_LABELS[model.model], align: 'right' as const })),
            { header: t('reports:evaluation.columns.meanOfThree'), align: 'right' },
          ],
          rows: hardestIdentities(models),
          emptyText: t('reports:evaluation.empty.identities'),
        },
        { kind: 'paragraph', tone: 'muted', text: t('reports:evaluation.notes.hardest') },
      ],
    },
    {
      title: t('reports:evaluation.sections.confusions'),
      simulated: false,
      blocks: [
        {
          kind: 'table',
          columns: [
            { header: t('common:model.picker') },
            { header: t('reports:evaluation.columns.trueIdentity') },
            { header: t('reports:evaluation.columns.returnedAs') },
            { header: t('reports:evaluation.columns.heldOutPhotos'), align: 'right' },
          ],
          rows: models.flatMap((model) =>
            model.top_confusions
              .slice(0, 5)
              .map((item) => [
                MODEL_LABELS[model.model],
                identityName(item.true_identity, item.true_display_name),
                identityName(item.predicted_identity, item.predicted_display_name),
                count(item.count),
              ]),
          ),
          emptyText: t('reports:evaluation.empty.confusions'),
        },
        { kind: 'paragraph', tone: 'muted', text: t('reports:evaluation.notes.confusions') },
      ],
    },
    {
      title: t('reports:evaluation.sections.method'),
      simulated: false,
      blocks: [
        {
          kind: 'paragraph',
          text: t('reports:evaluation.notes.split', {
            reference: Math.round((1 - testShare) * 100),
            heldOut: Math.round(testShare * 100),
            seed,
          }),
        },
        { kind: 'paragraph', text: t('reports:evaluation.notes.calibration') },
        { kind: 'paragraph', text: t('reports:evaluation.notes.nearest') },
      ],
    },
  ]

  return {
    type: 'evaluation',
    title: t('reports:types.evaluation.title'),
    summary: t('reports:evaluation.summary'),
    slug: 'algorithm-evaluation',
    generatedAt: new Date(),
    filters: [{ label: t('common:dataset.picker'), value: setName }],
    sections,
  }
}
