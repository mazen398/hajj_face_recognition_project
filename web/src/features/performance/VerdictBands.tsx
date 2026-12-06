// Section 3, first part: how often each verdict is issued and how often it is right.
import { useTranslation } from 'react-i18next'
import { VerdictBadge } from '@/components/shared/VerdictBadge'
import { VERDICT_BG, VERDICT_LABELS, VERDICT_TEXT, formatNumber, percent } from '@/lib/format'
import type { ModelEvaluation, Verdict } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Measured } from './Report'
import { counted, modelInline, tp } from './lib'

const ORDER: Verdict[] = ['match', 'review', 'no_match']

export function verdictSentence(model: ModelEvaluation) {
  const match = model.verdict_bands.find((band) => band.verdict === 'match')
  const name = modelInline(model.model)
  if (!match || match.count === 0 || match.accuracy === null) {
    return tp('verdicts.never', { ...counted(model.test_images), model: name })
  }
  return tp('verdicts.sentence', {
    ...counted(model.test_images),
    model: name,
    accuracy: percent(match.accuracy),
    matched: formatNumber(match.count),
    share: percent(match.share),
  })
}

export function VerdictBands({ model }: { model: ModelEvaluation }) {
  const { t } = useTranslation('performance')
  const bands = ORDER.map((verdict) => model.verdict_bands.find((band) => band.verdict === verdict)).filter(
    (band): band is ModelEvaluation['verdict_bands'][number] => Boolean(band),
  )

  if (bands.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('verdicts.empty')}</p>
  }

  return (
    <div className="rounded-md border border-border bg-card">
      <p className="border-b border-border px-4 py-3.5 font-display text-lg leading-snug tracking-tight text-balance">
        {verdictSentence(model)}
      </p>

      {/* Shares fill from the start side of the reading direction */}
      <div
        className="flex h-2 w-full overflow-hidden"
        role="img"
        aria-label={t('verdicts.shareAria', {
          list: bands
            .map((band) => t('verdicts.shareItem', { verdict: VERDICT_LABELS[band.verdict], share: percent(band.share) }))
            .join(t('verdicts.listSeparator')),
        })}
      >
        {bands.map((band) => (
          <span key={band.verdict} className={cn('h-full', VERDICT_BG[band.verdict])} style={{ width: `${band.share * 100}%` }} />
        ))}
      </div>

      <dl className="grid divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
        {bands.map((band) => (
          <div key={band.verdict} className="px-4 py-4">
            <dt className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <VerdictBadge verdict={band.verdict} />
              <span className="font-mono text-[0.6875rem] text-muted-foreground">{t(`verdicts.range.${band.verdict}`)}</span>
            </dt>
            <dd className="mt-3 grid grid-cols-2 gap-4">
              <div>
                <p className="eyebrow">{t('verdicts.rightWhenIssued')}</p>
                <p className={cn('mt-1 font-display text-3xl leading-none font-medium', VERDICT_TEXT[band.verdict])}>
                  {band.accuracy === null || band.count === 0 ? (
                    <span className="text-xl text-muted-foreground">{t('verdicts.neverIssued')}</span>
                  ) : (
                    // A figure with its percent sign: one left-to-right unit in every language
                    <span dir="ltr" className="inline-block">
                      <Measured value={band.accuracy * 100} />
                      <span className="ms-0.5 text-lg text-muted-foreground">%</span>
                    </span>
                  )}
                </p>
              </div>
              <div>
                <p className="eyebrow">{t('verdicts.shareOfPhotos')}</p>
                <p className="mt-1 font-display text-3xl leading-none font-medium">
                  <span dir="ltr" className="inline-block">
                    {(band.share * 100).toFixed(1)}
                    <span className="ms-0.5 text-lg text-muted-foreground">%</span>
                  </span>
                </p>
                <p className="mt-1.5 font-mono text-xs text-muted-foreground tabular">
                  {t('verdicts.partOf', { part: formatNumber(band.count), total: formatNumber(model.test_images) })}
                </p>
              </div>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
