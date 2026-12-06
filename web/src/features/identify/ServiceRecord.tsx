import { useTranslation } from 'react-i18next'
import { DemoDataNote } from '@/components/shared/PageHeader'
import { getPilgrimRecord } from '@/mock/operations'
import type { ModelResult } from '@/lib/types'
import { Fact, Ltr, Section, ltrText } from './parts'

/** Illustrative service record that a confirmed match would open. Fictional data only. */
export function ServiceRecord({ result }: { result: ModelResult }) {
  const { t } = useTranslation('identify')
  if (result.verdict !== 'match') return null
  const record = getPilgrimRecord(result.identity)
  // The mock layer supplies the mobility level in the current language
  const mobility = record.mobilityLabel
  return (
    <Section
      eyebrow={t('record.eyebrow')}
      title={t('record.title')}
      aside={<DemoDataNote>{t('common:demo.fictionalRecord')}</DemoDataNote>}
    >
      <dl className="grid gap-x-6 gap-y-3 @md:grid-cols-2 @3xl:grid-cols-5">
        <Fact label={t('record.permitNumber')}>
          <Ltr className="tabular font-mono">{record.permitNumber}</Ltr>
        </Fact>
        <Fact label={t('record.campaign')}>{record.campaign}</Fact>
        <Fact label={t('record.camp')}>{record.camp}</Fact>
        <Fact label={t('record.jamaratSlot')}>
          <Ltr className="tabular font-mono">{record.jamaratSlot}</Ltr>
        </Fact>
        <Fact label={t('record.mobility')}>{mobility}</Fact>
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">{t('record.note', { identity: ltrText(result.identity) })}</p>
    </Section>
  )
}
