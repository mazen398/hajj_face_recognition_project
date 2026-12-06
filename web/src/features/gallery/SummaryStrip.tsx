import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { NumberTicker } from '@/components/ui/number-ticker'
import { Skeleton } from '@/components/ui/skeleton'
import { formatNumber, MODEL_LABELS, percent } from '@/lib/format'
import type { DatasetSummary } from '@/lib/types'

const tickerClass = 'tracking-tight text-foreground'

function Cell({ label, children, note }: { label: string; children: ReactNode; note: ReactNode }) {
  return (
    <div className="bg-card px-4 py-3.5">
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1.5 font-display text-[1.75rem] leading-none font-medium tabular">{children}</dd>
      <dd className="mt-1.5 text-xs text-muted-foreground">{note}</dd>
    </div>
  )
}

export function SummaryStripSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border lg:grid-cols-4">
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className="bg-card px-4 py-3.5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-2.5 h-7 w-20" />
          <Skeleton className="mt-2.5 h-3 w-36" />
        </div>
      ))}
    </div>
  )
}

/** Measured facts about the selected reference set (all from the API). */
export function SummaryStrip({ dataset }: { dataset: DatasetSummary }) {
  const { t } = useTranslation('gallery')
  const identities = dataset.identities ?? 0
  const reference = dataset.reference_images ?? 0
  const heldOut = dataset.held_out_images ?? 0
  const size = dataset.image_size ?? 64
  const features = dataset.features ?? size * size
  const best = dataset.models?.find((model) => model.id === dataset.best_model)

  return (
    <dl
      key={dataset.id}
      className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border lg:grid-cols-4"
    >
      <Cell label={t('summary.enrolled.label')} note={t('summary.enrolled.note')}>
        <NumberTicker value={identities} className={tickerClass} />
      </Cell>
      <Cell
        label={t('summary.reference.label')}
        note={t('summary.reference.note', { count: identities ? Math.round(reference / identities) : 0 })}
      >
        <NumberTicker value={reference} className={tickerClass} />
      </Cell>
      <Cell
        label={t('summary.heldOut.label')}
        note={
          best
            ? t('summary.heldOut.noteBest', { model: MODEL_LABELS[best.id], accuracy: percent(best.accuracy) })
            : t('summary.heldOut.note')
        }
      >
        <NumberTicker value={heldOut} className={tickerClass} />
      </Cell>
      <Cell
        label={t('summary.size.label')}
        note={t('summary.size.note', { count: features, value: formatNumber(features) })}
      >
        {/* "64 x 64" reads left to right in every language; the unit follows in the reading direction */}
        <span dir="ltr" className="font-display">
          <NumberTicker value={size} className={tickerClass} />
          <span className="mx-1.5 text-xl text-muted-foreground">x</span>
          <NumberTicker value={size} className={tickerClass} />
        </span>
        <span className="ms-1.5 font-mono text-xs font-normal text-muted-foreground rtl:font-sans">{t('summary.size.unit')}</span>
      </Cell>
    </dl>
  )
}
