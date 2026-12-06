import { TriangleAlert } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import { AnimatedCircularProgressBar } from '@/components/ui/animated-circular-progress-bar'
import { Progress } from '@/components/ui/progress'
import { datasetLabel, stageLabel } from '@/lib/format'
import type { DatasetSummary } from '@/lib/types'

const KNOWN_STATUS = ['pending', 'loading', 'training'] as const
type KnownStatus = (typeof KNOWN_STATUS)[number]
const isKnownStatus = (status: string): status is KnownStatus => (KNOWN_STATUS as readonly string[]).includes(status)

/** Shown instead of the grid while a reference set is still being built, or failed to build. */
export function DatasetBuildState({ dataset }: { dataset: DatasetSummary }) {
  const { t } = useTranslation('gallery')
  const name = datasetLabel(dataset.id)

  if (dataset.status === 'error') {
    return (
      <div role="alert" className="rounded-md border border-no-match/40 bg-no-match/5 px-5 py-5">
        <div className="flex items-start gap-3">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-no-match" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-medium">{t('build.failed.title', { dataset: name })}</p>
            {/* The service's own message is English only: let it pick its own direction */}
            <p dir="auto" className="mt-1 text-sm break-words text-muted-foreground">
              {dataset.error ?? t('build.failed.noMessage')}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">{t('build.failed.hint')}</p>
          </div>
        </div>
      </div>
    )
  }

  const progress = Math.round(Math.min(Math.max(dataset.progress ?? 0, 0), 1) * 100)
  const status = isKnownStatus(dataset.status) ? t(`build.status.${dataset.status}`) : t('build.status.fallback')

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-6 rounded-md border border-border bg-card px-6 py-6 sm:flex-row sm:items-center"
    >
      <div className="flex items-baseline">
        <AnimatedCircularProgressBar
          value={progress}
          gaugePrimaryColor="var(--primary)"
          gaugeSecondaryColor="var(--muted)"
          className="size-24 font-display text-2xl font-medium tabular"
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className="eyebrow">{status}</p>
        <h2 className="mt-1.5 font-display text-xl font-medium rtl:font-sans">{t('build.title', { dataset: name })}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          <Trans
            t={t}
            i18nKey="build.body"
            values={{ stage: dataset.stage ? stageLabel(dataset.stage) : t('build.starting'), progress }}
            components={{ stage: <span className="text-foreground" /> }}
          />
        </p>
        {/* The shared Progress fills from the start side in both directions */}
        <Progress
          value={progress}
          aria-label={t('build.progressLabel', { dataset: name })}
          className="mt-4 h-1.5 max-w-xl bg-muted"
        />
      </div>
    </div>
  )
}
