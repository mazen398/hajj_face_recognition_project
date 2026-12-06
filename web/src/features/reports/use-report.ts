// Prepares the single ReportDoc that both the preview and the PDF read.
import { useMemo } from 'react'
import { useDatasets, useEvaluation, useRecognitionLog, useRecognitionSummary } from '@/hooks/use-platform'
import { t } from '@/i18n'
import type { DatasetSummary } from '@/lib/types'
import { buildBriefReport } from './data/brief'
import { buildCrowdReport } from './data/crowd'
import { buildEvaluationReport } from './data/evaluation'
import { buildRecognitionReport } from './data/recognition'
import { errorText } from './data/text'
import type { ReportDoc, ReportFilters, ReportType } from './model'

export type ReportState =
  | { status: 'loading' }
  | { status: 'error'; message: string; retry: () => void }
  /** Recognition activity with an empty log */
  | { status: 'empty' }
  /** The reference set to evaluate is still loading or training */
  | { status: 'preparing'; dataset: DatasetSummary }
  | { status: 'dataset-error'; dataset: DatasetSummary }
  | { status: 'ready'; doc: ReportDoc }

const message = errorText

export function useReport(type: ReportType, filters: ReportFilters): ReportState {
  const datasets = useDatasets()
  const summary = useRecognitionSummary()
  const log = useRecognitionLog(500)

  const evaluationSet = datasets.data?.find((item) => item.id === filters.evaluationDataset)
  const needsEvaluation = type === 'evaluation' || type === 'brief'
  const evaluation = useEvaluation(filters.evaluationDataset, needsEvaluation && evaluationSet?.status === 'ready')

  const { logDataset, logModel } = filters
  // useDatasets retries forever, so it never reaches the error state: read the last failure instead
  const datasetsFailure = datasets.data ? null : (datasets.error ?? datasets.failureReason)

  return useMemo<ReportState>(() => {
    if (type === 'crowd') return { status: 'ready', doc: buildCrowdReport() }

    const logError = summary.error ?? log.error
    const retryLog = () => {
      void summary.refetch()
      void log.refetch()
    }

    if (type === 'recognition') {
      if (logError) {
        return { status: 'error', message: message(logError, t('reports:errors.log')), retry: retryLog }
      }
      if (!summary.data || !log.data) return { status: 'loading' }
      if (summary.data.total === 0) return { status: 'empty' }
      return {
        status: 'ready',
        doc: buildRecognitionReport({
          summary: summary.data,
          log: log.data,
          datasets: datasets.data,
          filters: { logDataset, logModel },
        }),
      }
    }

    if (type === 'evaluation') {
      if (datasetsFailure) {
        return {
          status: 'error',
          message: message(datasetsFailure, t('reports:errors.sets')),
          retry: () => void datasets.refetch(),
        }
      }
      if (!evaluationSet) return { status: 'loading' }
      if (evaluationSet.status === 'error') return { status: 'dataset-error', dataset: evaluationSet }
      if (evaluationSet.status !== 'ready') return { status: 'preparing', dataset: evaluationSet }
      if (evaluation.error) {
        return {
          status: 'error',
          message: message(evaluation.error, t('reports:errors.evaluation')),
          retry: () => void evaluation.refetch(),
        }
      }
      if (!evaluation.data) return { status: 'loading' }
      return { status: 'ready', doc: buildEvaluationReport({ evaluation: evaluation.data, dataset: evaluationSet }) }
    }

    // Daily brief: needs the log; the evaluation part degrades to a sentence when it is unavailable
    if (logError) {
      return { status: 'error', message: message(logError, t('reports:errors.log')), retry: retryLog }
    }
    if (!summary.data || !log.data) return { status: 'loading' }
    if (!datasets.data && !datasetsFailure) return { status: 'loading' }
    if (evaluationSet?.status === 'ready' && evaluation.isPending) return { status: 'loading' }
    return {
      status: 'ready',
      doc: buildBriefReport({
        recognition: {
          summary: summary.data,
          log: log.data,
          datasets: datasets.data,
          filters: { logDataset: 'all', logModel: 'all' },
        },
        evaluation:
          evaluationSet?.status === 'ready' && evaluation.data
            ? { evaluation: evaluation.data, dataset: evaluationSet }
            : null,
        dataset: evaluationSet,
        evaluationError: evaluation.error ? message(evaluation.error, t('reports:errors.evaluationRequest')) : null,
      }),
    }
    // Query objects are new on every render; depend on the values that matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    type,
    logDataset,
    logModel,
    datasets.data,
    datasetsFailure,
    summary.data,
    summary.error,
    log.data,
    log.error,
    evaluationSet,
    evaluation.data,
    evaluation.error,
    evaluation.isPending,
  ])
}
