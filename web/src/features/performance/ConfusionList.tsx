// Section 5: the identity pairs this model mixes up most often, with both cover photos.
import { useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { AnimatedBeam } from '@/components/ui/animated-beam'
import { formatNumber, identityName } from '@/lib/format'
import type { Confusion, ModelEvaluation } from '@/lib/types'
import { FaceThumb, Figure } from './Report'
import { counted, modelInline, tp, type CoverMap } from './lib'

/** "once", "twice", "3 times", in the current language */
const times = (count: number) =>
  count === 2 ? tp('confusions.times.twice') : tp('confusions.times.n', { count, n: formatNumber(count) })

const trueName = (item: Confusion) => identityName(item.true_identity, item.true_display_name)
const predictedName = (item: Confusion) => identityName(item.predicted_identity, item.predicted_display_name)

function takeaway(model: ModelEvaluation) {
  const list = model.top_confusions
  if (list.length === 0) return tp('confusions.takeaway.none', { model: modelInline(model.model) })
  const top = list[0]
  const errors = model.test_images - model.correct
  if (top.count === 1) return tp('confusions.takeaway.spread', counted(errors))
  const reverse = list.find(
    (item) => item.true_identity === top.predicted_identity && item.predicted_identity === top.true_identity,
  )
  const listed = list.reduce((sum, item) => sum + item.count, 0)
  const lead = reverse
    ? tp('confusions.takeaway.mostFrequentWithReverse', {
        truth: trueName(top),
        predicted: predictedName(top),
        times: times(top.count),
        reverseTimes: times(reverse.count),
      })
    : tp('confusions.takeaway.mostFrequent', { truth: trueName(top), predicted: predictedName(top), times: times(top.count) })
  if (errors <= 0) return lead
  const share = tp('confusions.takeaway.share', {
    ...counted(errors),
    pairs: formatNumber(list.length),
    listed: formatNumber(listed),
    percent: ((listed / errors) * 100).toFixed(0),
  })
  return `${lead} ${share}`
}

/** The most frequent confusion, drawn large: true identity, a beam, the identity returned instead. */
function LeadConfusion({ item, covers, heldOut }: { item: Confusion; covers: CoverMap; heldOut?: number }) {
  const { t } = useTranslation('performance')
  const reduced = useReducedMotion()
  const containerRef = useRef<HTMLDivElement>(null)
  const fromRef = useRef<HTMLDivElement>(null)
  const toRef = useRef<HTMLDivElement>(null)
  const truth = trueName(item)
  const predicted = predictedName(item)

  return (
    <div ref={containerRef} className="relative rounded-sm border border-border bg-background px-4 py-5">
      {/* The beam runs from the true identity to the returned one; it follows the mirrored layout in Arabic */}
      <AnimatedBeam
        containerRef={containerRef}
        fromRef={fromRef}
        toRef={toRef}
        pathColor="var(--input)"
        pathOpacity={1}
        pathWidth={1.5}
        gradientStartColor="var(--verdict-no-match)"
        gradientStopColor="var(--verdict-no-match)"
        duration={reduced ? 0 : 4}
        repeat={reduced ? 0 : Infinity}
        repeatDelay={2}
      />
      <div className="relative z-10 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3">
        <div ref={fromRef} className="bg-background">
          <FaceThumb src={covers?.get(item.true_identity)} name={truth} className="w-20 xl:w-24" />
        </div>
        <div className="mx-auto bg-background px-3 py-1 text-center">
          <p className="font-display text-3xl leading-none font-medium text-no-match tabular">{item.count}</p>
          <p className="mt-1 font-mono text-[0.6875rem] text-muted-foreground">
            {heldOut ? t('confusions.ofHeldOut', counted(heldOut)) : t('confusions.photos', { count: item.count })}
          </p>
          <p className="font-mono text-[0.6875rem] text-muted-foreground">{t('confusions.returnedAs')}</p>
        </div>
        <div ref={toRef} className="bg-background">
          <FaceThumb src={covers?.get(item.predicted_identity)} name={predicted} className="w-20 xl:w-24" />
        </div>
      </div>
      <div className="relative z-10 mt-2 grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <p className="eyebrow">{t('confusions.trueIdentity')}</p>
          <p className="truncate text-sm font-medium">
            <bdi>{truth}</bdi>
          </p>
        </div>
        <div className="min-w-0 text-end">
          <p className="eyebrow">{t('confusions.predictedIdentity')}</p>
          <p className="truncate text-sm font-medium">
            <bdi>{predicted}</bdi>
          </p>
        </div>
      </div>
    </div>
  )
}

function ConfusionRow({ item, covers }: { item: Confusion; covers: CoverMap }) {
  const { t } = useTranslation('performance')
  const truth = trueName(item)
  const predicted = predictedName(item)
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-2.5 py-2">
      <span className="flex min-w-0 items-center gap-2">
        <FaceThumb src={covers?.get(item.true_identity)} name={truth} />
        <bdi className="truncate text-sm">{truth}</bdi>
      </span>
      <ArrowRight className="rtl-flip size-3.5 text-muted-foreground" aria-label={t('confusions.returnedAs')} />
      <span className="flex min-w-0 items-center gap-2">
        <FaceThumb src={covers?.get(item.predicted_identity)} name={predicted} />
        <bdi className="truncate text-sm">{predicted}</bdi>
      </span>
      <span className="w-12 text-end font-mono text-sm tabular" title={t('confusions.rowTitle', { count: item.count })}>
        {item.count}
        <span className="sr-only"> {t('confusions.photos', { count: item.count })}</span>
      </span>
    </li>
  )
}

interface ConfusionListProps {
  model: ModelEvaluation
  covers: CoverMap
  /** True when the cover photos could not be loaded; names are still shown */
  coversFailed: boolean
  label: string
}

export function ConfusionList({ model, covers, coversFailed, label }: ConfusionListProps) {
  const { t } = useTranslation('performance')
  const [lead, ...rest] = model.top_confusions
  const heldOut = lead ? model.per_identity.find((row) => row.identity === lead.true_identity)?.test_images : undefined

  return (
    <Figure
      label={label}
      title={t('confusions.title', { model: modelInline(model.model) })}
      takeaway={takeaway(model)}
      className="h-full"
    >
      {!lead ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t('confusions.empty')}</p>
      ) : (
        <>
          <LeadConfusion key={`${lead.true_identity}-${lead.predicted_identity}`} item={lead} covers={covers} heldOut={heldOut} />
          {rest.length > 0 && (
            <>
              <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] gap-2.5 border-b border-border pb-1.5">
                <span className="eyebrow">{t('confusions.trueIdentity')}</span>
                <span className="w-3.5" />
                <span className="eyebrow">{t('confusions.predictedIdentity')}</span>
                <span className="eyebrow w-12 text-end">{t('confusions.count')}</span>
              </div>
              <ol className="divide-y divide-border">
                {rest.map((item) => (
                  <ConfusionRow key={`${item.true_identity}-${item.predicted_identity}`} item={item} covers={covers} />
                ))}
              </ol>
            </>
          )}
          {coversFailed && <p className="mt-3 text-xs text-muted-foreground">{t('confusions.coversFailed')}</p>}
        </>
      )}
    </Figure>
  )
}
