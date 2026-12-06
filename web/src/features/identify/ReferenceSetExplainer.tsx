import { useQuery } from '@tanstack/react-query'
import { useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { NumberTicker } from '@/components/ui/number-ticker'
import { Skeleton } from '@/components/ui/skeleton'
import { VerdictBadge } from '@/components/shared/VerdictBadge'
import { t } from '@/i18n'
import { api } from '@/lib/api'
import {
  MODEL_DESCRIPTIONS,
  MODEL_LABELS,
  datasetDescription,
  datasetLabel,
  formatNumber,
  identityName,
  percent,
} from '@/lib/format'
import type { DatasetSummary, ModelChoice, Verdict } from '@/lib/types'
import { cn } from '@/lib/utils'
import { DatasetBuildStatus } from './DatasetBuildStatus'
import { FacePhoto, Ltr, Section, ltrText } from './parts'

interface ReferenceSetExplainerProps {
  summary: DatasetSummary | undefined
  loading: boolean
  listError: string | null
  model: ModelChoice
}

function Stat({ label, value, note }: { label: string; value: number; note: string }) {
  const reducedMotion = useReducedMotion()
  return (
    <div className="min-w-0 py-3.5 @md:px-4 @md:first:ps-0">
      <p className="eyebrow">{label}</p>
      <p className="mt-1 font-display text-[1.75rem] leading-none font-medium">
        {reducedMotion ? (
          <span className="tabular tracking-tight">{formatNumber(value)}</span>
        ) : (
          <NumberTicker value={value} className="tracking-tight text-foreground" />
        )}
      </p>
      <p className="mt-1.5 text-xs text-muted-foreground">{note}</p>
    </div>
  )
}

function CoverStrip({ summary }: { summary: DatasetSummary }) {
  const { t } = useTranslation('identify')
  const covers = useQuery({
    queryKey: ['identify', 'covers', summary.id],
    queryFn: () => api.identities(summary.id, { limit: 12 }),
    staleTime: Infinity,
  })
  if (covers.isError) {
    return <p className="text-xs text-muted-foreground">{t('explainer.coversError')}</p>
  }
  return (
    <ul className="grid grid-cols-6 gap-1.5 @xl:grid-cols-12" aria-label={t('explainer.coversLabel')}>
      {covers.isPending
        ? Array.from({ length: 12 }, (_, index) => (
            <li key={index}>
              <Skeleton className="aspect-[7/8] rounded-sm" />
            </li>
          ))
        : covers.data.items.map((item) => {
            const name = identityName(item.identity, item.display_name)
            return (
              <li
                key={item.identity}
                title={t('explainer.coverTitle', {
                  name,
                  photos: t('counts.referencePhotos', {
                    count: item.reference_count,
                    formatted: formatNumber(item.reference_count),
                  }),
                })}
              >
                <FacePhoto src={item.cover.url} alt={t('photo.referenceOf', { name })} />
              </li>
            )
          })}
    </ul>
  )
}

interface Band {
  verdict: Verdict
  range: string
  meaning: string
}

/** The three confidence bands with their limits, in the current language. */
function confidenceBands(thresholds: { match: number; review: number }): Band[] {
  const bands = 'identify:explainer.confidence.bands'
  return [
    {
      verdict: 'match',
      range: t(`${bands}.matchRange`, { value: percent(thresholds.match, 0) }),
      meaning: t(`${bands}.matchMeaning`),
    },
    {
      verdict: 'review',
      range: t(`${bands}.reviewRange`, { from: percent(thresholds.review, 0), to: percent(thresholds.match, 0) }),
      meaning: t(`${bands}.reviewMeaning`),
    },
    {
      verdict: 'no_match',
      range: t(`${bands}.noMatchRange`, { value: percent(thresholds.review, 0) }),
      meaning: t(`${bands}.noMatchMeaning`),
    },
  ]
}

/** Shown before any result exists: what the selected reference set contains and how well each algorithm does on it. */
export function ReferenceSetExplainer({ summary, loading, listError, model }: ReferenceSetExplainerProps) {
  const { t } = useTranslation('identify')
  if (!summary || summary.status !== 'ready') {
    const description = summary ? datasetDescription(summary.id) || summary.description : ''
    return (
      <Section
        eyebrow={t('explainer.eyebrow')}
        title={summary ? datasetLabel(summary.id) : t('explainer.fallbackTitle')}
      >
        {description && <p className="mb-4 max-w-prose text-sm text-muted-foreground">{description}</p>}
        <DatasetBuildStatus summary={summary} loading={loading} listError={listError} />
      </Section>
    )
  }

  const models = [...(summary.models ?? [])].sort((a, b) => b.accuracy - a.accuracy)
  const thresholds = summary.thresholds ?? { match: 0.8, review: 0.5 }
  const heldOutImages = summary.held_out_images ?? 0

  return (
    <div className="space-y-5">
      <Section
        eyebrow={t('explainer.inUse')}
        title={datasetLabel(summary.id)}
        aside={
          <span dir="ltr" className="font-mono">
            {summary.id}
          </span>
        }
      >
        <p className="max-w-prose text-sm text-muted-foreground">
          {t('explainer.intro', { description: datasetDescription(summary.id) || summary.description })}
        </p>
        <div className="mt-3 grid grid-cols-1 divide-y divide-border border-y border-border @md:grid-cols-3 @md:divide-x @md:divide-y-0">
          <Stat
            label={t('explainer.stats.identities')}
            value={summary.identities ?? 0}
            note={t('explainer.stats.identitiesNote')}
          />
          <Stat
            label={t('explainer.stats.referencePhotos')}
            value={summary.reference_images ?? 0}
            note={t('explainer.stats.referencePhotosNote')}
          />
          <Stat
            label={t('explainer.stats.heldOutPhotos')}
            value={heldOutImages}
            note={t('explainer.stats.heldOutPhotosNote')}
          />
        </div>
        <div className="mt-4">
          <CoverStrip summary={summary} />
          <p className="mt-2 text-xs text-muted-foreground">
            {t('explainer.coversNote', {
              size: summary.image_size ?? 64,
              features: formatNumber(summary.features ?? 4096),
            })}
          </p>
        </div>
      </Section>

      <Section
        eyebrow={t('explainer.accuracy.eyebrow')}
        title={t('explainer.accuracy.title')}
        aside={<span>{t('counts.testPhotos', { count: heldOutImages, formatted: formatNumber(heldOutImages) })}</span>}
        bodyClassName="p-0"
      >
        {models.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">{t('explainer.accuracy.empty')}</p>
        ) : (
          <ul className="divide-y divide-border">
            {models.map((item) => {
              const best = item.id === summary.best_model
              const selected = model === 'all' || model === item.id
              return (
                <li
                  key={item.id}
                  className={cn(
                    'grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-2 px-4 py-3.5',
                    !selected && 'opacity-55',
                  )}
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-medium">
                      <Ltr>{MODEL_LABELS[item.id]}</Ltr>
                      {best && (
                        <span className="rounded-sm border border-brass/50 px-1.5 py-px font-mono text-[0.625rem] tracking-wider text-brass uppercase">
                          {t('explainer.accuracy.best')}
                        </span>
                      )}
                      {!selected && (
                        <span className="text-xs font-normal text-muted-foreground">
                          {t('explainer.accuracy.notSelected')}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{MODEL_DESCRIPTIONS[item.id]}</p>
                  </div>
                  <div className="text-end">
                    <p dir="ltr" className="tabular font-display text-2xl leading-none font-medium rtl:text-left">
                      {percent(item.accuracy)}
                    </p>
                    <p className="tabular mt-1 font-mono text-[0.6875rem] text-muted-foreground">
                      {t('explainer.accuracy.correctOf', {
                        correct: formatNumber(item.correct),
                        total: formatNumber(item.test_images),
                      })}
                    </p>
                  </div>
                  <div
                    className="col-span-2 h-1.5 overflow-hidden rounded-sm bg-muted"
                    role="img"
                    aria-label={t('explainer.accuracy.barLabel', {
                      model: ltrText(MODEL_LABELS[item.id]),
                      value: percent(item.accuracy),
                    })}
                  >
                    <div
                      className={cn('h-full rounded-sm', best ? 'bg-primary' : 'bg-primary/45')}
                      style={{ width: `${Math.max(1, item.accuracy * 100)}%` }}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Section>

      <Section eyebrow={t('explainer.confidence.eyebrow')} title={t('explainer.confidence.title')}>
        <p className="max-w-prose text-sm text-muted-foreground">{t('explainer.confidence.intro')}</p>
        <dl className="mt-3 grid gap-3 @lg:grid-cols-3">
          {confidenceBands(thresholds).map((band) => (
            <div key={band.verdict} className="rounded-sm border border-border p-3">
              <dt>
                <VerdictBadge verdict={band.verdict} />
              </dt>
              <dd className="mt-2">
                <span className="tabular block font-mono text-xs">{band.range}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{band.meaning}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 border-s-2 border-brass ps-3 text-xs text-muted-foreground">
          {t('explainer.confidence.honesty')}
        </p>
      </Section>
    </div>
  )
}
