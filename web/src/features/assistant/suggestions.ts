// Suggested questions, grouped by topic. Every question here is covered by an intent.
//
// Questions are stored as keys under "assistant:questions.*" so they are shown,
// asked and matched in the current language. This file has no dependency on the
// translation runtime, so web/scripts/check-assistant-ar.ts can read it directly.
import type { IntentId } from './matcher'

/** Every question the assistant offers (suggestions and follow-up chips), with the intent it must reach */
export const QUESTION_INTENT = {
  bestAlgorithm: 'best_algorithm',
  confidence: 'confidence',
  needsReview: 'needs_review',
  notEnrolled: 'not_enrolled',
  howLbph: 'how_lbph',
  logSummary: 'log_summary',
  speed: 'speed',
  datasetSize: 'dataset_size',
  whySecondHarder: 'compare_sets',
  hardestIdentities: 'hardest_identities',
  confusions: 'common_confusions',
  preprocessing: 'preprocessing',
  busiestZone: 'busiest_zone',
  zoneStatus: 'zone_status',
  checkpoints: 'checkpoints',
  alerts: 'alerts',
  peakHour: 'peak_hour',
  pilgrims: 'pilgrims_on_site',
  accuracyLda: 'model_accuracy',
  accuracyPca: 'model_accuracy',
  accuracyLbph: 'model_accuracy',
  help: 'help',
  identitiesEnrolled: 'dataset_size',
  howPca: 'how_pca',
  howLda: 'how_lda',
  topIdentities: 'top_identities',
  screened: 'screened_today',
} as const satisfies Record<string, IntentId>

export type QuestionKey = keyof typeof QUESTION_INTENT

export type SuggestionGroupId = 'recognition' | 'reference' | 'operations'

export interface SuggestionGroup {
  /** Title and note live under "assistant:suggestions.<id>" */
  id: SuggestionGroupId
  simulated: boolean
  questions: QuestionKey[]
}

export const SUGGESTIONS: SuggestionGroup[] = [
  {
    id: 'recognition',
    simulated: false,
    questions: ['bestAlgorithm', 'confidence', 'needsReview', 'notEnrolled', 'howLbph', 'logSummary', 'speed'],
  },
  {
    id: 'reference',
    simulated: false,
    questions: ['datasetSize', 'whySecondHarder', 'hardestIdentities', 'confusions', 'preprocessing'],
  },
  {
    id: 'operations',
    simulated: true,
    questions: ['busiestZone', 'zoneStatus', 'checkpoints', 'alerts', 'peakHour', 'pilgrims'],
  },
]
