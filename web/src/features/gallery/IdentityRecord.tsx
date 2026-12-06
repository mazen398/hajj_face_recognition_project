import { useTranslation } from 'react-i18next'
import { DemoDataNote } from '@/components/shared/PageHeader'
import { Progress } from '@/components/ui/progress'
import { MODEL_LABELS, percent } from '@/lib/format'
import type { DatasetSummary, ModelId } from '@/lib/types'
import { getPilgrimRecord } from '@/mock/operations'
import { MODEL_ORDER } from './use-gallery'

interface ModelAccuracyProps {
  accuracy: Record<ModelId, number | null>
  heldOutCount: number
  dataset: DatasetSummary | undefined
}

/** Held-out accuracy for one identity, next to the whole-set figure for each model. */
export function ModelAccuracy({ accuracy, heldOutCount, dataset }: ModelAccuracyProps) {
  const { t } = useTranslation('gallery')
  return (
    <section aria-labelledby="identity-accuracy">
      <h3 id="identity-accuracy" className="eyebrow">
        {t('record.heading')}
      </h3>
      <p className="mt-1 text-sm text-muted-foreground">{t('record.intro', { count: heldOutCount })}</p>
      <dl className="mt-3 divide-y divide-border rounded-md border border-border bg-card">
        {MODEL_ORDER.map((id) => {
          const value = accuracy[id]
          const measured = value !== null && value !== undefined
          const overall = dataset?.models?.find((model) => model.id === id)?.accuracy
          return (
            <div key={id} className="grid grid-cols-[9rem_1fr_auto] items-center gap-x-4 gap-y-1 px-3.5 py-2.5">
              <dt className="text-sm font-medium">
                {/* Algorithm names stay Latin and keep their order in Arabic */}
                <span dir="ltr" className="font-sans">
                  {MODEL_LABELS[id]}
                </span>
                {dataset?.best_model === id && (
                  <span className="ms-1.5 font-mono text-[0.625rem] tracking-wider text-brass uppercase rtl:font-sans">
                    {t('record.best')}
                  </span>
                )}
              </dt>
              <dd className="contents">
                {/* The shared Progress fills from the start side in both directions */}
                <Progress
                  value={measured ? value * 100 : 0}
                  aria-label={t('record.barLabel', { model: MODEL_LABELS[id] })}
                  className="h-1.5 bg-muted"
                />
                <span className="text-end">
                  <span className="tabular font-display text-lg leading-none font-medium rtl:font-sans">
                    {measured ? percent(value, 0) : t('accuracy.notMeasured')}
                  </span>
                  {measured && (
                    <span dir="ltr" className="tabular ms-1.5 font-mono text-[0.6875rem] text-muted-foreground">
                      {Math.round(value * heldOutCount)}/{heldOutCount}
                    </span>
                  )}
                </span>
                {overall !== undefined && (
                  <span className="tabular col-start-2 col-end-4 font-mono text-[0.6875rem] text-muted-foreground rtl:font-sans">
                    {t('record.wholeSet', { value: percent(overall) })}
                  </span>
                )}
              </dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}

interface RecordRow {
  key: string
  label: string
  value: string
  /** Codes and time ranges read left to right in every language */
  ltr: boolean
}

/** The fictional service record a confirmed match would bring up. Proof of concept only. */
export function ServiceRecord({ identity }: { identity: string }) {
  const { t } = useTranslation('gallery')
  const record = getPilgrimRecord(identity)
  // `mobility` is the raw key; the mock layer gives its label in the current language.
  const mobility = record.mobilityLabel || record.mobility
  const rows: RecordRow[] = [
    { key: 'permitNumber', label: t('record.service.fields.permitNumber'), value: record.permitNumber, ltr: true },
    { key: 'campaign', label: t('record.service.fields.campaign'), value: record.campaign, ltr: false },
    { key: 'camp', label: t('record.service.fields.camp'), value: record.camp, ltr: false },
    { key: 'jamaratSlot', label: t('record.service.fields.jamaratSlot'), value: record.jamaratSlot, ltr: true },
    { key: 'mobility', label: t('record.service.fields.mobility'), value: mobility, ltr: false },
  ]
  return (
    <section aria-labelledby="identity-record">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="identity-record" className="eyebrow">
          {t('record.service.heading')}
        </h3>
        <DemoDataNote>{t('common:demo.fictionalRecord')}</DemoDataNote>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{t('record.service.intro')}</p>
      <dl className="mt-3 grid grid-cols-1 gap-px overflow-hidden rounded-md border border-dashed border-brass/50 bg-border sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.key} className="bg-card px-3.5 py-2 last:sm:col-span-2">
            <dt className="eyebrow">{row.label}</dt>
            <dd className="tabular mt-0.5 text-sm">
              <span dir={row.ltr ? 'ltr' : 'auto'} className="font-sans">
                {row.value}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
