import { useEffect, useState } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Skeleton } from '@/components/ui/skeleton'
import { t } from '@/i18n'
import { MODEL_LABELS, formatNumber, percent, VERDICT_LABELS } from '@/lib/format'
import type { DatasetSummary, ModelChoice, ModelResult, RecognitionResponse } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Section, ltrText } from './parts'

export interface PipelineStep {
  title: string
  value: string
  detail: string
}

type StepState = 'done' | 'active' | 'waiting'

/** Numbered pipeline: a column on narrow containers, a row of connected steps on wide ones. */
export function PipelineSteps({ steps, activeIndex }: { steps: PipelineStep[]; activeIndex?: number }) {
  return (
    <ol className="grid gap-x-4 gap-y-4 @2xl:grid-cols-5">
      {steps.map((step, index) => {
        const state: StepState =
          activeIndex === undefined || index < activeIndex ? 'done' : index === activeIndex ? 'active' : 'waiting'
        return (
          <li key={step.title} className={cn('relative flex gap-3 @2xl:block', state === 'waiting' && 'opacity-45')}>
            <div className="flex items-center gap-2 @2xl:mb-2.5">
              <span
                className={cn(
                  'tabular flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-[0.6875rem]',
                  state === 'active'
                    ? 'border-brass text-brass'
                    : activeIndex !== undefined && state === 'done'
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-input text-muted-foreground',
                )}
              >
                {state === 'active' ? (
                  <Loader2 className="size-3 animate-spin motion-reduce:animate-none" aria-hidden />
                ) : activeIndex !== undefined && state === 'done' ? (
                  <Check className="size-3" strokeWidth={3} aria-hidden />
                ) : (
                  index + 1
                )}
              </span>
              {index < steps.length - 1 && <span className="hidden h-px flex-1 bg-border @2xl:block" aria-hidden />}
            </div>
            <div className="min-w-0">
              <p className="eyebrow">{step.title}</p>
              <p className="mt-1 font-display text-[0.9375rem] leading-snug font-medium">{step.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{step.detail}</p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function projectionStep(result: ModelResult): PipelineStep {
  if (result.model === 'lbph') {
    return {
      title: t('identify:pipeline.description.title'),
      value: t('identify:pipeline.description.value'),
      detail: t('identify:pipeline.description.detail'),
    }
  }
  return {
    title: t('identify:pipeline.projection.title'),
    value: t('identify:counts.dimensions', {
      count: result.projection_dimensions,
      formatted: formatNumber(result.projection_dimensions),
    }),
    detail:
      result.model === 'pca_lda_knn' ? t('identify:pipeline.projection.lda') : t('identify:pipeline.projection.pca'),
  }
}

/** "How this was computed" for one model result, with the numbers of this run. */
export function ResultPipeline({ response, result }: { response: RecognitionResponse; result: ModelResult }) {
  const { t } = useTranslation('identify')
  const { probe, gallery } = response
  const size =
    probe.width && probe.height
      ? t('photo.size', { width: probe.width, height: probe.height })
      : t('pipeline.photo.enrolmentCrop')
  const identities = { count: gallery.identities, formatted: formatNumber(gallery.identities) }
  const steps: PipelineStep[] = [
    {
      title: t('pipeline.photo.title'),
      value: size,
      detail:
        probe.source === 'upload'
          ? probe.cropped
            ? t('pipeline.photo.uploadCropped')
            : t('pipeline.photo.uploadAsIs')
          : t('pipeline.photo.heldOut'),
    },
    {
      title: t('pipeline.normalise.title'),
      value: t('pipeline.normalise.value'),
      detail: t('pipeline.normalise.detail', { values: formatNumber(4096) }),
    },
    projectionStep(result),
    {
      title: t('pipeline.compare.title'),
      value: t('counts.referencePhotos', {
        count: gallery.reference_images,
        formatted: formatNumber(gallery.reference_images),
      }),
      detail: result.model === 'lbph' ? t('pipeline.compare.lbph', identities) : t('pipeline.compare.knn', identities),
    },
    {
      title: t('pipeline.calibrate.title'),
      value: t('pipeline.calibrate.value', { value: percent(result.confidence) }),
      detail: t('pipeline.calibrate.detail', { verdict: VERDICT_LABELS[result.verdict].toLowerCase() }),
    },
  ]
  return (
    <Section
      eyebrow={t('pipeline.eyebrow')}
      title={t('pipeline.title', { model: ltrText(MODEL_LABELS[result.model]) })}
      aside={<span className="font-mono">{t('common:units.ms', { value: result.duration_ms.toFixed(1) })}</span>}
    >
      <PipelineSteps steps={steps} />
    </Section>
  )
}

/** Right-hand side while a request is in flight: the pipeline advancing over placeholders. */
export function ProcessingState({ summary, model }: { summary: DatasetSummary | undefined; model: ModelChoice }) {
  const { t } = useTranslation('identify')
  const [activeIndex, setActiveIndex] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setActiveIndex((current) => Math.min(current + 1, 4)), 200)
    return () => clearInterval(timer)
  }, [])

  const references = summary?.reference_images
  const steps: PipelineStep[] = [
    {
      title: t('processing.photo.title'),
      value: t('processing.photo.value'),
      detail: t('processing.photo.detail'),
    },
    {
      title: t('processing.normalise.title'),
      value: t('processing.normalise.value'),
      detail: t('processing.normalise.detail', { values: formatNumber(4096) }),
    },
    {
      title: t('processing.describe.title'),
      value:
        model === 'lbph'
          ? t('processing.describe.lbph')
          : model === 'all'
            ? t('counts.threeAlgorithms')
            : t('processing.describe.projection'),
      detail: t('processing.describe.detail'),
    },
    {
      title: t('processing.compare.title'),
      value: references
        ? t('counts.referencePhotos', { count: references, formatted: formatNumber(references) })
        : t('processing.compare.fallbackValue'),
      detail: summary?.identities
        ? t('processing.compare.detail', { count: summary.identities, formatted: formatNumber(summary.identities) })
        : t('processing.compare.fallbackDetail'),
    },
    {
      title: t('processing.calibrate.title'),
      value: t('processing.calibrate.value'),
      detail: t('processing.calibrate.detail'),
    },
  ]

  return (
    <div className="space-y-5" role="status" aria-live="polite" aria-label={t('processing.label')}>
      <Section eyebrow={t('processing.eyebrow')} title={t('processing.title')}>
        <PipelineSteps steps={steps} activeIndex={activeIndex} />
      </Section>
      <div className="rounded-md border border-border bg-card p-4">
        <div className="flex gap-4">
          <Skeleton className="aspect-[7/8] w-32 rounded-sm" />
          <Skeleton className="aspect-[7/8] w-32 rounded-sm" />
          <div className="flex-1 space-y-3 py-1">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-3 w-full max-w-64" />
            <Skeleton className="h-3 w-40" />
          </div>
        </div>
      </div>
    </div>
  )
}
