// Shared react-query hooks. Query keys are exported so mutations can invalidate them.
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { DatasetId, DatasetSummary } from '@/lib/types'

export const queryKeys = {
  datasets: ['datasets'] as const,
  evaluation: (dataset: DatasetId) => ['evaluation', dataset] as const,
  identities: (dataset: DatasetId, search: string) => ['identities', dataset, search] as const,
  identity: (dataset: DatasetId, identity: string) => ['identity', dataset, identity] as const,
  samples: (dataset: DatasetId, seed: number) => ['samples', dataset, seed] as const,
  /** Prefix of every recognition-log query; invalidate this after a recognition or batch */
  recognitions: ['recognitions'] as const,
  recognitionsSummary: ['recognitions', 'summary'] as const,
}

/**
 * Dataset list; polls every 2s while any dataset is still loading or training.
 * It retries without limit, so isError is never set while the API is down: use
 * isServiceUnreachable(query) to show an unreachable-service message instead of a skeleton.
 */
export function useDatasets() {
  return useQuery({
    queryKey: queryKeys.datasets,
    queryFn: api.datasets,
    refetchInterval: (query) => {
      const data = query.state.data as DatasetSummary[] | undefined
      if (!data) return 3000
      return data.some((d) => d.status !== 'ready' && d.status !== 'error') ? 2000 : false
    },
    retry: true,
    retryDelay: 3000,
  })
}

/** True when the last dataset request failed and nothing has been loaded yet. */
export function isServiceUnreachable(query: { data?: unknown; failureCount: number }) {
  return query.data === undefined && query.failureCount > 0
}

export function useDataset(id: DatasetId) {
  const query = useDatasets()
  return { ...query, dataset: query.data?.find((d) => d.id === id), unreachable: isServiceUnreachable(query) }
}

export function useEvaluation(dataset: DatasetId, enabled = true) {
  return useQuery({
    queryKey: queryKeys.evaluation(dataset),
    queryFn: () => api.evaluation(dataset),
    enabled,
    staleTime: Infinity,
  })
}

/** Recognition log, newest first. Pass refetchInterval (ms) to poll while the tab is visible. */
export function useRecognitionLog(limit = 500, options: { refetchInterval?: number } = {}) {
  return useQuery({
    queryKey: [...queryKeys.recognitions, 'list', limit],
    queryFn: () => api.recognitions({ limit }),
    refetchInterval: options.refetchInterval ?? false,
  })
}

export function useRecognitionSummary() {
  return useQuery({ queryKey: queryKeys.recognitionsSummary, queryFn: api.recognitionsSummary })
}
