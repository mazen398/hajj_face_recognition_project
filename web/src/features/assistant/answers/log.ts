// Answers computed from the recognition log (REAL: every match run on the platform is logged).
import { t } from '@/i18n'
import { VERDICT_LABELS, formatMs, formatNumber } from '@/lib/format'
import type { Verdict } from '@/lib/types'
import type { Answer, Block, QuestionContext, Snapshot } from '../types'
import { SOURCES, counted, coverOf, isReady, joinList, ltr, modelInText, modelName, pct, person, questions, setTitle } from './shared'

const VERDICTS: Verdict[] = ['match', 'review', 'no_match']
const SPLIT_KEY: Record<Verdict, string> = { match: 'splitMatch', review: 'splitReview', no_match: 'splitNoMatch' }

function logUnavailable(intent: string, snapshot: Snapshot): Answer {
  return {
    intent,
    text: `${t('assistant:log.unavailable')} ${snapshot.engineError ?? ''}`.trim(),
    sources: [],
    followUps: questions('pilgrims', 'help'),
  }
}

function logEmpty(intent: string): Answer {
  return {
    intent,
    text: t('assistant:log.empty'),
    sources: [SOURCES.log],
    followUps: questions('bestAlgorithm', 'confidence', 'help'),
  }
}

export function logSummary(snapshot: Snapshot): Answer {
  const intent = 'log_summary'
  const summary = snapshot.logSummary
  if (!summary) return logUnavailable(intent, snapshot)
  if (summary.total === 0) return logEmpty(intent)

  const split = VERDICTS.map((verdict) => t(`assistant:intents.log_summary.${SPLIT_KEY[verdict]}`, { n: formatNumber(summary.verdicts[verdict]) }))
  const verified =
    summary.verified > 0
      ? t('assistant:intents.log_summary.verified', {
          verified: formatNumber(summary.verified),
          correct: formatNumber(summary.verified_correct),
          accuracy: pct(summary.verified_accuracy),
        })
      : t('assistant:intents.log_summary.notVerified')
  const blocks: Block[] = [
    {
      kind: 'figures',
      caption: t('assistant:intents.log_summary.caption'),
      items: [
        { label: t('assistant:intents.log_summary.recognitions'), value: summary.total, format: 'number' },
        ...(summary.mean_confidence === null
          ? []
          : [{ label: t('assistant:intents.log_summary.meanConfidenceLabel'), value: summary.mean_confidence, format: 'percent' as const }]),
        ...(summary.verified_accuracy === null
          ? []
          : [
              {
                label: t('assistant:intents.log_summary.verifiedAccuracy'),
                value: summary.verified_accuracy,
                format: 'percent' as const,
                note: t('assistant:intents.log_summary.verifiedNote', { n: formatNumber(summary.verified) }),
              },
            ]),
        ...(summary.mean_duration_ms === null
          ? []
          : [{ label: t('assistant:intents.log_summary.meanDuration'), value: summary.mean_duration_ms, format: 'ms' as const }]),
      ],
    },
    {
      kind: 'bars',
      caption: t('assistant:intents.log_summary.splitCaption'),
      format: 'number',
      items: VERDICTS.map((verdict) => ({ label: VERDICT_LABELS[verdict], value: summary.verdicts[verdict], tone: verdict })),
    },
  ]
  const models = summary.by_model.filter((entry) => entry.total > 0)
  if (models.length > 1) {
    blocks.push({
      kind: 'table',
      caption: t('assistant:intents.log_summary.byAlgorithm'),
      columns: [
        { label: t('assistant:intents.log_summary.algorithm') },
        { label: t('assistant:intents.log_summary.recognitions'), align: 'right' },
        { label: t('assistant:intents.log_summary.meanConfidenceLabel'), align: 'right' },
        { label: t('assistant:intents.log_summary.verifiedAccuracy'), align: 'right' },
      ],
      rows: models.map((entry) => [
        modelName(entry.model),
        { text: formatNumber(entry.total), mono: true },
        { text: pct(entry.mean_confidence), mono: true },
        { text: entry.verified ? pct(entry.verified_accuracy) : t('assistant:intents.log_summary.notVerifiedCell'), mono: true },
      ]),
    })
  }
  const holds = t('assistant:intents.log_summary.holds', { recognitions: counted('recognitions', summary.total), split: joinList(split) })
  return {
    intent,
    text: [
      summary.mean_confidence === null
        ? holds
        : `${holds} ${t('assistant:intents.log_summary.meanConfidence', { value: pct(summary.mean_confidence) })}`,
      verified,
    ].join('\n\n'),
    blocks,
    sources: [SOURCES.log],
    followUps: questions('topIdentities', 'speed', 'needsReview'),
  }
}

export function topIdentities(snapshot: Snapshot): Answer {
  const intent = 'top_identities'
  const summary = snapshot.logSummary
  if (!summary) return logUnavailable(intent, snapshot)
  if (summary.total === 0 || summary.top_identities.length === 0) return logEmpty(intent)

  const top = summary.top_identities.slice(0, 6)
  return {
    intent,
    text: t('assistant:intents.top_identities.text', {
      name: ltr(person(top[0].identity, top[0].display_name)),
      times: counted('times', top[0].count),
      total: counted('loggedRecognitions', summary.total),
    }),
    blocks: [
      {
        kind: 'identities',
        caption: t('assistant:intents.top_identities.caption'),
        items: top.map((entry) => ({
          name: person(entry.identity, entry.display_name),
          detail: t('assistant:intents.top_identities.detail', { matches: counted('matches', entry.count), set: setTitle({ id: entry.dataset }) }),
          url: coverOf(snapshot, entry.dataset, entry.identity),
        })),
      },
    ],
    sources: [SOURCES.log],
    followUps: questions('logSummary', 'hardestIdentities', 'confusions'),
  }
}

export function recognitionSpeed(snapshot: Snapshot, _context: QuestionContext): Answer {
  const intent = 'speed'
  if (!snapshot.datasets && !snapshot.logSummary) return logUnavailable(intent, snapshot)

  const paragraphs: string[] = []
  const blocks: Block[] = []
  const timed = (snapshot.logSummary?.by_model ?? []).filter((entry) => entry.total > 0 && entry.mean_duration_ms !== null)
  if (timed.length) {
    const fastest = [...timed].sort((a, b) => (a.mean_duration_ms ?? 0) - (b.mean_duration_ms ?? 0))
    paragraphs.push(
      t('assistant:intents.speed.measured', {
        list: joinList(fastest.map((entry) => t('assistant:intents.speed.item', { time: formatMs(entry.mean_duration_ms), model: modelInText(entry.model) }))),
        recognitions: counted(
          'loggedRecognitions',
          fastest.reduce((total, entry) => total + entry.total, 0),
        ),
      }),
    )
    blocks.push({
      kind: 'bars',
      caption: t('assistant:intents.speed.barsCaption'),
      format: 'ms',
      items: fastest.map((entry, index) => ({ label: modelName(entry.model), value: entry.mean_duration_ms ?? 0, tone: index === 0 ? 'primary' : 'muted' })),
    })
  } else {
    paragraphs.push(t('assistant:intents.speed.none'))
  }

  const ready = (snapshot.datasets ?? []).filter(isReady)
  if (ready.length) {
    paragraphs.push(t('assistant:intents.speed.training'))
    blocks.push({
      kind: 'table',
      caption: t('assistant:intents.speed.tableCaption'),
      columns: [{ label: t('assistant:intents.speed.algorithm') }, ...ready.map((dataset) => ({ label: setTitle(dataset), align: 'right' as const }))],
      rows: ready[0].models.map((model) => [
        modelName(model.id),
        ...ready.map((dataset) => {
          const match = dataset.models.find((entry) => entry.id === model.id)
          return {
            text: match ? t('assistant:intents.speed.seconds', { value: match.train_seconds.toFixed(1) }) : t('assistant:intents.speed.notAvailable'),
            mono: true,
          }
        }),
      ]),
    })
  }
  return {
    intent,
    text: paragraphs.join('\n\n'),
    blocks,
    sources: [...(timed.length ? [SOURCES.log] : []), ...(ready.length ? [SOURCES.configuration] : [])],
    followUps: questions('bestAlgorithm', 'howLbph', 'logSummary'),
  }
}
