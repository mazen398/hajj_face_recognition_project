import { AlertTriangle, Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { datasetLabel, stageLabel } from '@/lib/format'
import type { DatasetSummary } from '@/lib/types'
import { cn } from '@/lib/utils'

interface DatasetBuildStatusProps {
  summary: DatasetSummary | undefined
  loading: boolean
  /** Message when the dataset list itself could not be fetched */
  listError: string | null
  className?: string
}

/** Stage and progress of a reference set that is not ready yet (or why it failed). Renders nothing when ready. */
export function DatasetBuildStatus({ summary, loading, listError, className }: DatasetBuildStatusProps) {
  const { t } = useTranslation('identify')
  if (summary?.status === 'ready') return null

  if (!summary) {
    if (loading) {
      return (
        <div className={cn('space-y-2', className)} aria-busy="true" aria-label={t('buildStatus.loading')}>
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-1.5 w-full" />
        </div>
      )
    }
    return (
      <div role="alert" className={cn('flex gap-2.5 text-sm', className)}>
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-no-match" aria-hidden />
        <div>
          <p className="font-medium text-foreground">{t('buildStatus.listErrorTitle')}</p>
          <p className="mt-0.5 text-muted-foreground">
            {t('buildStatus.listErrorBody', { message: listError ?? t('buildStatus.notReturned') })}
          </p>
        </div>
      </div>
    )
  }

  const label = datasetLabel(summary.id)

  if (summary.status === 'error') {
    return (
      <div role="alert" className={cn('flex gap-2.5 text-sm', className)}>
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-no-match" aria-hidden />
        <div>
          <p className="font-medium text-foreground">{t('buildStatus.failedTitle', { dataset: label })}</p>
          <p className="mt-0.5 text-muted-foreground">
            {t('buildStatus.failedBody', { message: summary.error ?? t('buildStatus.noMessage') })}
          </p>
        </div>
      </div>
    )
  }

  const value = Math.round(Math.max(0, Math.min(1, summary.progress)) * 100)
  return (
    <div className={cn('text-sm', className)} role="status" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <p className="flex min-w-0 items-center gap-2 font-medium text-foreground">
          <Loader2 className="size-3.5 shrink-0 animate-spin text-brass motion-reduce:animate-none" aria-hidden />
          <span className="truncate">{summary.stage ? stageLabel(summary.stage) : t('common:stage.waiting')}</span>
        </p>
        <span dir="ltr" className="tabular font-mono text-xs text-muted-foreground">
          {value}%
        </span>
      </div>
      {/* The bar is a measurement: the shared Progress already fills from the start side (right in RTL) */}
      <Progress
        value={value}
        className="mt-2 h-1.5 rounded-sm bg-muted"
        aria-label={t('buildStatus.progressLabel', { dataset: label })}
      />
      <p className="mt-2 text-xs text-muted-foreground">{t('buildStatus.preparing', { dataset: label })}</p>
    </div>
  )
}
