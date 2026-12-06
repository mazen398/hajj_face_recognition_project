// Scripted intent matcher. Not a language model: every intent is a set of
// keyword patterns (English and Arabic, see matcher.ts) plus an answer function
// that fills a template from the snapshot, in the current language.
import { t } from '@/i18n'
import { bestAlgorithm, commonConfusions, compareSets, datasetSize, hardestIdentities, modelAccuracy } from './answers/accuracy'
import { fallback, greeting, help } from './answers/general'
import { logSummary, recognitionSpeed, topIdentities } from './answers/log'
import { confidenceExplained, howLbph, howLda, howPca, needsReview, notEnrolled, preprocessing } from './answers/method'
import { busiestZone, checkpointStatus, openAlerts, peakHour, pilgrimsOnSite, screenedToday, zoneStatus } from './answers/operations'
import { questions } from './answers/shared'
import { INTENT_RULES, matchRule, type IntentId } from './matcher'
import type { Answer, Intent, QuestionContext, Snapshot } from './types'

export { MATCH_THRESHOLD, normalise, readQuestion, scoreIntent } from './matcher'

const ANSWERS: Record<IntentId, Intent['answer']> = {
  best_algorithm: bestAlgorithm,
  model_accuracy: modelAccuracy,
  compare_sets: compareSets,
  dataset_size: datasetSize,
  confidence: confidenceExplained,
  needs_review: needsReview,
  not_enrolled: notEnrolled,
  how_lbph: howLbph,
  how_pca: howPca,
  how_lda: howLda,
  preprocessing,
  log_summary: logSummary,
  top_identities: topIdentities,
  hardest_identities: hardestIdentities,
  common_confusions: commonConfusions,
  speed: recognitionSpeed,
  peak_hour: peakHour,
  busiest_zone: busiestZone,
  zone_status: zoneStatus,
  checkpoints: checkpointStatus,
  alerts: openAlerts,
  pilgrims_on_site: pilgrimsOnSite,
  screened_today: screenedToday,
  help,
  greeting,
}

export const INTENTS: Intent[] = INTENT_RULES.map((rule) => ({ ...rule, answer: ANSWERS[rule.id] }))

/** The best intent for a question, or null when nothing reaches the threshold */
export function matchIntent(question: string): { intent: Intent | null; score: number; context: QuestionContext } {
  const { rule, score, context } = matchRule(question)
  return { intent: rule ? { ...rule, answer: ANSWERS[rule.id] } : null, score, context }
}

/** Answer a question from a snapshot. Never throws: a failing template becomes a plain message. */
export function answerQuestion(question: string, snapshot: Snapshot): Answer {
  const { intent, context } = matchIntent(question)
  if (!intent) return fallback(snapshot)
  try {
    return intent.answer(snapshot, context)
  } catch {
    return {
      intent: intent.id,
      text: t('assistant:engine.couldNotBuild'),
      sources: [],
      followUps: questions('help'),
    }
  }
}
