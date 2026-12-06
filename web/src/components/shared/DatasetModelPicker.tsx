import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useDatasets } from '@/hooks/use-platform'
import { t } from '@/i18n'
import { MODEL_LABELS, datasetLabel, percent } from '@/lib/format'
import { usePlatform } from '@/lib/platform-context'
import type { DatasetId, ModelChoice, ModelId } from '@/lib/types'

/** Reference set selector, bound to the shared platform selection. */
export function DatasetPicker() {
  const { dataset, setDataset } = usePlatform()
  const { data } = useDatasets()
  return (
    <Select value={dataset} onValueChange={(value) => setDataset(value as DatasetId)}>
      <SelectTrigger className="h-9 min-w-52 bg-card" aria-label={t('common:dataset.picker')}>
        <SelectValue placeholder={t('common:dataset.picker')} />
      </SelectTrigger>
      <SelectContent>
        {(data ?? []).map((item) => (
          <SelectItem key={item.id} value={item.id}>
            {datasetLabel(item.id)}
            {' · '}
            {item.status === 'ready'
              ? t('common:dataset.identities', { count: item.identities })
              : t('common:dataset.preparing')}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Algorithm selector. `allowAll` adds the "compare all three" option. */
export function ModelPicker({ allowAll = true }: { allowAll?: boolean }) {
  const { dataset, model, setModel } = usePlatform()
  const { data } = useDatasets()
  const models = data?.find((item) => item.id === dataset)?.models
  const value = !allowAll && model === 'all' ? 'lbph' : model
  return (
    <Select value={value} onValueChange={(next) => setModel(next as ModelChoice)}>
      <SelectTrigger className="h-9 min-w-52 bg-card" aria-label={t('common:model.picker')}>
        <SelectValue placeholder={t('common:model.picker')} />
      </SelectTrigger>
      <SelectContent>
        {allowAll && <SelectItem value="all">{t('common:model.compareAll')}</SelectItem>}
        {(Object.keys(MODEL_LABELS) as ModelId[]).map((id) => {
          const accuracy = models?.find((item) => item.id === id)?.accuracy
          return (
            <SelectItem key={id} value={id}>
              {MODEL_LABELS[id]}
              {accuracy !== undefined && ` · ${t('common:model.accurate', { value: percent(accuracy) })}`}
            </SelectItem>
          )
        })}
      </SelectContent>
    </Select>
  )
}
