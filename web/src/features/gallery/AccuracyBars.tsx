import { useTranslation } from 'react-i18next'
import { MODEL_LABELS, percent } from '@/lib/format'
import type { ModelId } from '@/lib/types'
import { cn } from '@/lib/utils'
import { MODEL_ORDER, MODEL_SHORT } from './use-gallery'

interface AccuracyBarsProps {
  accuracy: Record<ModelId, number | null>
  /** The dataset's most accurate model, drawn in the primary colour */
  bestModel?: ModelId
  className?: string
}

/** Three tiny bars: this identity's held-out accuracy under each model. */
export function AccuracyBars({ accuracy, bestModel, className }: AccuracyBarsProps) {
  const { t } = useTranslation('gallery')
  return (
    <dl className={cn('grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1', className)}>
      {MODEL_ORDER.map((id) => {
        const value = accuracy[id]
        const measured = value !== null && value !== undefined
        return (
          <div key={id} className="contents">
            {/* Algorithm acronyms stay Latin in every language */}
            <dt
              dir="ltr"
              className="font-mono text-[0.625rem] uppercase tracking-wider text-muted-foreground rtl:text-right"
            >
              <abbr title={MODEL_LABELS[id]} className="no-underline">
                {MODEL_SHORT[id]}
              </abbr>
            </dt>
            <dd className="contents">
              {/* The fill is a block inside the track, so it grows from the start side */}
              <span className="h-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <span
                  className={cn('block h-full rounded-full', id === bestModel ? 'bg-primary' : 'bg-primary/45')}
                  style={{ width: `${measured ? Math.max(value * 100, value > 0 ? 3 : 0) : 0}%` }}
                />
              </span>
              <span className="tabular w-9 text-end font-mono text-[0.6875rem] text-foreground">
                {measured ? percent(value, 0) : t('accuracy.notMeasuredShort')}
              </span>
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
