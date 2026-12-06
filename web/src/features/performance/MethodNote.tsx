// Section 6: how the numbers on this page were produced, and what they do not cover.
import { useTranslation } from 'react-i18next'
import { formatNumber } from '@/lib/format'
import type { DatasetSummary } from '@/lib/types'

export function MethodNote({ dataset }: { dataset?: DatasetSummary }) {
  const { t } = useTranslation('performance')
  const ready = dataset?.status === 'ready'
  const heldOutShare = Math.round((dataset?.test_size ?? 0.2) * 100)
  const split = { reference: 100 - heldOutShare, heldOut: heldOutShare, seed: dataset?.random_state ?? 42 }

  const items: { id: string; term: string; text: string }[] = [
    {
      id: 'split',
      term: t('method.split.term'),
      text:
        ready && dataset.reference_images && dataset.held_out_images
          ? t('method.split.textWithCounts', {
              ...split,
              referenceCount: dataset.reference_images,
              referencePhotos: formatNumber(dataset.reference_images),
              heldOutCount: dataset.held_out_images,
              heldOutPhotos: formatNumber(dataset.held_out_images),
            })
          : t('method.split.text', split),
    },
    { id: 'fitting', term: t('method.fitting.term'), text: t('method.fitting.text') },
    { id: 'evaluation', term: t('method.evaluation.term'), text: t('method.evaluation.text') },
    { id: 'confidence', term: t('method.confidence.term'), text: t('method.confidence.text') },
    { id: 'limits', term: t('method.limits.term'), text: t('method.limits.text') },
  ]

  return (
    <dl className="rounded-md border border-border bg-card">
      {items.map((item) => (
        <div key={item.id} className="grid gap-x-6 gap-y-1 border-b border-border px-4 py-3.5 last:border-b-0 md:grid-cols-[9rem_minmax(0,1fr)]">
          <dt className="eyebrow pt-0.5">{item.term}</dt>
          <dd className="max-w-3xl text-sm leading-relaxed">{item.text}</dd>
        </div>
      ))}
    </dl>
  )
}
