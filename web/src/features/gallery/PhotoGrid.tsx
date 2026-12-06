import { useState } from 'react'
import { ScanFace } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import type { ImageRef } from '@/lib/types'

/** Photos rendered per step; images inside are also loaded lazily by the browser */
const STEP = 60

interface PhotoGridProps {
  photos: ImageRef[]
  kind: 'reference' | 'held_out'
  /** Identity name as shown to the operator (already localised) */
  displayName: string
  /** Held-out photos only: run this photo through the Identify page */
  onUseAsProbe?: (photo: ImageRef) => void
}

export function PhotoGrid({ photos, kind, displayName, onUseAsProbe }: PhotoGridProps) {
  const { t } = useTranslation('gallery')
  const [visible, setVisible] = useState(STEP)

  if (photos.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
        {kind === 'reference' ? t('photos.emptyReference') : t('photos.emptyHeldOut')}
      </p>
    )
  }

  const shown = photos.slice(0, visible)

  return (
    <div>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
        {shown.map((photo, index) => (
          <li key={photo.sample_id} className="min-w-0 overflow-hidden rounded-sm border border-border bg-card">
            <div className="aspect-[7/8] bg-muted">
              <img
                src={photo.url}
                alt={
                  kind === 'reference'
                    ? t('photos.alt.reference', { index: index + 1, name: displayName })
                    : t('photos.alt.heldOut', { index: index + 1, name: displayName })
                }
                loading="lazy"
                decoding="async"
                className="size-full object-cover"
              />
            </div>
            <div className="border-t border-border">
              {onUseAsProbe ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onUseAsProbe(photo)}
                  aria-label={t('photos.useAsProbeLabel', { index: index + 1, name: displayName })}
                  className="h-7 w-full gap-1 rounded-none px-1 text-[0.6875rem] font-medium text-primary hover:bg-primary hover:text-primary-foreground"
                >
                  <ScanFace className="size-3" aria-hidden="true" />
                  {t('photos.useAsProbe')}
                </Button>
              ) : (
                <p className="tabular px-1.5 py-1 font-mono text-[0.625rem] text-muted-foreground">
                  <span dir="ltr" className="font-mono">
                    #{photo.sample_id}
                  </span>
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      {photos.length > shown.length && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="tabular text-xs text-muted-foreground">
            {t('photos.showing', { shown: shown.length, total: photos.length })}
          </p>
          <Button variant="outline" size="sm" onClick={() => setVisible((count) => count + STEP)}>
            {t('photos.showMore', { count: Math.min(STEP, photos.length - shown.length) })}
          </Button>
        </div>
      )}
    </div>
  )
}
