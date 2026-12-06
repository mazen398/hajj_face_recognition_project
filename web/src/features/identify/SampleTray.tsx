import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Shuffle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { queryKeys } from '@/hooks/use-platform'
import { api } from '@/lib/api'
import type { DatasetId, ImageRef } from '@/lib/types'
import { cn } from '@/lib/utils'
import { FacePhoto, apiErrorMessage } from './parts'

interface SampleTrayProps {
  dataset: DatasetId
  ready: boolean
  selectedId: number | null
  disabled: boolean
  onSelect: (sample: ImageRef) => void
}

const COUNT = 12

/** Held-out photos (never seen in training) that can be used as probes with a known answer. */
export function SampleTray({ dataset, ready, selectedId, disabled, onSelect }: SampleTrayProps) {
  const { t } = useTranslation('identify')
  const [seed, setSeed] = useState(1)
  const samples = useQuery({
    queryKey: queryKeys.samples(dataset, seed),
    queryFn: () => api.samples(dataset, COUNT, seed),
    enabled: ready,
    staleTime: Infinity,
    placeholderData: keepPreviousData,
  })
  const items = samples.data?.filter((item) => item.url.includes(`/${dataset}/`)) ?? []

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-medium">{t('samples.title')}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">{t('samples.description')}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          disabled={!ready || samples.isFetching || disabled}
          onClick={() => setSeed((current) => current + 1)}
        >
          <Shuffle className={cn(samples.isFetching && 'animate-pulse motion-reduce:animate-none')} aria-hidden />
          {t('samples.shuffle')}
        </Button>
      </div>

      <div className="mt-3">
        {!ready ? (
          <p className="rounded-sm border border-dashed border-border px-3 py-4 text-xs text-muted-foreground">
            {t('samples.notReady')}
          </p>
        ) : samples.isError ? (
          <div role="alert" className="rounded-sm border border-no-match/30 bg-no-match/5 px-3 py-3 text-xs">
            <p className="font-medium text-no-match">{t('samples.errorTitle')}</p>
            <p className="mt-0.5 text-muted-foreground">{apiErrorMessage(samples.error, dataset)}</p>
            <Button type="button" variant="outline" size="xs" className="mt-2" onClick={() => samples.refetch()}>
              {t('samples.retry')}
            </Button>
          </div>
        ) : samples.isPending || (samples.isPlaceholderData && items.length === 0) ? (
          <div className="grid grid-cols-6 gap-1.5" aria-busy="true" aria-label={t('samples.loading')}>
            {Array.from({ length: COUNT }, (_, index) => (
              <Skeleton key={index} className="aspect-[7/8] rounded-sm" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="rounded-sm border border-dashed border-border px-3 py-4 text-xs text-muted-foreground">
            {t('samples.empty')}
          </p>
        ) : (
          <ul className={cn('grid grid-cols-6 gap-1.5', samples.isPlaceholderData && 'opacity-60')}>
            {items.map((sample) => {
              const selected = sample.sample_id === selectedId
              return (
                <li key={sample.sample_id}>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-pressed={selected}
                    aria-label={t('samples.useAsProbe', { id: sample.sample_id })}
                    title={t('photo.heldOutNumber', { id: sample.sample_id })}
                    onClick={() => onSelect(sample)}
                    className={cn(
                      'block w-full rounded-sm outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed disabled:opacity-60',
                      selected ? 'ring-2 ring-primary ring-offset-2 ring-offset-card' : 'hover:opacity-80',
                    )}
                  >
                    <FacePhoto src={sample.url} alt={t('photo.heldOutAlt', { id: sample.sample_id })} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
