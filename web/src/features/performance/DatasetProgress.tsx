// Shown wherever a reference set is not ready yet: build stage, progress, or the build error.
import { useTranslation } from 'react-i18next'
import { AnimatedCircularProgressBar } from '@/components/ui/animated-circular-progress-bar'
import { datasetLabel, stageLabel } from '@/lib/format'
import type { DatasetSummary } from '@/lib/types'
import { cn } from '@/lib/utils'
import { StateMessage } from './Report'

export function DatasetProgress({ dataset, compact = false }: { dataset: DatasetSummary; compact?: boolean }) {
  const { t } = useTranslation('performance')

  if (dataset.status === 'error') {
    return (
      <StateMessage tone="error" title={t('progress.failedTitle', { set: datasetLabel(dataset.id) })}>
        {/* The build error is the service's own message, in English: isolated so it reads in its own direction */}
        {dataset.error ? <bdi>{dataset.error}</bdi> : t('progress.noMessage')} {t('progress.restart')}
      </StateMessage>
    )
  }

  const percentDone = Math.round(Math.min(1, Math.max(0, dataset.progress)) * 100)
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-center gap-4 rounded-md border border-dashed border-border bg-card',
        compact ? 'px-3 py-3' : 'px-5 py-5',
      )}
    >
      <AnimatedCircularProgressBar
        value={percentDone}
        gaugePrimaryColor="var(--primary)"
        gaugeSecondaryColor="var(--border)"
        className={cn('shrink-0 font-display font-medium', compact ? 'size-14 text-sm' : 'size-24 text-2xl')}
      />
      <div className="min-w-0">
        <p className="eyebrow">
          {t('progress.statusLine', { status: t(`progress.status.${dataset.status}`), percent: percentDone })}
        </p>
        <p className={cn('mt-1 font-medium', compact ? 'text-sm' : 'text-base')}>
          {t('progress.stageLine', {
            set: datasetLabel(dataset.id),
            stage: stageLabel(dataset.stage) || t('common:dataset.preparing'),
          })}
        </p>
        {!compact && <p className="mt-1 max-w-xl text-sm text-muted-foreground">{t('progress.body')}</p>}
      </div>
    </div>
  )
}
