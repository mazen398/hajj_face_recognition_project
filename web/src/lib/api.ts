// Client for the Python recognition API. All paths are proxied by Vite (/api -> :8000).
import { t } from '@/i18n'
import type {
  BatchResponse,
  DatasetId,
  DatasetSummary,
  Evaluation,
  Health,
  IdentityDetail,
  IdentityPage,
  ImageRef,
  LogEntry,
  LogSummary,
  ModelChoice,
  ModelId,
  RecognitionResponse,
} from './types'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, init)
  } catch {
    throw new ApiError(0, t('common:errors.unreachable'))
  }
  if (!response.ok) {
    let message = response.statusText
    try {
      const body = await response.json()
      if (typeof body?.detail === 'string') message = body.detail
    } catch {
      // keep the status text
    }
    throw new ApiError(response.status, message)
  }
  return response.json() as Promise<T>
}

function form(fields: Record<string, string | number | boolean | Blob | undefined | null>) {
  const data = new FormData()
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) continue
    data.append(key, value instanceof Blob ? value : String(value))
  }
  return data
}

export const api = {
  health: () => request<Health>('/api/health'),
  datasets: () => request<DatasetSummary[]>('/api/datasets'),
  evaluation: (dataset: DatasetId) => request<Evaluation>(`/api/datasets/${dataset}/evaluation`),

  identities: (dataset: DatasetId, options: { search?: string; offset?: number; limit?: number } = {}) => {
    const query = new URLSearchParams()
    if (options.search) query.set('search', options.search)
    if (options.offset) query.set('offset', String(options.offset))
    if (options.limit) query.set('limit', String(options.limit))
    return request<IdentityPage>(`/api/datasets/${dataset}/identities?${query}`)
  },
  identity: (dataset: DatasetId, identity: string) =>
    request<IdentityDetail>(`/api/datasets/${dataset}/identities/${encodeURIComponent(identity)}`),

  /** Random held-out photos (never seen in training) to use as probes */
  samples: (dataset: DatasetId, count = 12, seed?: number) =>
    request<ImageRef[]>(
      `/api/datasets/${dataset}/samples?count=${count}${seed === undefined ? '' : `&seed=${seed}`}`,
    ),

  /** Match an uploaded photo against the reference gallery */
  recognizeFile: (file: File, dataset: DatasetId, model: ModelChoice = 'all', autoCrop = true) =>
    request<RecognitionResponse>('/api/recognize', {
      method: 'POST',
      body: form({ file, dataset, model, auto_crop: autoCrop }),
    }),

  /** Match a held-out dataset photo (ground truth is known, so `correct` is filled in) */
  recognizeSample: (sampleId: number, dataset: DatasetId, model: ModelChoice = 'all') =>
    request<RecognitionResponse>('/api/recognize', {
      method: 'POST',
      body: form({ sample_id: sampleId, dataset, model }),
    }),

  /** Screen `count` random held-out photos (max 300) and log every result */
  batch: (dataset: DatasetId, model: ModelChoice, count: number, seed?: number) =>
    request<BatchResponse>('/api/batch', { method: 'POST', body: form({ dataset, model, count, seed }) }),

  recognitions: (options: { limit?: number; dataset?: DatasetId; model?: ModelId } = {}) => {
    const query = new URLSearchParams()
    if (options.limit) query.set('limit', String(options.limit))
    if (options.dataset) query.set('dataset', options.dataset)
    if (options.model) query.set('model', options.model)
    return request<{ total: number; items: LogEntry[] }>(`/api/recognitions?${query}`)
  },
  recognitionsSummary: () => request<LogSummary>('/api/recognitions/summary'),
  clearRecognitions: () => request<{ cleared: boolean }>('/api/recognitions', { method: 'DELETE' }),
}
