// Loading, empty, error and "reference set is being prepared" states of the preview sheet.
import { AlertTriangle, ArrowRight, FileSearch, RotateCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { datasetLabel, percent, stageLabel } from '@/lib/format'
import type { DatasetSummary } from '@/lib/types'
import { SheetFrame } from './ReportSheet'

function Notice({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <SheetFrame>
      <div className="my-auto max-w-xl py-10">
        <div className="text-muted-foreground">{icon}</div>
        <h2 className="mt-3 font-display text-2xl leading-tight font-medium">{title}</h2>
        <div className="mt-2 space-y-4 text-sm text-muted-foreground">{children}</div>
      </div>
    </SheetFrame>
  )
}

export function SheetLoading() {
  const { t } = useTranslation('reports')
  return (
    <SheetFrame>
      <div role="status" aria-label={t('states.loading')} className="space-y-8">
        <div className="space-y-3 border-b border-border pb-6">
          <Skeleton className="h-9 w-72" />
          <Skeleton className="h-4 w-96 max-w-full" />
          <Skeleton className="h-3 w-56" />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-20" />
          ))}
        </div>
        <Skeleton className="h-28" />
        <div className="space-y-2">
          {Array.from({ length: 7 }, (_, index) => (
            <Skeleton key={index} className="h-7" />
          ))}
        </div>
      </div>
    </SheetFrame>
  )
}

export function SheetError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useTranslation('reports')
  return (
    <Notice icon={<AlertTriangle className="size-6 text-destructive" aria-hidden />} title={t('states.errorTitle')}>
      <p role="alert">{message}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RotateCw aria-hidden />
        {t('states.retry')}
      </Button>
    </Notice>
  )
}

/** Recognition activity with an empty log: point to the two ways of filling it. */
export function SheetEmptyLog({ onGoToBatch }: { onGoToBatch: () => void }) {
  const { t } = useTranslation('reports')
  return (
    <Notice icon={<FileSearch className="size-6" aria-hidden />} title={t('states.emptyTitle')}>
      <p>{t('states.emptyBody')}</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={onGoToBatch}>
          {t('states.goToBatch')}
          <ArrowRight className="rtl-flip" aria-hidden />
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link to="/">{t('states.openIdentify')}</Link>
        </Button>
      </div>
    </Notice>
  )
}

/** The reference set is still loading or training, or failed to load. */
export function SheetDatasetPending({ dataset }: { dataset: DatasetSummary }) {
  const { t } = useTranslation('reports')
  const set = datasetLabel(dataset.id)
  if (dataset.status === 'error') {
    return (
      <Notice
        icon={<AlertTriangle className="size-6 text-destructive" aria-hidden />}
        title={t('states.setFailedTitle', { set })}
      >
        {/* The service writes its error in English: keep it as a Latin island */}
        <p role="alert">
          {dataset.error ? <bdi dir="ltr">{dataset.error}</bdi> : t('states.setFailedNoMessage')}
        </p>
        <p>{t('states.setFailedHint')}</p>
      </Notice>
    )
  }
  return (
    <Notice icon={<FileSearch className="size-6" aria-hidden />} title={t('states.setPreparingTitle', { set })}>
      <p>{t('states.setPreparingBody')}</p>
      <div role="status">
        <div className="flex items-baseline justify-between gap-3 font-mono text-xs">
          <span className="text-foreground">{dataset.stage ? stageLabel(dataset.stage) : t('common:stage.waiting')}</span>
          <span className="tabular">{percent(dataset.progress, 0)}</span>
        </div>
        <Progress
          value={Math.round(dataset.progress * 100)}
          className="mt-2 h-1.5 rounded-sm"
          aria-label={t('states.progress')}
        />
      </div>
    </Notice>
  )
}
