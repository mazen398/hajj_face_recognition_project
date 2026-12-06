import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RotateCw, TriangleAlert, X } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { isRtl } from '@/i18n'
import { datasetLabel, identityName } from '@/lib/format'
import type { DatasetSummary, IdentityItem, ImageRef } from '@/lib/types'
import { ModelAccuracy, ServiceRecord } from './IdentityRecord'
import { PhotoGrid } from './PhotoGrid'
import { errorMessage, useIdentityDetail } from './use-gallery'

interface IdentitySheetProps {
  dataset: DatasetSummary | undefined
  /** The card that was opened; null closes the sheet */
  item: IdentityItem | null
  onClose: () => void
}

export function IdentitySheet({ dataset, item: openItem, onClose }: IdentitySheetProps) {
  const navigate = useNavigate()
  const { t } = useTranslation('gallery')
  const rtl = isRtl()
  // Keep the last identity rendered while the sheet slides shut, so it does not close empty.
  const [lastItem, setLastItem] = useState(openItem)
  if (openItem && openItem !== lastItem) setLastItem(openItem)
  const item = openItem ?? lastItem
  const datasetId = dataset?.id ?? 'dataset1'
  const detail = useIdentityDetail(datasetId, item?.identity ?? null)
  const name = item ? identityName(item.identity, item.display_name) : ''

  const { reference, heldOut } = useMemo(() => {
    const images = detail.data?.images ?? []
    return {
      reference: images.filter((image) => image.split === 'reference'),
      heldOut: images.filter((image) => image.split === 'held_out'),
    }
  }, [detail.data])

  const useAsProbe = (photo: ImageRef) => {
    const params = new URLSearchParams({ sample: String(photo.sample_id), dataset: datasetId })
    navigate(`/?${params}`)
  }

  return (
    <Sheet open={openItem !== null} onOpenChange={(open) => !open && onClose()}>
      {/* The sheet opens from the end side of the reading direction; its own close button is
          drawn here (not by SheetContent) so that it sits on the end side and is translated. */}
      <SheetContent side={rtl ? 'left' : 'right'} showCloseButton={false} className="w-full gap-0 p-0 sm:max-w-2xl">
        {item && (
          <>
            <SheetHeader className="flex-row items-center gap-4 border-b border-border px-6 py-5 pe-12">
              <div className="aspect-[7/8] w-16 shrink-0 overflow-hidden rounded-sm border border-border bg-muted">
                <img src={item.cover.url} alt={t('card.photoAlt', { name })} className="size-full object-cover" />
              </div>
              <div className="min-w-0">
                <p className="eyebrow">{t('sheet.eyebrow', { dataset: dataset ? datasetLabel(dataset.id) : '' })}</p>
                <SheetTitle className="mt-1 truncate font-display text-2xl leading-tight font-medium rtl:font-sans">
                  <bdi>{name}</bdi>
                </SheetTitle>
                <SheetDescription className="tabular mt-0.5 font-mono text-xs rtl:font-sans">
                  <Trans
                    t={t}
                    i18nKey="sheet.description"
                    values={{
                      identity: item.identity,
                      reference: item.reference_count,
                      heldOut: item.held_out_count,
                    }}
                    components={{ id: <span dir="ltr" className="font-mono" /> }}
                  />
                </SheetDescription>
              </div>
            </SheetHeader>

            <ScrollArea className="min-h-0 flex-1" dir={rtl ? 'rtl' : 'ltr'}>
              <div className="space-y-7 px-6 py-6">
                <ModelAccuracy
                  accuracy={detail.data?.accuracy ?? item.accuracy}
                  heldOutCount={item.held_out_count}
                  dataset={dataset}
                />
                <ServiceRecord identity={item.identity} />

                <section aria-label={t('sheet.photosRegion')}>
                  {detail.isError ? (
                    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md border border-no-match/40 bg-no-match/5 px-4 py-3">
                      <TriangleAlert className="size-4 shrink-0 text-no-match" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{t('sheet.loadFailed', { name })}</p>
                        <p dir="auto" className="text-sm break-words text-muted-foreground">
                          {errorMessage(detail.error, datasetId)}
                        </p>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => detail.refetch()} disabled={detail.isFetching}>
                        <RotateCw
                          className={detail.isFetching ? 'animate-spin motion-reduce:animate-none' : undefined}
                          aria-hidden="true"
                        />
                        {detail.isFetching ? t('grid.retrying') : t('grid.tryAgain')}
                      </Button>
                    </div>
                  ) : !detail.data ? (
                    <div aria-busy="true" aria-label={t('sheet.loadingPhotos')}>
                      <Skeleton className="h-9 w-72 max-w-full" />
                      <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                        {Array.from({ length: 10 }, (_, index) => (
                          <Skeleton key={index} className="aspect-[7/9] rounded-sm" />
                        ))}
                      </div>
                    </div>
                  ) : (
                    <Tabs key={item.identity} defaultValue="held_out" dir={rtl ? 'rtl' : 'ltr'}>
                      <TabsList>
                        <TabsTrigger value="held_out">
                          {t('sheet.tabs.heldOut')}{' '}
                          <span className="tabular font-mono text-xs opacity-70">{heldOut.length}</span>
                        </TabsTrigger>
                        <TabsTrigger value="reference">
                          {t('sheet.tabs.reference')}{' '}
                          <span className="tabular font-mono text-xs opacity-70">{reference.length}</span>
                        </TabsTrigger>
                      </TabsList>
                      <TabsContent value="held_out" className="mt-3">
                        <p className="mb-3 text-sm text-muted-foreground">{t('sheet.heldOutIntro')}</p>
                        <PhotoGrid photos={heldOut} kind="held_out" displayName={name} onUseAsProbe={useAsProbe} />
                      </TabsContent>
                      <TabsContent value="reference" className="mt-3">
                        <p className="mb-3 text-sm text-muted-foreground">{t('sheet.referenceIntro')}</p>
                        <PhotoGrid photos={reference} kind="reference" displayName={name} />
                      </TabsContent>
                    </Tabs>
                  )}
                </section>
              </div>
            </ScrollArea>
          </>
        )}
        <SheetClose className="absolute top-4 end-4 rounded-xs opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none data-[state=open]:bg-secondary">
          <X className="size-4" />
          <span className="sr-only">{t('sheet.close')}</span>
        </SheetClose>
      </SheetContent>
    </Sheet>
  )
}
