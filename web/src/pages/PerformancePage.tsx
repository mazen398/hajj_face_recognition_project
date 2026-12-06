import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DatasetPicker } from '@/components/shared/DatasetModelPicker'
import { PageBody, PageHeader } from '@/components/shared/PageHeader'
import { Skeleton } from '@/components/ui/skeleton'
import { DatasetComparison } from '@/features/performance/DatasetComparison'
import { DatasetProgress } from '@/features/performance/DatasetProgress'
import { HeadlineComparison, headlineSentence } from '@/features/performance/HeadlineComparison'
import { MethodNote } from '@/features/performance/MethodNote'
import { ModelInspection } from '@/features/performance/ModelInspection'
import { ErrorMessage, ReportSection, StateMessage } from '@/features/performance/Report'
import { apiErrorText, setInline, useCovers } from '@/features/performance/lib'
import { useDatasets, useEvaluation } from '@/hooks/use-platform'
import { stageLabel } from '@/lib/format'
import { usePlatform } from '@/lib/platform-context'
import type { DatasetId, ModelId } from '@/lib/types'

export default function PerformancePage() {
  const { t } = useTranslation('performance')
  const { dataset, model: platformModel } = usePlatform()
  const datasets = useDatasets()
  const current = datasets.data?.find((item) => item.id === dataset)
  const ready = current?.status === 'ready'

  const evaluation = useEvaluation(dataset, ready)
  const covers = useCovers(dataset, ready)

  // The inspected model is remembered per reference set; it starts at the shared selection or the best model.
  const [picked, setPicked] = useState<Partial<Record<DatasetId, ModelId>>>({})
  const inspected: ModelId =
    picked[dataset] ?? (platformModel !== 'all' ? platformModel : (current?.best_model ?? 'lbph'))

  return (
    <>
      <PageHeader
        eyebrow={t('common:nav.recognition')}
        title={t('common:nav.performance')}
        description={t('page.description')}
        actions={<DatasetPicker />}
      />
      <PageBody className="space-y-10">
        {!datasets.data && (datasets.failureCount > 0 || datasets.isError) ? (
          // useDatasets retries without limit, so the query stays pending while the service is down:
          // failureCount is what tells a slow first answer from a failed one.
          <StateMessage tone="error" title={t('page.serviceDown.title')}>
            <ErrorMessage
              error={apiErrorText(datasets.failureReason ?? datasets.error)}
              fallback={t('page.serviceDown.fallback')}
            />{' '}
            {t('page.serviceDown.retry')}
          </StateMessage>
        ) : !datasets.data ? (
          <div className="space-y-4" aria-busy="true" aria-label={t('page.loading')}>
            <Skeleton className="h-6 w-80" />
            <Skeleton className="h-72 w-full" />
            <Skeleton className="h-80 w-full" />
          </div>
        ) : (
          <>
            <ReportSection
              id="headline"
              number="1"
              title={current ? t('page.headline.titleFor', { set: setInline(current.id) }) : t('page.headline.title')}
              lead={ready ? headlineSentence(current) : t('page.headline.pendingLead')}
            >
              {!current ? (
                <StateMessage title={t('page.unknownSet.title')}>{t('page.unknownSet.body')}</StateMessage>
              ) : ready ? (
                <HeadlineComparison dataset={current} />
              ) : (
                <DatasetProgress dataset={current} />
              )}
            </ReportSection>

            <ReportSection id="sets" number="2" title={t('page.sets.title')} lead={t('page.sets.lead')}>
              <DatasetComparison datasets={datasets.data} />
            </ReportSection>

            {ready && (
              <ModelInspection
                evaluation={evaluation.data}
                isLoading={evaluation.isPending}
                error={evaluation.error}
                onRetry={() => void evaluation.refetch()}
                isRetrying={evaluation.isRefetching}
                model={inspected}
                onModelChange={(next) => setPicked((previous) => ({ ...previous, [dataset]: next }))}
                covers={covers.data}
                coversFailed={covers.isError}
                dataset={dataset}
              />
            )}
            {current && !ready && current.status !== 'error' && (
              <StateMessage title={t('page.waiting.title')}>
                {t('page.waiting.body', { stage: stageLabel(current.stage) || t('common:dataset.preparing') })}
              </StateMessage>
            )}

            <ReportSection id="method" number="6" title={t('page.method.title')} lead={t('page.method.lead')}>
              <MethodNote dataset={current} />
            </ReportSection>
          </>
        )}
      </PageBody>
    </>
  )
}
