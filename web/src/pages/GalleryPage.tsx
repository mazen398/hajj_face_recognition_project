import { useEffect, useMemo, useState } from 'react'
import { MotionConfig } from 'motion/react'
import { TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { DatasetPicker } from '@/components/shared/DatasetModelPicker'
import { PageBody, PageHeader } from '@/components/shared/PageHeader'
import { DatasetBuildState } from '@/features/gallery/DatasetBuildState'
import { GalleryToolbar } from '@/features/gallery/GalleryToolbar'
import { IdentityGrid } from '@/features/gallery/IdentityGrid'
import { IdentitySheet } from '@/features/gallery/IdentitySheet'
import { SummaryStrip, SummaryStripSkeleton } from '@/features/gallery/SummaryStrip'
import {
  errorMessage,
  PAGE_SIZE,
  sortIdentities,
  toApiSearch,
  useDebounced,
  useIdentityList,
  type SortKey,
} from '@/features/gallery/use-gallery'
import { useDataset } from '@/hooks/use-platform'
import { usePlatform } from '@/lib/platform-context'
import type { IdentityItem } from '@/lib/types'

export default function GalleryPage() {
  const { t } = useTranslation('gallery')
  const { dataset: datasetId } = usePlatform()
  // useDatasets retries forever, so a failing request stays "loading": failureReason is the visible sign.
  const { dataset, isLoading, error, failureReason } = useDataset(datasetId)
  const datasetsError = error ?? failureReason
  const ready = dataset?.status === 'ready'
  const bestModel = dataset?.best_model ?? 'lbph'

  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<SortKey>('name')
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [selected, setSelected] = useState<IdentityItem | null>(null)
  const delayedSearch = useDebounced(search.trim(), 250)
  // Typing is debounced; clearing the box (or switching reference set) applies at once.
  const debouncedSearch = search.trim() === '' ? '' : delayedSearch

  // The API only knows English names and ids: an Arabic "Subject 07" is reduced to what it can find.
  const list = useIdentityList(datasetId, toApiSearch(debouncedSearch), ready)

  // A new reference set starts from a clean slate.
  useEffect(() => {
    setSearch('')
    setSelected(null)
  }, [datasetId])

  // Any change to what is listed goes back to the first page.
  useEffect(() => {
    setVisible(PAGE_SIZE)
  }, [datasetId, debouncedSearch, sort])

  const sorted = useMemo(
    () => (list.data ? sortIdentities(list.data.items, sort, bestModel) : undefined),
    [list.data, sort, bestModel],
  )

  const open = (identity: string) => setSelected(sorted?.find((item) => item.identity === identity) ?? null)

  return (
    <MotionConfig reducedMotion="user">
      <PageHeader
        eyebrow={t('common:nav.recognition')}
        title={t('common:nav.gallery')}
        description={t('page.description')}
        actions={<DatasetPicker />}
      />
      <PageBody className="space-y-6">
        {!dataset ? (
          isLoading && !datasetsError ? (
            <>
              <SummaryStripSkeleton />
              <IdentityGrid
                items={undefined}
                visible={0}
                onShowMore={() => {}}
                bestModel={bestModel}
                search=""
                onClearSearch={() => {}}
                onOpen={() => {}}
                error={null}
                onRetry={() => {}}
                retrying={false}
              />
            </>
          ) : (
            <div role="alert" className="flex items-start gap-3 rounded-md border border-no-match/40 bg-no-match/5 px-5 py-4">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-no-match" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-medium">{t('page.loadFailed.title')}</p>
                <p className="text-sm break-words text-muted-foreground">
                  {t('page.loadFailed.body', {
                    message: datasetsError ? errorMessage(datasetsError, datasetId) : t('page.loadFailed.notListed'),
                  })}
                </p>
              </div>
            </div>
          )
        ) : !ready ? (
          <DatasetBuildState dataset={dataset} />
        ) : (
          <>
            <SummaryStrip dataset={dataset} />
            <section aria-label={t('page.identitiesRegion')} className="space-y-4">
              <GalleryToolbar
                search={search}
                onSearch={setSearch}
                sort={sort}
                onSort={setSort}
                matching={list.data?.total}
                enrolled={dataset.identities ?? 0}
                bestModel={bestModel}
                fetching={list.isFetching && (list.isPlaceholderData || search.trim() !== debouncedSearch)}
              />
              <IdentityGrid
                items={sorted}
                visible={visible}
                onShowMore={() => setVisible((count) => count + PAGE_SIZE)}
                bestModel={bestModel}
                search={debouncedSearch}
                onClearSearch={() => setSearch('')}
                onOpen={open}
                error={list.error}
                onRetry={() => list.refetch()}
                retrying={list.isFetching}
                datasetId={datasetId}
              />
              <p className="max-w-3xl text-xs text-muted-foreground">{t('page.footnote')}</p>
            </section>
          </>
        )}
      </PageBody>
      <IdentitySheet dataset={dataset} item={selected} onClose={() => setSelected(null)} />
    </MotionConfig>
  )
}
