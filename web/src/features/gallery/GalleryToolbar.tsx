import { LoaderCircle, Search, X } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { isRtl } from '@/i18n'
import { MODEL_LABELS } from '@/lib/format'
import type { ModelId } from '@/lib/types'
import { SORT_LABELS, type SortKey } from './use-gallery'

interface GalleryToolbarProps {
  search: string
  onSearch: (value: string) => void
  sort: SortKey
  onSort: (value: SortKey) => void
  /** Identities matching the search, undefined while the first answer is loading */
  matching: number | undefined
  enrolled: number
  bestModel: ModelId
  fetching: boolean
}

export function GalleryToolbar(props: GalleryToolbarProps) {
  const { search, onSearch, sort, onSort, matching, enrolled, bestModel, fetching } = props
  const { t } = useTranslation('gallery')
  const ranksByAccuracy = sort === 'hardest' || sort === 'easiest'

  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="relative w-72 max-w-full">
          <Search
            className="pointer-events-none absolute top-1/2 start-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="text"
            inputMode="search"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && search) onSearch('')
            }}
            placeholder={t('toolbar.searchPlaceholder')}
            aria-label={t('toolbar.searchLabel')}
            className="h-9 bg-card ps-8 pe-8"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearch('')}
              aria-label={t('toolbar.clearSearch')}
              className="absolute top-1/2 end-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
        <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
          <span>
            <Trans
              t={t}
              i18nKey="toolbar.count"
              count={enrolled}
              values={{ matching: matching ?? '...', enrolled }}
              components={{ n: <span className="tabular font-mono text-foreground" /> }}
            />
          </span>
          {fetching && (
            <LoaderCircle
              className="size-3.5 animate-spin motion-reduce:animate-none"
              role="img"
              aria-label={t('toolbar.searching')}
            />
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {ranksByAccuracy && (
          <p className="text-xs text-muted-foreground">{t('toolbar.rankedBy', { model: MODEL_LABELS[bestModel] })}</p>
        )}
        <div className="flex items-center gap-2">
          <Label htmlFor="gallery-sort" className="eyebrow">
            {t('toolbar.sort')}
          </Label>
          <Select value={sort} onValueChange={(value) => onSort(value as SortKey)} dir={isRtl() ? 'rtl' : 'ltr'}>
            <SelectTrigger id="gallery-sort" className="h-9 min-w-48 bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                <SelectItem key={key} value={key}>
                  {SORT_LABELS[key]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  )
}
