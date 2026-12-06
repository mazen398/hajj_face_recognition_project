import { RotateCw, SearchX, TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { BlurFade } from '@/components/ui/blur-fade'
import { Button } from '@/components/ui/button'
import type { DatasetId, IdentityItem, ModelId } from '@/lib/types'
import { IdentityCard, IdentityCardSkeleton } from './IdentityCard'
import { errorMessage, PAGE_SIZE } from './use-gallery'

export const GRID_CLASS = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 min-[1500px]:grid-cols-6'

interface IdentityGridProps {
  /** Sorted identities matching the search; undefined while the first answer is loading */
  items: IdentityItem[] | undefined
  visible: number
  onShowMore: () => void
  bestModel: ModelId
  /** The search as the operator typed it */
  search: string
  onClearSearch: () => void
  onOpen: (identity: string) => void
  error: Error | null
  onRetry: () => void
  retrying: boolean
  /** Reference set the list belongs to, used to word a "still being prepared" error */
  datasetId?: DatasetId
}

export function IdentityGrid(props: IdentityGridProps) {
  const { items, visible, onShowMore, bestModel, search, onClearSearch, onOpen, error, onRetry, retrying, datasetId } =
    props
  const { t } = useTranslation('gallery')

  if (!items && error) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-4 rounded-md border border-no-match/40 bg-no-match/5 px-5 py-4">
        <TriangleAlert className="size-4 shrink-0 text-no-match" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{t('grid.loadFailed')}</p>
          <p dir="auto" className="text-sm break-words text-muted-foreground">
            {errorMessage(error, datasetId)}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={onRetry} disabled={retrying}>
          <RotateCw className={retrying ? 'animate-spin motion-reduce:animate-none' : undefined} aria-hidden="true" />
          {retrying ? t('grid.retrying') : t('grid.tryAgain')}
        </Button>
      </div>
    )
  }

  if (!items) {
    return (
      <div className={GRID_CLASS} aria-busy="true" aria-label={t('grid.loading')}>
        {Array.from({ length: 12 }, (_, index) => (
          <IdentityCardSkeleton key={index} />
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-border px-6 py-12 text-center">
        <SearchX className="mx-auto size-5 text-muted-foreground" aria-hidden="true" />
        <p className="mt-3 text-sm font-medium">
          {search ? t('grid.emptySearch.title', { search }) : t('grid.empty.title')}
        </p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          {search ? t('grid.emptySearch.body') : t('grid.empty.body')}
        </p>
        {search && (
          <Button variant="outline" size="sm" className="mt-4" onClick={onClearSearch}>
            {t('grid.clearSearch')}
          </Button>
        )}
      </div>
    )
  }

  const shown = items.slice(0, visible)
  const remaining = items.length - shown.length

  return (
    <div>
      <ul className={GRID_CLASS}>
        {shown.map((item, index) => (
          <li key={item.identity} className="min-w-0">
            <BlurFade
              inView
              inViewMargin="0px"
              blur="0px"
              offset={4}
              duration={0.25}
              delay={Math.min(index % PAGE_SIZE, 12) * 0.02}
              className="h-full"
            >
              <IdentityCard item={item} bestModel={bestModel} onOpen={onOpen} />
            </BlurFade>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="tabular text-sm text-muted-foreground">
          {search
            ? t('grid.showingMatching', { shown: shown.length, count: items.length })
            : t('grid.showing', { shown: shown.length, count: items.length })}
        </p>
        {remaining > 0 && (
          <Button variant="outline" size="sm" onClick={onShowMore}>
            {t('grid.showMore', { count: Math.min(remaining, PAGE_SIZE) })}
          </Button>
        )}
      </div>
    </div>
  )
}
