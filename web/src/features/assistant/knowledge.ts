// Gathers the snapshot the assistant answers from.
// REAL: recognition engine and recognition log, through the API client.
// SIMULATED: operations data from mock/operations (proof of concept only).
import { t } from '@/i18n'
import { ApiError, api } from '@/lib/api'
import type { DatasetId, DatasetSummary } from '@/lib/types'
import { getAlerts, getCheckpoints, getHourlyFlow, getTotals, getZones } from '@/mock/operations'
import type { Snapshot } from './types'

/** The API failure in the current language where its status is known, otherwise the server's own message */
function message(reason: unknown) {
  if (reason instanceof ApiError) {
    if (reason.status === 0) return t('common:errors.unreachable')
    if (reason.status === 503) return t('assistant:engine.preparing')
    return reason.message
  }
  return reason instanceof Error ? reason.message : t('assistant:engine.noAnswer')
}

export async function gatherSnapshot(): Promise<Snapshot> {
  const [datasetsResult, summaryResult, logResult, healthResult] = await Promise.allSettled([
    api.datasets(),
    api.recognitionsSummary(),
    api.recognitions({ limit: 200 }),
    api.health(),
  ])

  const datasets: DatasetSummary[] | null = datasetsResult.status === 'fulfilled' ? datasetsResult.value : null
  const ready = (datasets ?? []).filter((dataset) => dataset.status === 'ready').map((dataset) => dataset.id)

  const evaluations: Snapshot['evaluations'] = {}
  const covers: Snapshot['covers'] = {}
  await Promise.all(
    ready.flatMap((id: DatasetId) => [
      api
        .evaluation(id)
        .then((evaluation) => {
          evaluations[id] = evaluation
        })
        .catch(() => undefined),
      api
        .identities(id, { limit: 200 })
        .then((page) => {
          covers[id] = Object.fromEntries(page.items.map((item) => [item.identity, item.cover.url]))
        })
        .catch(() => undefined),
    ]),
  )

  return {
    takenAt: new Date().toISOString(),
    datasets,
    evaluations,
    covers,
    logSummary: summaryResult.status === 'fulfilled' ? summaryResult.value : null,
    log: logResult.status === 'fulfilled' ? logResult.value.items : null,
    faceDetection: healthResult.status === 'fulfilled' ? healthResult.value.face_detection_available : null,
    engineError: datasetsResult.status === 'rejected' ? message(datasetsResult.reason) : null,
    operations: {
      totals: getTotals(),
      zones: getZones(),
      checkpoints: getCheckpoints(),
      alerts: getAlerts(),
      hourly: getHourlyFlow(),
    },
  }
}
