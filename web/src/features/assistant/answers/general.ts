// Greeting, help and the fallback used when no intent matches.
import { t } from '@/i18n'
import { SUGGESTIONS } from '../suggestions'
import type { Answer, Block, QuestionContext, Snapshot } from '../types'
import { SOURCES, counted, isReady, joinList, question, questions, setName } from './shared'

const topics = (): Block => ({
  kind: 'topics',
  caption: t('assistant:intents.general.topicsCaption'),
  groups: SUGGESTIONS.map((group) => ({ title: t(`assistant:suggestions.${group.id}.title`), questions: group.questions.map(question) })),
})

/** One sentence describing what is loaded right now, computed from the snapshot */
function coverage(snapshot: Snapshot) {
  if (!snapshot.datasets) return t('assistant:intents.general.coverage.unreachable')
  const ready = snapshot.datasets.filter(isReady)
  const waiting = snapshot.datasets.filter((dataset) => !isReady(dataset))
  const logged = snapshot.logSummary?.total
  const log = logged === undefined ? '' : t('assistant:intents.general.coverage.log', { recognitions: counted('recognitions', logged) })
  const readyText = joinList(
    ready.map((dataset) =>
      t('assistant:intents.general.coverage.readySet', {
        set: setName(dataset),
        identities: counted('identities', dataset.identities),
        photos: counted('referencePhotos', dataset.reference_images),
      }),
    ),
  )
  const waitingText = joinList(waiting.map(setName))
  if (ready.length && waiting.length) {
    return t('assistant:intents.general.coverage.readyAndWaiting', { count: waiting.length, ready: readyText, waiting: waitingText, log })
  }
  if (ready.length) return t('assistant:intents.general.coverage.readyOnly', { ready: readyText, log })
  if (waiting.length) return t('assistant:intents.general.coverage.waitingOnly', { count: waiting.length, waiting: waitingText, log })
  return t('assistant:intents.general.coverage.noneLoaded', { log })
}

export function help(snapshot: Snapshot): Answer {
  return {
    intent: 'help',
    text: [t('assistant:intents.help.text'), coverage(snapshot)].join('\n\n'),
    blocks: [topics()],
    sources: [SOURCES.configuration, SOURCES.log, SOURCES.operations],
    followUps: questions('bestAlgorithm', 'logSummary', 'busiestZone'),
  }
}

/** "السلام عليكم" / "salam" gets the customary reply; other greetings a plain welcome */
const SALAM = /سلام|salaa?m/

export function greeting(snapshot: Snapshot, context?: QuestionContext): Answer {
  const opening = context && SALAM.test(context.normalised) ? 'salam' : 'text'
  return {
    intent: 'greeting',
    text: `${t(`assistant:intents.greeting.${opening}`)} ${coverage(snapshot)}`,
    sources: [SOURCES.configuration, SOURCES.log],
    followUps: questions('help', 'bestAlgorithm', 'busiestZone'),
  }
}

export function fallback(_snapshot: Snapshot): Answer {
  return {
    intent: 'fallback',
    text: t('assistant:intents.fallback.text'),
    blocks: [topics()],
    sources: [],
    followUps: questions('bestAlgorithm', 'confidence', 'alerts'),
  }
}
