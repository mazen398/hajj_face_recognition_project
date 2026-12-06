// Answers that explain how the platform works. The explanations are fixed prose;
// every number in them is read from the recognition engine (REAL).
import { t } from '@/i18n'
import { VERDICT_LABELS, formatNumber } from '@/lib/format'
import type { ModelId, Verdict } from '@/lib/types'
import type { Block, Snapshot } from '../types'
import { SOURCES, counted, findModel, joinClauses, joinList, ltr, modelName, pct, ranked, setName, setTitle, withEngine, type ReadyDataset } from './shared'

const whole = (share: number) => ltr(`${Math.round(share * 100)}%`)
const thresholdsOf = (dataset: ReadyDataset) => dataset.thresholds ?? { match: 0.8, review: 0.5 }

function bestEvaluation(snapshot: Snapshot, dataset: ReadyDataset) {
  const id = dataset.best_model ?? ranked(dataset)[0].id
  return snapshot.evaluations[dataset.id]?.models.find((model) => model.model === id)
}

function bandTable(snapshot: Snapshot, dataset: ReadyDataset): Block | null {
  const evaluation = bestEvaluation(snapshot, dataset)
  if (!evaluation) return null
  const { match, review } = thresholdsOf(dataset)
  const range: Record<Verdict, string> = {
    match: t('assistant:intents.bands.rangeMatch', { value: whole(match) }),
    review: t('assistant:intents.bands.rangeReview', { from: whole(review), to: whole(match) }),
    no_match: t('assistant:intents.bands.rangeNoMatch', { value: whole(review) }),
  }
  return {
    kind: 'table',
    caption: t('assistant:intents.bands.caption', { set: setName(dataset), model: modelName(evaluation.model) }),
    columns: [
      { label: t('assistant:intents.bands.verdict') },
      { label: t('assistant:intents.bands.confidence') },
      { label: t('assistant:intents.bands.share'), align: 'right' },
      { label: t('assistant:intents.bands.correct'), align: 'right' },
    ],
    rows: evaluation.verdict_bands.map((band) => [
      { text: VERDICT_LABELS[band.verdict], tone: band.verdict },
      range[band.verdict],
      { text: `${pct(band.share)} (${formatNumber(band.count)})`, mono: true },
      { text: pct(band.accuracy), mono: true },
    ]),
  }
}

export const confidenceExplained = withEngine(
  'confidence',
  ['needsReview', 'notEnrolled', 'bestAlgorithm'],
  (snapshot, _context, { ready }) => {
    const { match, review } = thresholdsOf(ready[0])
    return {
      text: [
        t('assistant:intents.confidence.p1'),
        t('assistant:intents.confidence.p2'),
        t('assistant:intents.confidence.p3', { match: whole(match), review: whole(review) }),
      ].join('\n\n'),
      blocks: ready.flatMap((dataset) => bandTable(snapshot, dataset) ?? []),
      sources: [SOURCES.evaluation, SOURCES.configuration],
    }
  },
)

export const needsReview = withEngine(
  'needs_review',
  ['confidence', 'notEnrolled', 'checkpoints'],
  (snapshot, _context, { ready }) => {
    const { match, review } = thresholdsOf(ready[0])
    const measured = ready.flatMap((dataset) => {
      const band = bestEvaluation(snapshot, dataset)?.verdict_bands.find((entry) => entry.verdict === 'review')
      if (!band) return []
      return [
        band.accuracy === null
          ? t('assistant:intents.needs_review.measured', { set: setName(dataset), share: pct(band.share) })
          : t('assistant:intents.needs_review.measuredWithAccuracy', { set: setName(dataset), share: pct(band.share), accuracy: pct(band.accuracy) }),
      ]
    })
    return {
      text: [
        t('assistant:intents.needs_review.meaning', { review: whole(review), match: whole(match) }),
        measured.join(' '),
        t('assistant:intents.needs_review.operator'),
      ]
        .filter(Boolean)
        .join('\n\n'),
      blocks: ready.flatMap((dataset) => bandTable(snapshot, dataset) ?? []).slice(0, 1),
      sources: [SOURCES.evaluation],
    }
  },
)

export const notEnrolled = withEngine(
  'not_enrolled',
  ['confidence', 'needsReview', 'identitiesEnrolled'],
  (snapshot, _context, { ready }) => {
    const { review } = thresholdsOf(ready[0])
    const enrolled = ready.map((dataset) =>
      t('assistant:intents.not_enrolled.enrolledItem', { identities: counted('identities', dataset.identities), set: setName(dataset) }),
    )
    const lowBand = ready.flatMap((dataset) => {
      const band = bestEvaluation(snapshot, dataset)?.verdict_bands.find((entry) => entry.verdict === 'no_match')
      return band ? [t('assistant:intents.not_enrolled.lowBandItem', { share: pct(band.share), set: setName(dataset) })] : []
    })
    return {
      text: [
        t('assistant:intents.not_enrolled.nearest', { enrolled: joinList(enrolled) }),
        t('assistant:intents.not_enrolled.protection', { review: whole(review) }),
        [
          t('assistant:intents.not_enrolled.calibration'),
          ...(lowBand.length ? [t('assistant:intents.not_enrolled.lowBand', { review: whole(review), list: joinList(lowBand) })] : []),
          t('assistant:intents.not_enrolled.lead'),
        ].join(' '),
      ].join('\n\n'),
      sources: [SOURCES.evaluation, SOURCES.configuration],
    }
  },
)

const accuracyFigures = (ready: ReadyDataset[], id: ModelId): Block => ({
  kind: 'figures',
  caption: modelName(id),
  items: ready.flatMap((dataset) => {
    const model = findModel(dataset, id)
    return model
      ? [{ label: setTitle(dataset), value: model.accuracy, format: 'percent' as const, note: t('assistant:intents.method.heldOutAccuracy') }]
      : []
  }),
})

export const howLbph = withEngine(
  'how_lbph',
  ['accuracyLbph', 'howPca', 'speed'],
  (_snapshot, _context, { ready, allReady }) => {
    const parameters = findModel(allReady[0], 'lbph')?.parameters ?? {}
    const radius = Number(parameters.radius ?? 1)
    const neighbors = Number(parameters.neighbors ?? 8)
    const gridX = Number(parameters.grid_x ?? 8)
    const gridY = Number(parameters.grid_y ?? 8)
    return {
      text: [
        t('assistant:intents.how_lbph.p1', { neighbors, radius }),
        t('assistant:intents.how_lbph.p2', { gridX, gridY, cells: gridX * gridY, values: formatNumber(gridX * gridY * 2 ** neighbors) }),
        t('assistant:intents.how_lbph.p3'),
      ].join('\n\n'),
      blocks: [accuracyFigures(ready, 'lbph')],
      sources: [SOURCES.configuration, SOURCES.evaluation],
    }
  },
)

export const howPca = withEngine(
  'how_pca',
  ['howLda', 'accuracyPca', 'preprocessing'],
  (_snapshot, _context, { ready, allReady }) => {
    const components = allReady.flatMap((dataset) => {
      const count = findModel(dataset, 'pca_knn')?.parameters.pca_components
      return count === undefined ? [] : [t('assistant:intents.how_pca.component', { count: Number(count), set: setName(dataset) })]
    })
    const parameters = findModel(allReady[0], 'pca_knn')?.parameters ?? {}
    const variance = Number(parameters.pca_variance_retained ?? 0.95)
    const k = Number(parameters.knn_neighbors ?? 5)
    return {
      text: [
        t('assistant:intents.how_pca.p1', {
          features: formatNumber(allReady[0].features ?? 4096),
          variance: whole(variance),
          components: joinList(components),
        }),
        t('assistant:intents.how_pca.p2', { k, count: k }),
        t('assistant:intents.how_pca.p3'),
      ].join('\n\n'),
      blocks: [accuracyFigures(ready, 'pca_knn')],
      sources: [SOURCES.configuration, SOURCES.evaluation],
    }
  },
)

export const howLda = withEngine(
  'how_lda',
  ['howPca', 'accuracyLda', 'whySecondHarder'],
  (_snapshot, _context, { ready, allReady }) => {
    const components = allReady.flatMap((dataset) => {
      const count = findModel(dataset, 'pca_lda_knn')?.parameters.lda_components
      return count === undefined
        ? []
        : [t('assistant:intents.how_lda.component', { count: String(count), identities: counted('identities', dataset.identities), set: setName(dataset) })]
    })
    const k = Number(findModel(allReady[0], 'pca_lda_knn')?.parameters.knn_neighbors ?? 5)
    const gaps = ready.flatMap((dataset) => {
      const lda = findModel(dataset, 'pca_lda_knn')
      const pca = findModel(dataset, 'pca_knn')
      if (!lda || !pca) return []
      const delta = (lda.accuracy - pca.accuracy) * 100
      return [t(`assistant:intents.how_lda.${delta >= 0 ? 'adds' : 'loses'}`, { set: setName(dataset), points: Math.abs(delta).toFixed(1) })]
    })
    return {
      text: [
        t('assistant:intents.how_lda.p1'),
        t('assistant:intents.how_lda.p2', { components: joinList(components), k, count: k }),
        gaps.length ? t('assistant:intents.how_lda.p3', { gaps: joinClauses(gaps) }) : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
      blocks: [accuracyFigures(ready, 'pca_lda_knn')],
      sources: [SOURCES.configuration, SOURCES.evaluation],
    }
  },
)

export const preprocessing = withEngine(
  'preprocessing',
  ['howPca', 'howLbph', 'whySecondHarder'],
  (snapshot, _context, { allReady }) => {
    const detection =
      snapshot.faceDetection === true
        ? t('assistant:intents.preprocessing.detectionOn')
        : snapshot.faceDetection === false
          ? t('assistant:intents.preprocessing.detectionOff')
          : t('assistant:intents.preprocessing.detectionUnknown')
    const size = allReady[0].image_size ?? 64
    const features = allReady[0].features ?? size * size
    return {
      text: [
        t('assistant:intents.preprocessing.p1', { size }),
        t('assistant:intents.preprocessing.p2', { features: formatNumber(features), size }),
        `${detection} ${t('assistant:intents.preprocessing.identifyPage')}`,
      ].join('\n\n'),
      blocks: [
        {
          kind: 'figures',
          caption: t('assistant:intents.preprocessing.caption'),
          items: [
            { label: t('assistant:intents.preprocessing.size'), value: size, format: 'number', unit: t('assistant:blocks.px') },
            { label: t('assistant:intents.preprocessing.values'), value: features, format: 'number' },
            { label: t('assistant:intents.preprocessing.channels'), value: 1, format: 'number', note: t('assistant:intents.preprocessing.grayscale') },
          ],
        },
      ],
      sources: [SOURCES.configuration],
    }
  },
)
