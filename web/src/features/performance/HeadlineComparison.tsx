// Section 1: the three models on the selected reference set, as a ranked ledger.
import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Progress } from '@/components/ui/progress'
import { MODEL_DESCRIPTIONS, MODEL_LABELS, formatNumber, percent } from '@/lib/format'
import type { DatasetSummary, ModelSummary } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Measured } from './Report'
import { counted, formatSeconds, modelInline, parameterRows, points, tp } from './lib'

function Fact({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={cn('bg-card px-4 py-3', className)}>
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1 font-mono text-sm tabular">{value}</dd>
    </div>
  )
}

function ModelRow({ model, rank, best }: { model: ModelSummary; rank: number; best: boolean }) {
  const { t } = useTranslation('performance')
  return (
    <li
      className={cn(
        'grid gap-x-8 gap-y-4 border-s-2 px-4 py-5 md:grid-cols-[minmax(0,1fr)_11rem] xl:grid-cols-[minmax(0,1.1fr)_12rem_minmax(0,1.2fr)]',
        best ? 'border-s-primary bg-primary/[0.03]' : 'border-s-transparent',
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-mono text-xs text-muted-foreground tabular" dir="ltr">
            {String(rank).padStart(2, '0')}
          </span>
          <h3 className="font-display text-lg font-medium tracking-tight" dir="ltr">
            {MODEL_LABELS[model.id]}
          </h3>
          {best && (
            <span className="inline-flex items-center gap-1 rounded-sm border border-primary/30 px-1.5 py-0.5 font-mono text-[0.6875rem] uppercase tracking-wider text-primary">
              <Check className="size-3" aria-hidden />
              {t('headline.best')}
            </span>
          )}
        </div>
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">{MODEL_DESCRIPTIONS[model.id]}</p>
      </div>

      <div>
        <p className="eyebrow">{t('headline.accuracy')}</p>
        <p className={cn('mt-1 font-display text-5xl leading-none font-medium', best ? 'text-primary' : 'text-foreground')}>
          {/* A figure with its percent sign: one left-to-right unit in every language */}
          <span dir="ltr" className="inline-block">
            <Measured value={model.accuracy * 100} />
            <span className="ms-0.5 text-2xl text-muted-foreground">%</span>
          </span>
        </p>
        {/* Progress sizes its indicator by width, so it fills from the start side of the reading direction */}
        <Progress
          value={model.accuracy * 100}
          aria-label={t('headline.accuracyAria', { model: MODEL_LABELS[model.id] })}
          className="mt-3 h-1 rounded-none bg-border"
        />
        <p className="mt-2 font-mono text-xs text-muted-foreground tabular">
          {t('headline.correctOf', { ...counted(model.test_images), correct: formatNumber(model.correct) })}
        </p>
      </div>

      <dl className="grid grid-cols-2 content-start gap-x-6 gap-y-3 md:col-span-2 sm:grid-cols-3 xl:col-span-1 xl:grid-cols-2">
        <div>
          <dt className="eyebrow">{t('headline.trainingTime')}</dt>
          <dd className="mt-0.5 font-mono text-sm tabular">{formatSeconds(model.train_seconds)}</dd>
        </div>
        {parameterRows(model).map((row) => (
          <div key={row.id}>
            <dt className="eyebrow">{row.label}</dt>
            <dd className="mt-0.5 font-mono text-sm tabular">{row.value}</dd>
          </div>
        ))}
      </dl>
    </li>
  )
}

export function headlineSentence(dataset: DatasetSummary) {
  const ranked = [...(dataset.models ?? [])].sort((a, b) => b.accuracy - a.accuracy)
  const [first, second] = ranked
  if (!first) return null
  const values = {
    ...counted(first.test_images),
    model: modelInline(first.id),
    correct: formatNumber(first.correct),
    accuracy: percent(first.accuracy),
  }
  if (!second) return tp('headline.sentence', values)
  return tp('headline.sentenceAhead', {
    ...values,
    points: points(first.accuracy, second.accuracy),
    second: modelInline(second.id),
  })
}

export function HeadlineComparison({ dataset }: { dataset: DatasetSummary }) {
  const { t } = useTranslation('performance')
  const ranked = [...(dataset.models ?? [])].sort((a, b) => b.accuracy - a.accuracy)
  const chance = dataset.identities ? 1 / dataset.identities : null

  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <dl className="grid grid-cols-2 gap-px border-b border-border bg-border xl:grid-cols-5">
        <Fact label={t('headline.facts.identities')} value={formatNumber(dataset.identities ?? 0)} />
        <Fact label={t('headline.facts.referencePhotos')} value={formatNumber(dataset.reference_images ?? 0)} />
        <Fact label={t('headline.facts.heldOutPhotos')} value={formatNumber(dataset.held_out_images ?? 0)} />
        <Fact label={t('headline.facts.input')} value={t('headline.facts.inputValue', { size: dataset.image_size ?? 64 })} />
        <Fact
          label={t('headline.facts.chance')}
          value={
            chance === null
              ? t('headline.facts.unknown')
              : t('headline.facts.chanceValue', { percent: percent(chance), identities: dataset.identities })
          }
          className="col-span-2 xl:col-span-1"
        />
      </dl>
      {ranked.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">{t('headline.noModels')}</p>
      ) : (
        <ol className="divide-y divide-border">
          {ranked.map((model, index) => (
            <ModelRow key={model.id} model={model} rank={index + 1} best={model.id === (dataset.best_model ?? ranked[0].id)} />
          ))}
        </ol>
      )}
    </div>
  )
}
