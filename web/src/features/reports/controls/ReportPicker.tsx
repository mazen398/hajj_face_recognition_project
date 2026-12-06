// Left column: which report to preview, and the filters that apply to it.
import { useTranslation } from 'react-i18next'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useDatasets } from '@/hooks/use-platform'
import { MODEL_LABELS, datasetLabel } from '@/lib/format'
import type { DatasetId, DatasetStatus, ModelId } from '@/lib/types'
import { REPORT_TYPES, type ReportFilters, type ReportType } from '../model'

const MODELS: ModelId[] = ['lbph', 'pca_lda_knn', 'pca_knn']
const FALLBACK_SETS: { id: DatasetId; status?: DatasetStatus }[] = [{ id: 'dataset1' }, { id: 'dataset2' }]

export function ReportTypeList({ value, onChange }: { value: ReportType; onChange: (type: ReportType) => void }) {
  const { t } = useTranslation('reports')
  return (
    <section aria-labelledby="report-type-heading">
      <h2 id="report-type-heading" className="eyebrow mb-2">
        {t('types.heading')}
      </h2>
      <ToggleGroup
        type="single"
        orientation="vertical"
        spacing={1}
        value={value}
        onValueChange={(next) => next && onChange(next as ReportType)}
        className="w-full flex-col items-stretch"
        aria-label={t('types.ariaLabel')}
      >
        {REPORT_TYPES.map((type) => (
          <ToggleGroupItem
            key={type.id}
            value={type.id}
            className="h-auto w-full flex-col items-start gap-0.5 rounded-sm border border-transparent px-3 py-2.5 text-start whitespace-normal hover:bg-secondary hover:text-foreground data-[state=on]:border-border data-[state=on]:bg-card data-[state=on]:text-foreground"
          >
            <span className="flex w-full items-baseline justify-between gap-2">
              <span className="text-sm font-medium">{type.title}</span>
              <span
                className={
                  type.simulated === 'none'
                    ? 'font-mono text-[0.625rem] uppercase tracking-wider text-primary'
                    : 'font-mono text-[0.625rem] uppercase tracking-wider text-brass'
                }
              >
                {t(`types.source.${type.simulated}`)}
              </span>
            </span>
            <span className="text-xs font-normal text-muted-foreground">{type.description}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </section>
  )
}

interface FiltersProps {
  type: ReportType
  filters: ReportFilters
  onChange: (filters: ReportFilters) => void
}

export function ReportFiltersPanel({ type, filters, onChange }: FiltersProps) {
  const { t } = useTranslation('reports')
  const { data } = useDatasets()
  const sets: { id: DatasetId; status?: DatasetStatus }[] = data?.length ? data : FALLBACK_SETS

  const setOption = (set: { id: DatasetId; status?: DatasetStatus }) => {
    const label = datasetLabel(set.id)
    if (!set.status || set.status === 'ready') return label
    return set.status === 'error' ? t('filters.setFailed', { set: label }) : t('filters.setPreparing', { set: label })
  }

  return (
    <section aria-labelledby="report-filters-heading" className="space-y-3">
      <h2 id="report-filters-heading" className="eyebrow">
        {t('filters.heading')}
      </h2>

      {type === 'crowd' && <p className="text-sm text-muted-foreground">{t('filters.none')}</p>}

      {type === 'recognition' && (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="filter-log-set">{t('common:dataset.picker')}</Label>
            <Select
              value={filters.logDataset}
              onValueChange={(value) => onChange({ ...filters, logDataset: value as DatasetId | 'all' })}
            >
              <SelectTrigger id="filter-log-set" className="h-9 w-full bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('filters.allSets')}</SelectItem>
                {sets.map((set) => (
                  <SelectItem key={set.id} value={set.id}>
                    {datasetLabel(set.id)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="filter-log-model">{t('common:model.picker')}</Label>
            <Select
              value={filters.logModel}
              onValueChange={(value) => onChange({ ...filters, logModel: value as ModelId | 'all' })}
            >
              <SelectTrigger id="filter-log-model" className="h-9 w-full bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('filters.allAlgorithms')}</SelectItem>
                {MODELS.map((model) => (
                  <SelectItem key={model} value={model}>
                    {MODEL_LABELS[model]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </>
      )}

      {(type === 'evaluation' || type === 'brief') && (
        <div className="space-y-1.5">
          <Label htmlFor="filter-evaluation-set">{t('filters.evaluationSet')}</Label>
          <Select
            value={filters.evaluationDataset}
            onValueChange={(value) => onChange({ ...filters, evaluationDataset: value as DatasetId })}
          >
            <SelectTrigger id="filter-evaluation-set" className="h-9 w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sets.map((set) => (
                <SelectItem key={set.id} value={set.id}>
                  {setOption(set)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {type === 'brief' && <p className="text-xs text-muted-foreground">{t('filters.briefNote')}</p>}
        </div>
      )}
    </section>
  )
}
