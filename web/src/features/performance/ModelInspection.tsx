// Sections 3 to 5: everything that is reported for one model at a time, with the model switch.
import { useReducedMotion } from 'motion/react'
import { RotateCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { BlurFade } from '@/components/ui/blur-fade'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { MODEL_LABELS, percent } from '@/lib/format'
import type { DatasetId, Evaluation, ModelId } from '@/lib/types'
import { ReliabilityChart, ScoreHistogram } from './ConfidenceCharts'
import { ConfusionList } from './ConfusionList'
import { PerIdentityTable } from './PerIdentityTable'
import { ErrorMessage, ReportSection, StateMessage } from './Report'
import { VerdictBands } from './VerdictBands'
import { MODEL_ORDER, apiErrorText, counted, modelInline, type CoverMap } from './lib'

interface ModelInspectionProps {
  evaluation: Evaluation | undefined
  isLoading: boolean
  error: Error | null
  onRetry: () => void
  isRetrying: boolean
  model: ModelId
  onModelChange: (model: ModelId) => void
  covers: CoverMap
  coversFailed: boolean
  /** Reference set under evaluation, to word a "still being prepared" error */
  dataset?: DatasetId
}

function LoadingSections() {
  const { t } = useTranslation('performance')
  return (
    <div className="space-y-4" aria-busy="true" aria-label={t('inspection.loading')}>
      <Skeleton className="h-10 w-full max-w-md" />
      <Skeleton className="h-44 w-full" />
      <div className="grid gap-4 xl:grid-cols-2">
        <Skeleton className="h-96" />
        <Skeleton className="h-96" />
      </div>
    </div>
  )
}

export function ModelInspection(props: ModelInspectionProps) {
  const { evaluation, isLoading, error, onRetry, isRetrying, model, onModelChange, covers, coversFailed, dataset } = props
  const { t } = useTranslation('performance')
  const reduced = useReducedMotion()

  if (error && !evaluation) {
    return (
      <StateMessage
        tone="error"
        title={t('inspection.errorTitle')}
        action={
          <Button variant="outline" size="sm" onClick={onRetry} disabled={isRetrying}>
            <RotateCw className={isRetrying ? 'animate-spin' : undefined} aria-hidden />
            {isRetrying ? t('inspection.retrying') : t('inspection.retry')}
          </Button>
        }
      >
        <ErrorMessage error={apiErrorText(error, dataset)} /> {t('inspection.errorBody')}
      </StateMessage>
    )
  }
  if (isLoading || !evaluation) return <LoadingSections />

  const available = MODEL_ORDER.filter((id) => evaluation.models.some((item) => item.model === id))
  const current = evaluation.models.find((item) => item.model === model) ?? evaluation.models[0]
  if (!current) {
    return <StateMessage title={t('inspection.emptyTitle')}>{t('inspection.emptyBody')}</StateMessage>
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-md border border-border bg-secondary/60 px-4 py-3">
        <div>
          <p className="eyebrow">{t('inspection.model')}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{t('inspection.modelHint')}</p>
        </div>
        <ToggleGroup
          type="single"
          variant="outline"
          value={current.model}
          onValueChange={(value) => value && onModelChange(value as ModelId)}
          aria-label={t('inspection.model')}
          className="bg-card"
        >
          {available.map((id) => {
            const item = evaluation.models.find((entry) => entry.model === id)!
            return (
              <ToggleGroupItem
                key={id}
                value={id}
                className="gap-2 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
              >
                <bdi>{MODEL_LABELS[id]}</bdi>
                <span className="font-mono text-xs opacity-75 tabular" dir="ltr">
                  {percent(item.accuracy)}
                </span>
              </ToggleGroupItem>
            )
          })}
        </ToggleGroup>
      </div>

      <ReportSection
        id="confidence"
        number="3"
        title={t('inspection.confidence.title')}
        lead={t('inspection.confidence.lead', {
          ...counted(evaluation.held_out_images),
          model: modelInline(current.model),
        })}
      >
        <BlurFade key={current.model} duration={reduced ? 0 : 0.3} offset={reduced ? 0 : 4} blur={reduced ? '0px' : '4px'}>
          <div className="space-y-4">
            <VerdictBands model={current} />
            <div className="grid gap-4 xl:grid-cols-2">
              <ReliabilityChart model={current} label={t('report.figure', { number: 2 })} />
              <ScoreHistogram model={current} label={t('report.figure', { number: 3 })} />
            </div>
          </div>
        </BlurFade>
      </ReportSection>

      <div className="grid gap-x-6 gap-y-10 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <ReportSection
          id="identities"
          number="4"
          title={t('inspection.identities.title')}
          lead={t('inspection.identities.lead')}
        >
          <PerIdentityTable model={current} covers={covers} label={t('report.table', { number: 1 })} />
        </ReportSection>
        <ReportSection
          id="confusions"
          number="5"
          title={t('inspection.confusions.title')}
          lead={t('inspection.confusions.lead')}
        >
          <ConfusionList
            model={current}
            covers={covers}
            coversFailed={coversFailed}
            label={t('report.figure', { number: 4 })}
          />
        </ReportSection>
      </div>
    </div>
  )
}
