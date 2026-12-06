// "Run a screening batch": screens random held-out photos through the real algorithms
// and logs every result, so the reports have recognitions to report on.
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Loader2, Play } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { AnimatedList } from '@/components/ui/animated-list'
import { BorderBeam } from '@/components/ui/border-beam'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { queryKeys, useDatasets } from '@/hooks/use-platform'
import { isRtl } from '@/i18n'
import { api } from '@/lib/api'
import { MODEL_LABELS, datasetLabel, percent, stageLabel } from '@/lib/format'
import { usePlatform } from '@/lib/platform-context'
import type { BatchResponse, DatasetId, ModelChoice, ModelId } from '@/lib/types'
import { errorText, count as formatCount, pct, plural } from '../data/text'

const COUNTS = [20, 50, 100, 200, 300]
const MODELS: ModelId[] = ['lbph', 'pca_lda_knn', 'pca_knn']

function BatchResult({ result, setLabel }: { result: BatchResponse; setLabel: string }) {
  const { t } = useTranslation('reports')
  const reduced = useReducedMotion()
  const rows = [...result.models].sort((a, b) => b.accuracy - a.accuracy)
  const items = rows.map((row) => (
    <div key={row.model} className="rounded-sm border border-border bg-card px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{MODEL_LABELS[row.model]}</span>
        <span className="tabular font-display text-lg leading-none">{pct(row.accuracy)}</span>
      </div>
      <p className="tabular mt-1 text-xs text-muted-foreground">
        {t('batch.rowSummary', {
          correct: formatCount(row.correct),
          screened: formatCount(row.screened),
          confidence: pct(row.mean_confidence),
        })}
      </p>
      <p className="tabular mt-1.5 flex flex-wrap gap-x-3 font-mono text-[0.6875rem]">
        <span className="text-match">{t('batch.verdict.match', { value: formatCount(row.verdicts.match) })}</span>
        <span className="text-review">{t('batch.verdict.review', { value: formatCount(row.verdicts.review) })}</span>
        <span className="text-no-match">
          {t('batch.verdict.no_match', { value: formatCount(row.verdicts.no_match) })}
        </span>
      </p>
    </div>
  ))

  return (
    <div className="space-y-2" aria-live="polite">
      <p className="tabular text-xs text-muted-foreground">
        {plural('reports:batch.last', result.screened, {
          set: setLabel,
          seconds: (result.duration_ms / 1000).toFixed(2),
        })}
      </p>
      {reduced ? (
        <div className="space-y-2">{items}</div>
      ) : (
        // AnimatedList reveals its children one by one and stacks the newest on top,
        // so pass them worst-first to end with the most accurate algorithm at the top.
        <AnimatedList key={result.batch_id} delay={220} className="items-stretch gap-2">
          {[...items].reverse()}
        </AnimatedList>
      )}
    </div>
  )
}

export function BatchControl() {
  const { t } = useTranslation('reports')
  const platform = usePlatform()
  const datasets = useDatasets()
  const queryClient = useQueryClient()
  const [dataset, setDataset] = useState<DatasetId>(platform.dataset)
  const [model, setModel] = useState<ModelChoice>('all')
  const [count, setCount] = useState(100)

  const selected = datasets.data?.find((item) => item.id === dataset)
  const ready = selected?.status === 'ready'

  const batch = useMutation({
    mutationFn: () => api.batch(dataset, model, count),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.recognitions })
      toast.success(plural('reports:batch.toastTitle', result.screened), {
        description: plural('reports:batch.toastDescription', result.entries.length),
      })
    },
  })

  const resultSet = datasets.data?.find((item) => item.id === batch.data?.dataset)
  const resultSetLabel = resultSet ? datasetLabel(resultSet.id) : t('batch.selectedSet')

  return (
    <section
      id="screening-batch"
      tabIndex={-1}
      aria-labelledby="batch-heading"
      className="relative scroll-mt-6 overflow-hidden rounded-md border border-border bg-card/60 p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {batch.isPending && (
        <BorderBeam size={70} duration={4} colorFrom="var(--primary)" colorTo="var(--primary)" reverse={isRtl()} />
      )}
      <h2 id="batch-heading" className="font-display text-lg leading-tight font-medium">
        {t('batch.heading')}
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">{t('batch.description')}</p>

      <div className="mt-4 space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="batch-set">{t('common:dataset.picker')}</Label>
          <Select value={dataset} onValueChange={(value) => setDataset(value as DatasetId)} disabled={batch.isPending}>
            <SelectTrigger id="batch-set" className="h-9 w-full bg-card">
              <SelectValue placeholder={t('common:dataset.picker')} />
            </SelectTrigger>
            <SelectContent>
              {(datasets.data ?? []).map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {datasetLabel(item.id)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="batch-model">{t('common:model.picker')}</Label>
          <Select value={model} onValueChange={(value) => setModel(value as ModelChoice)} disabled={batch.isPending}>
            <SelectTrigger id="batch-model" className="h-9 w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('batch.allThree')}</SelectItem>
              {MODELS.map((id) => (
                <SelectItem key={id} value={id}>
                  {MODEL_LABELS[id]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label id="batch-count-label">{t('batch.photosToScreen')}</Label>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={String(count)}
            onValueChange={(value) => value && setCount(Number(value))}
            disabled={batch.isPending}
            aria-labelledby="batch-count-label"
            className="w-full"
          >
            {COUNTS.map((option) => (
              <ToggleGroupItem
                key={option}
                value={String(option)}
                className="tabular flex-1 bg-card font-mono text-xs data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
              >
                {option}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        {datasets.isPending && datasets.failureCount === 0 && <Skeleton className="h-9 w-full" />}
        {!datasets.data && datasets.failureCount > 0 && (
          <p role="alert" className="flex gap-2 text-xs text-destructive">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {t('batch.unreachable')}
          </p>
        )}
        {selected && selected.status === 'error' && (
          <p role="alert" className="flex gap-2 text-xs text-destructive">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
              {t('batch.setFailed', {
                set: datasetLabel(selected.id),
                error: selected.error ?? t('batch.noMessage'),
              })}
            </span>
          </p>
        )}
        {selected && selected.status !== 'ready' && selected.status !== 'error' && (
          <div role="status" className="text-xs text-muted-foreground">
            <div className="flex items-baseline justify-between gap-2 font-mono">
              <span>{selected.stage ? stageLabel(selected.stage) : t('common:stage.waiting')}</span>
              <span className="tabular">{percent(selected.progress, 0)}</span>
            </div>
            <Progress
              value={Math.round(selected.progress * 100)}
              className="mt-1.5 h-1.5 rounded-sm"
              aria-label={t('batch.progress')}
            />
            <p className="mt-1.5">{t('batch.preparing')}</p>
          </div>
        )}

        <Button className="w-full" onClick={() => batch.mutate()} disabled={!ready || batch.isPending}>
          {batch.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Play aria-hidden />}
          {batch.isPending ? t('batch.running', { count }) : t('batch.run', { count })}
        </Button>

        {batch.isError && (
          <p role="alert" className="flex gap-2 text-xs text-destructive">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>{t('batch.failed', { error: errorText(batch.error, t('batch.unknownError')) })}</span>
          </p>
        )}
        {batch.data && !batch.isPending && <BatchResult result={batch.data} setLabel={resultSetLabel} />}
      </div>
    </section>
  )
}
