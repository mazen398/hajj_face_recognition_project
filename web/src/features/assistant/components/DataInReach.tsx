import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { DemoDataNote } from '@/components/shared/PageHeader'
import { useDatasets, useRecognitionSummary } from '@/hooks/use-platform'
import { datasetLabel, formatNumber, stageLabel } from '@/lib/format'
import type { DatasetSummary } from '@/lib/types'
import { getCheckpoints, getZones } from '@/mock/operations'
import { counted } from '../answers/shared'

function Item({ name, tag, children }: { name: string; tag?: ReactNode; children: ReactNode }) {
  return (
    <li className="py-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[0.8125rem] font-medium">{name}</span>
        {tag}
      </div>
      <div className="mt-0.5 text-xs text-muted-foreground">{children}</div>
    </li>
  )
}

function RealTag() {
  const { t } = useTranslation('assistant')
  return (
    <span className="inline-flex rounded-sm border border-match/40 px-2 py-0.5 font-mono text-[0.6875rem] uppercase tracking-wider text-match">
      {t('transcript.real')}
    </span>
  )
}

function DatasetState({ dataset }: { dataset: DatasetSummary }) {
  const { t } = useTranslation('assistant')
  if (dataset.status === 'ready') {
    return (
      <span className="font-mono tabular">
        {t('dataInReach.setSize', {
          identities: counted('identities', dataset.identities ?? 0),
          photos: counted('referencePhotos', dataset.reference_images ?? 0),
        })}
      </span>
    )
  }
  if (dataset.status === 'error') {
    return <span className="text-destructive">{t('dataInReach.failed', { error: dataset.error ?? t('dataInReach.noDetail') })}</span>
  }
  return (
    <>
      <span className="font-mono tabular">
        {stageLabel(dataset.stage || 'Waiting to start')} · <bdi dir="ltr">{Math.round(dataset.progress * 100)}%</bdi>
      </span>
      <Progress
        value={dataset.progress * 100}
        className="mt-1.5 h-1 rounded-sm"
        aria-label={t('blocks.buildProgress', { label: datasetLabel(dataset.id) })}
      />
      <span className="mt-1 block">{t('dataInReach.notReady')}</span>
    </>
  )
}

/** What the assistant can read right now: the real engine and log, and the simulated operations data. */
export function DataInReach() {
  const { t } = useTranslation('assistant')
  const datasets = useDatasets()
  const summary = useRecognitionSummary()
  // useDatasets retries without limit, so it never reaches isError: a failed attempt is the signal
  const unreachable = !datasets.data && (datasets.isError || datasets.failureCount > 0)
  const zones = getZones().length
  const checkpoints = getCheckpoints().length

  return (
    <section aria-label={t('dataInReach.label')}>
      <h2 className="eyebrow border-b border-border pb-2">{t('dataInReach.title')}</h2>
      <ul className="divide-y divide-border">
        {datasets.isPending && !unreachable && (
          <li className="space-y-2 py-2.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-56" />
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-52" />
          </li>
        )}
        {unreachable && <li className="py-2.5 text-xs text-destructive">{t('dataInReach.unreachable')}</li>}
        {datasets.data?.length === 0 && <li className="py-2.5 text-xs text-muted-foreground">{t('dataInReach.noSets')}</li>}
        {datasets.data?.map((dataset) => (
          <Item key={dataset.id} name={datasetLabel(dataset.id)} tag={<RealTag />}>
            <DatasetState dataset={dataset} />
          </Item>
        ))}
        <Item name={t('dataInReach.log')} tag={<RealTag />}>
          {summary.isPending ? (
            <Skeleton className="h-3 w-32" />
          ) : summary.isError ? (
            <span className="text-destructive">{t('dataInReach.logUnreadable')}</span>
          ) : summary.data.total === 0 ? (
            t('dataInReach.logEmpty')
          ) : (
            <span className="font-mono tabular">{t('dataInReach.logged', { count: summary.data.total, n: formatNumber(summary.data.total) })}</span>
          )}
        </Item>
        <Item name={t('dataInReach.operations')} tag={<DemoDataNote>{t('transcript.simulated')}</DemoDataNote>}>
          <span className="font-mono tabular">
            {t('dataInReach.operationsDetail', { zones: counted('zones', zones), checkpoints: counted('checkpoints', checkpoints) })}
          </span>
        </Item>
      </ul>
    </section>
  )
}
