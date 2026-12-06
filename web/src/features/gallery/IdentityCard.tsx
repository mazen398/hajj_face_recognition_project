import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import SpotlightCard from '@/components/SpotlightCard'
import { Skeleton } from '@/components/ui/skeleton'
import { identityName } from '@/lib/format'
import type { IdentityItem, ModelId } from '@/lib/types'
import { AccuracyBars } from './AccuracyBars'

// SpotlightCard ships with its own surface, border and shadow: route them to our tokens.
const cardTokens = {
  '--spotlight-card-surface': 'var(--card)',
  '--spotlight-card-border': 'var(--border)',
  '--spotlight-card-shadow': 'none',
} as CSSProperties

interface IdentityCardProps {
  item: IdentityItem
  bestModel: ModelId
  onOpen: (identity: string) => void
}

export function IdentityCard({ item, bestModel, onOpen }: IdentityCardProps) {
  const { t } = useTranslation('gallery')
  const name = identityName(item.identity, item.display_name)
  return (
    <SpotlightCard
      theme="light"
      spotlightColor="var(--primary)"
      intensity={0.35}
      spotlightSize={200}
      borderGlow={0.9}
      proximity={0}
      flare={false}
      className="h-full rounded-md! p-0!"
      style={cardTokens}
    >
      {/* The name is the button; its ::after covers the whole card, so the card is one click target
          while the counts and accuracy figures stay readable as ordinary content. */}
      <article className="group flex h-full w-full flex-col text-start">
        <div className="aspect-[7/8] w-full overflow-hidden rounded-t-md bg-muted">
          <img
            src={item.cover.url}
            alt={t('card.photoAlt', { name })}
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        </div>
        <div className="flex flex-1 flex-col gap-2.5 border-t border-border px-3 pt-2.5 pb-3">
          <div className="min-w-0">
            <h3 className="text-sm font-medium">
              <button
                type="button"
                onClick={() => onOpen(item.identity)}
                aria-label={t('card.open', { name })}
                aria-haspopup="dialog"
                title={name}
                className="block w-full cursor-pointer truncate text-start outline-none group-hover:text-primary after:absolute after:inset-0 after:z-[2] after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
              >
                <bdi>{name}</bdi>
              </button>
            </h3>
            {/* Plex Mono has no Arabic glyphs: Arabic words use the sans stack (Plex Sans Arabic) */}
            <p className="tabular mt-0.5 font-mono text-[0.6875rem] text-muted-foreground rtl:font-sans">
              {t('card.counts', { reference: item.reference_count, heldOut: item.held_out_count })}
            </p>
          </div>
          <AccuracyBars accuracy={item.accuracy} bestModel={bestModel} className="mt-auto" />
        </div>
      </article>
    </SpotlightCard>
  )
}

export function IdentityCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <Skeleton className="aspect-[7/8] w-full rounded-none" />
      <div className="space-y-2 px-3 pt-2.5 pb-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-9 w-full" />
      </div>
    </div>
  )
}
