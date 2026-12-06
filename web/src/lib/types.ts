// Types mirroring the Python recognition API (server/app.py, server/engine.py).

export type DatasetId = 'dataset1' | 'dataset2'
export type ModelId = 'pca_knn' | 'pca_lda_knn' | 'lbph'
export type ModelChoice = ModelId | 'all'
export type Verdict = 'match' | 'review' | 'no_match'
export type RawMetric = 'vote_share' | 'chi_square_distance'
export type DatasetStatus = 'pending' | 'loading' | 'training' | 'ready' | 'error'

export interface ModelSummary {
  id: ModelId
  name: string
  /** Held-out test accuracy, 0-1 */
  accuracy: number
  test_images: number
  correct: number
  raw_metric: RawMetric
  train_seconds: number
  parameters: Record<string, number | string>
}

export interface DatasetSummary {
  id: DatasetId
  label: string
  description: string
  status: DatasetStatus
  /** Human readable build stage, e.g. "Training LBPH" */
  stage: string
  /** 0-1 build progress */
  progress: number
  error: string | null
  // The fields below exist only when status === 'ready'
  identities?: number
  images?: number
  reference_images?: number
  held_out_images?: number
  image_size?: number
  features?: number
  test_size?: number
  random_state?: number
  models?: ModelSummary[]
  best_model?: ModelId
  thresholds?: { match: number; review: number }
}

export interface ImageRef {
  sample_id: number
  identity: string
  display_name: string
  /** Relative URL, usable directly in <img src> */
  url: string
  split: 'reference' | 'held_out'
  /** Present on neighbours / candidate references */
  distance?: number
}

export interface Candidate {
  identity: string
  display_name: string
  /** 0-1, comparable within one result (vote share for KNN, calibrated confidence for LBPH) */
  score: number
  raw_value: number
  reference: ImageRef
  reference_count: number
}

export interface ModelResult {
  model: ModelId
  model_name: string
  /** Held-out accuracy of this model on this dataset, 0-1 */
  model_accuracy: number
  identity: string
  display_name: string
  /** Calibrated probability (0-1) that the top match is correct. 0 when the probe is outside the face space (see face_space) */
  confidence: number
  /** Confidence before the face-space safeguard was applied */
  calibrated_confidence: number
  /** Eigenfaces "distance from face space": does the probe resemble the reference face photos? */
  face_space: { error: number; limit: number; typical: number; within: boolean }
  verdict: Verdict
  raw_metric: RawMetric
  raw_value: number
  /** Sentence describing the raw score */
  raw_label: string
  /** Best matching reference photo */
  reference: ImageRef
  /** Ranked identities, best first (1 to 5) */
  candidates: Candidate[]
  /** The 5 closest reference photos regardless of identity */
  neighbors: ImageRef[]
  projection_dimensions: number
  duration_ms: number
  /** Only known for held-out probes; null for uploads */
  correct: boolean | null
}

export interface Probe {
  source: 'upload' | 'held_out'
  filename: string | null
  url: string | null
  sample_id?: number
  ground_truth: string | null
  ground_truth_display_name?: string
  width?: number
  height?: number
  face_detection_available: boolean
  face_detected: boolean
  face_box: { x: number; y: number; width: number; height: number } | null
  cropped: boolean
  /** 192x192 PNG data URL of the 64x64 grayscale image the models actually saw */
  preprocessed: string
  thumbnail: string
}

export interface RecognitionResponse {
  id: string
  timestamp: string
  dataset: DatasetId
  dataset_label: string
  gallery: { identities: number; reference_images: number }
  probe: Probe
  /** Model whose answer is the headline (most accurate on this dataset) */
  best_model: ModelId
  agreement: { models: ModelId[]; count: number; of: number }
  results: ModelResult[]
}

export interface IdentityItem {
  identity: string
  display_name: string
  image_count: number
  reference_count: number
  held_out_count: number
  cover: ImageRef
  accuracy: Record<ModelId, number | null>
}

export interface IdentityPage {
  total: number
  offset: number
  limit: number
  items: IdentityItem[]
}

export interface IdentityDetail {
  identity: string
  display_name: string
  image_count: number
  images: ImageRef[]
  accuracy: Record<ModelId, number | null>
}

export interface PerIdentityAccuracy {
  identity: string
  display_name: string
  test_images: number
  correct: number
  accuracy: number
}

export interface Confusion {
  true_identity: string
  true_display_name: string
  predicted_identity: string
  predicted_display_name: string
  count: number
}

export interface ModelEvaluation {
  model: ModelId
  name: string
  accuracy: number
  test_images: number
  correct: number
  raw_metric: RawMetric
  higher_is_better: boolean
  mean_confidence: number
  per_identity: PerIdentityAccuracy[]
  top_confusions: Confusion[]
  verdict_bands: { verdict: Verdict; count: number; share: number; accuracy: number | null }[]
  calibration: { raw_min: number; raw_max: number; count: number; accuracy: number; mean_confidence: number }[]
  score_histogram: { raw_min: number; raw_max: number; count: number; correct: number }[]
}

export interface Evaluation {
  dataset: DatasetId
  label: string
  held_out_images: number
  reference_images: number
  identities: number
  models: ModelEvaluation[]
}

export interface LogEntry {
  id: string
  timestamp: string
  dataset: DatasetId
  dataset_label: string
  model: ModelId
  model_name: string
  source: RecognitionSource
  batch_id: string | null
  identity: string
  display_name: string
  confidence: number
  verdict: Verdict
  raw_metric: RawMetric
  raw_value: number
  duration_ms: number
  /** Known for held-out and batch probes, null for uploads */
  ground_truth: string | null
  ground_truth_display_name: string | null
  correct: boolean | null
  reference_url: string
  probe_url: string | null
  /** 64x64 PNG data URL; null for batch entries */
  probe_thumbnail: string | null
}

export type RecognitionSource = 'upload' | 'held_out' | 'batch'

export interface LogAggregate {
  total: number
  verdicts: Record<Verdict, number>
  mean_confidence: number | null
  mean_duration_ms: number | null
  /** Entries whose ground truth is known */
  verified: number
  verified_correct: number
  verified_accuracy: number | null
}

export interface LogSummary extends LogAggregate {
  first_timestamp: string | null
  last_timestamp: string | null
  by_model: (LogAggregate & { model: ModelId; model_name: string })[]
  by_dataset: (LogAggregate & { dataset: DatasetId; label: string })[]
  by_source: Record<RecognitionSource, number>
  top_identities: { dataset: DatasetId; identity: string; display_name: string; count: number }[]
}

export interface BatchResponse {
  batch_id: string
  dataset: DatasetId
  screened: number
  duration_ms: number
  models: {
    model: ModelId
    model_name: string
    screened: number
    correct: number
    accuracy: number
    mean_confidence: number
    verdicts: Record<Verdict, number>
  }[]
  entries: LogEntry[]
}

export interface Health {
  status: 'ok'
  face_detection_available: boolean
  datasets: Record<DatasetId, DatasetStatus>
  models: { id: ModelId; name: string }[]
}
