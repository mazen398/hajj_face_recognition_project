// Answers about measured accuracy and the reference sets. All numbers are REAL:
// they come from the recognition engine's held-out evaluation.
import { t } from '@/i18n'
import { formatNumber } from '@/lib/format'
import type { Block } from '../types'
import {
  SOURCES,
  counted,
  coverOf,
  findModel,
  joinList,
  ltr,
  modelInText,
  modelName,
  pct,
  person,
  ranked,
  setDescription,
  setName,
  setTitle,
  withEngine,
} from './shared'

const trimStop = (text: string) => text.replace(/[.。]$/, '')

export const bestAlgorithm = withEngine(
  'best_algorithm',
  ['accuracyLda', 'whySecondHarder', 'howLbph'],
  (_snapshot, _context, { ready }) => {
    const sentences = ready.map((dataset) => {
      const [best, ...rest] = ranked(dataset)
      const others = rest.map((model) => t('assistant:intents.best_algorithm.other', { model: modelInText(model.id), accuracy: pct(model.accuracy) }))
      const lead = t('assistant:intents.best_algorithm.perSet', {
        set: setName(dataset),
        best: modelInText(best.id),
        correct: formatNumber(best.correct),
        heldOut: counted('heldOutPhotos', best.test_images),
        accuracy: pct(best.accuracy),
      })
      return others.length ? `${lead} ${t('assistant:intents.best_algorithm.followedBy', { others: joinList(others) })}` : lead
    })
    const winners = new Set(ready.map((dataset) => ranked(dataset)[0].id))
    if (ready.length > 1) {
      sentences.push(
        winners.size === 1
          ? t('assistant:intents.best_algorithm.overall', { model: modelInText([...winners][0]) })
          : t('assistant:intents.best_algorithm.noWinner'),
      )
    }
    const weak = ready.filter((dataset) => ranked(dataset)[0].accuracy < 0.5)
    if (weak.length) {
      sentences.push(t('assistant:intents.best_algorithm.weak', { sets: joinList(weak.map(setName)) }))
    }
    return {
      text: sentences.join('\n\n'),
      blocks: ready.map((dataset) => ({
        kind: 'bars',
        caption: t('assistant:intents.best_algorithm.caption', { set: setName(dataset) }),
        format: 'percent',
        items: ranked(dataset).map((model, index) => ({
          label: modelName(model.id),
          value: model.accuracy,
          tone: index === 0 ? 'primary' : 'muted',
        })),
      })),
      sources: [SOURCES.evaluation],
    }
  },
)

export const modelAccuracy = withEngine(
  'model_accuracy',
  ['bestAlgorithm', 'hardestIdentities', 'speed'],
  (_snapshot, context, { ready }) => {
    const id = context.model
    if (!id) return bestAlgorithm(_snapshot, context)
    const rows = ready.flatMap((dataset) => {
      const model = findModel(dataset, id)
      if (!model) return []
      const rank = ranked(dataset).findIndex((entry) => entry.id === id) + 1
      return [{ dataset, model, rank }]
    })
    const sentences = rows.map(({ dataset, model, rank }) =>
      t('assistant:intents.model_accuracy.perSet', {
        set: setName(dataset),
        model: modelInText(model.id),
        correct: formatNumber(model.correct),
        heldOut: counted('heldOutPhotos', model.test_images),
        accuracy: pct(model.accuracy),
        rank,
        models: dataset.models.length,
      }),
    )
    if (rows.some(({ model }) => model.accuracy < 0.5)) {
      sentences.push(t('assistant:intents.model_accuracy.below50'))
    }
    return {
      text: sentences.join('\n\n') || t('assistant:intents.model_accuracy.noEvaluation', { model: modelInText(id) }),
      blocks: rows.length
        ? [
            {
              kind: 'figures',
              caption: t('assistant:intents.model_accuracy.caption', { model: modelName(id) }),
              items: rows.map(({ dataset, model }) => ({
                label: setTitle(dataset),
                value: model.accuracy,
                format: 'percent',
                note: t('assistant:intents.model_accuracy.note', {
                  correct: formatNumber(model.correct),
                  photos: counted('photos', model.test_images),
                }),
              })),
            },
          ]
        : undefined,
      sources: [SOURCES.evaluation],
    }
  },
)

export const compareSets = withEngine(
  'compare_sets',
  ['bestAlgorithm', 'preprocessing', 'notEnrolled'],
  (_snapshot, _context, { allReady }) => {
    const sets = [...allReady].sort((a, b) => ranked(b)[0].accuracy - ranked(a)[0].accuracy)
    const perIdentity = (index: number) => Math.round(sets[index].reference_images / sets[index].identities)
    const table: Block = {
      kind: 'table',
      caption: t('assistant:intents.compare_sets.caption'),
      columns: [{ label: t('assistant:intents.compare_sets.measure') }, ...sets.map((dataset) => ({ label: setTitle(dataset), align: 'right' as const }))],
      rows: [
        [t('assistant:intents.compare_sets.identities'), ...sets.map((dataset) => formatNumber(dataset.identities))],
        [t('assistant:intents.compare_sets.referencePhotos'), ...sets.map((dataset) => formatNumber(dataset.reference_images))],
        [t('assistant:intents.compare_sets.perIdentity'), ...sets.map((_, index) => t('assistant:intents.compare_sets.about', { n: formatNumber(perIdentity(index)) }))],
        [t('assistant:intents.compare_sets.heldOut'), ...sets.map((dataset) => formatNumber(dataset.held_out_images))],
        [t('assistant:intents.compare_sets.chance'), ...sets.map((dataset) => pct(1 / dataset.identities))],
        ...sets[0].models.map((model) => [
          t('assistant:intents.compare_sets.modelAccuracy', { model: modelName(model.id) }),
          ...sets.map((dataset) => {
            const match = findModel(dataset, model.id)
            return { text: pct(match?.accuracy), mono: true, tone: match && match.accuracy >= 0.8 ? ('match' as const) : undefined }
          }),
        ]),
      ],
    }
    if (sets.length < 2) {
      const best = ranked(sets[0])[0]
      return {
        text: t('assistant:intents.compare_sets.onlyOne', { set: setName(sets[0]), model: modelInText(best.id), accuracy: pct(best.accuracy) }),
        blocks: [table],
        sources: [SOURCES.evaluation],
      }
    }
    const [easy, hard] = sets
    const easyBest = ranked(easy)[0]
    const hardBest = ranked(hard)[0]
    return {
      text: [
        t('assistant:intents.compare_sets.gap', {
          easy: setName(easy),
          hard: setName(hard),
          easyAccuracy: pct(easyBest.accuracy),
          easyModel: modelInText(easyBest.id),
          hardAccuracy: pct(hardBest.accuracy),
          hardModel: modelInText(hardBest.id),
        }),
        t('assistant:intents.compare_sets.reasons', {
          hardIdentities: counted('identities', hard.identities),
          easyCount: formatNumber(easy.identities),
          hardChance: pct(1 / hard.identities),
          easyChance: pct(1 / easy.identities),
          easyDescription: trimStop(setDescription(easy) || easy.description),
          hardDescription: trimStop(setDescription(hard) || hard.description),
        }),
        t('assistant:intents.compare_sets.pixels', { size: easy.image_size, hard: setName(hard) }),
      ].join('\n\n'),
      blocks: [table],
      sources: [SOURCES.evaluation, SOURCES.configuration],
    }
  },
)

export const datasetSize = withEngine(
  'dataset_size',
  ['whySecondHarder', 'hardestIdentities', 'preprocessing'],
  (_snapshot, _context, { ready }) => ({
    text: ready
      .map((dataset) =>
        t('assistant:intents.dataset_size.text', {
          count: dataset.reference_images,
          set: setName(dataset),
          photos: counted('photos', dataset.images),
          identities: counted('identities', dataset.identities),
          reference: formatNumber(dataset.reference_images),
          heldOut: formatNumber(dataset.held_out_images),
          referencePhotos: counted('referencePhotos', dataset.reference_images),
          heldOutPhotos: counted('heldOutPhotos', dataset.held_out_images),
        }),
      )
      .join('\n\n'),
    blocks: ready.map((dataset) => ({
      kind: 'figures',
      caption: setTitle(dataset),
      items: [
        { label: t('assistant:intents.dataset_size.identities'), value: dataset.identities, format: 'number' },
        { label: t('assistant:intents.dataset_size.referencePhotos'), value: dataset.reference_images, format: 'number' },
        { label: t('assistant:intents.dataset_size.heldOutPhotos'), value: dataset.held_out_images, format: 'number' },
        { label: t('assistant:intents.dataset_size.allPhotos'), value: dataset.images, format: 'number' },
      ],
    })),
    sources: [SOURCES.configuration],
  }),
)

export const hardestIdentities = withEngine(
  'hardest_identities',
  ['confusions', 'bestAlgorithm', 'needsReview'],
  (snapshot, context, { ready }) => {
    const sentences: string[] = []
    const blocks: Block[] = []
    for (const dataset of ready) {
      const modelId = context.model ?? dataset.best_model ?? ranked(dataset)[0].id
      const evaluation = snapshot.evaluations[dataset.id]?.models.find((model) => model.model === modelId)
      if (!evaluation) {
        sentences.push(t('assistant:intents.hardest_identities.missing', { set: setName(dataset) }))
        continue
      }
      const worst = [...evaluation.per_identity].sort((a, b) => a.accuracy - b.accuracy || b.test_images - a.test_images).slice(0, 5)
      const perfect = evaluation.per_identity.filter((entry) => entry.accuracy === 1).length
      sentences.push(
        t('assistant:intents.hardest_identities.text', {
          set: setName(dataset),
          model: modelInText(evaluation.model),
          name: ltr(person(worst[0].identity, worst[0].display_name)),
          correct: formatNumber(worst[0].correct),
          heldOut: counted('heldOutPhotos', worst[0].test_images),
          accuracy: pct(worst[0].accuracy),
          perfect: formatNumber(perfect),
          identities: counted('identities', evaluation.per_identity.length),
        }),
      )
      blocks.push({
        kind: 'identities',
        caption: t('assistant:intents.hardest_identities.caption', { set: setName(dataset), model: modelName(evaluation.model) }),
        items: worst.map((entry) => ({
          name: person(entry.identity, entry.display_name),
          detail: ltr(`${pct(entry.accuracy)} (${entry.correct}/${entry.test_images})`),
          url: coverOf(snapshot, dataset.id, entry.identity),
        })),
      })
    }
    return { text: sentences.join('\n\n'), blocks, sources: [SOURCES.evaluation] }
  },
)

export const commonConfusions = withEngine(
  'common_confusions',
  ['hardestIdentities', 'confidence', 'accuracyLbph'],
  (snapshot, context, { ready }) => {
    const sentences: string[] = []
    const blocks: Block[] = []
    for (const dataset of ready) {
      const modelId = context.model ?? dataset.best_model ?? ranked(dataset)[0].id
      const evaluation = snapshot.evaluations[dataset.id]?.models.find((model) => model.model === modelId)
      if (!evaluation) {
        sentences.push(t('assistant:intents.common_confusions.missing', { set: setName(dataset) }))
        continue
      }
      const top = evaluation.top_confusions.slice(0, 5)
      const wrong = evaluation.test_images - evaluation.correct
      if (top.length === 0) {
        sentences.push(t('assistant:intents.common_confusions.none', { set: setName(dataset), model: modelInText(evaluation.model) }))
        continue
      }
      sentences.push(
        t('assistant:intents.common_confusions.text', {
          set: setName(dataset),
          model: modelInText(evaluation.model),
          wrong: formatNumber(wrong),
          heldOut: counted('heldOutPhotos', evaluation.test_images),
          truth: ltr(person(top[0].true_identity, top[0].true_display_name)),
          predicted: ltr(person(top[0].predicted_identity, top[0].predicted_display_name)),
          times: counted('times', top[0].count),
        }),
      )
      blocks.push({
        kind: 'table',
        caption: t('assistant:intents.common_confusions.caption', { set: setName(dataset), model: modelName(evaluation.model) }),
        columns: [
          { label: t('assistant:intents.common_confusions.person') },
          { label: t('assistant:intents.common_confusions.namedAs') },
          { label: t('assistant:intents.common_confusions.times'), align: 'right' },
        ],
        rows: top.map((entry) => [
          person(entry.true_identity, entry.true_display_name),
          person(entry.predicted_identity, entry.predicted_display_name),
          { text: formatNumber(entry.count), mono: true },
        ]),
      })
    }
    return { text: sentences.join('\n\n'), blocks, sources: [SOURCES.evaluation] }
  },
)
