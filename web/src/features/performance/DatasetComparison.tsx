// Section 2: held-out accuracy of each model on both reference sets, side by side.
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { MODEL_LABELS, datasetDescription, datasetLabel, formatNumber, percent } from '@/lib/format'
import type { DatasetId, DatasetSummary, ModelSummary } from '@/lib/types'
import { DatasetProgress } from './DatasetProgress'
import { Figure, axisLabelStyle, tooltipRow } from './Report'
import { MODEL_ORDER, counted, modelInline, points, setInline, tp } from './lib'

const SERIES_COLOR: Record<DatasetId, string> = { dataset1: 'var(--chart-1)', dataset2: 'var(--chart-2)' }

const bestOf = (dataset: DatasetSummary): ModelSummary | undefined =>
  [...(dataset.models ?? [])].sort((a, b) => b.accuracy - a.accuracy)[0]

function takeaway(datasets: DatasetSummary[]) {
  const ready = datasets.filter((d) => d.status === 'ready' && bestOf(d))
  if (ready.length === 0) return tp('comparison.takeaway.none')
  if (ready.length === 1) {
    const best = bestOf(ready[0])!
    const waiting = datasets.find((d) => d.status !== 'ready')
    const key = !waiting ? 'onlyOne' : waiting.status === 'error' ? 'onlyOneFailed' : 'onlyOneBuilding'
    return tp(`comparison.takeaway.${key}`, {
      set: setInline(ready[0].id),
      model: modelInline(best.id),
      accuracy: percent(best.accuracy),
      other: waiting ? setInline(waiting.id) : '',
    })
  }
  const [strong, weak] = [...ready].sort((a, b) => bestOf(b)!.accuracy - bestOf(a)!.accuracy)
  const top = bestOf(strong)!
  const low = bestOf(weak)!
  return tp('comparison.takeaway.both', {
    top: percent(top.accuracy),
    strong: setInline(strong.id),
    topModel: modelInline(top.id),
    low: percent(low.accuracy),
    weak: setInline(weak.id),
    lowModel: modelInline(low.id),
    points: points(top.accuracy, low.accuracy),
  })
}

function SetSummary({ dataset }: { dataset: DatasetSummary }) {
  const { t } = useTranslation('performance')
  if (dataset.status !== 'ready') return <DatasetProgress dataset={dataset} compact />
  const best = bestOf(dataset)
  return (
    <div className="border-s-2 ps-3" style={{ borderColor: SERIES_COLOR[dataset.id] }}>
      <p className="text-sm font-medium">{datasetLabel(dataset.id)}</p>
      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{datasetDescription(dataset.id)}</p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 font-mono text-xs tabular">
        <dt className="text-muted-foreground">{t('comparison.summary.identities')}</dt>
        <dd>{formatNumber(dataset.identities ?? 0)}</dd>
        <dt className="text-muted-foreground">{t('comparison.summary.heldOutPhotos')}</dt>
        <dd>{formatNumber(dataset.held_out_images ?? 0)}</dd>
        <dt className="text-muted-foreground">{t('comparison.summary.chance')}</dt>
        <dd>{dataset.identities ? percent(1 / dataset.identities) : t('comparison.summary.unknown')}</dd>
        <dt className="text-muted-foreground">{t('comparison.summary.best')}</dt>
        <dd>
          {best
            ? t('comparison.summary.bestValue', { model: modelInline(best.id), accuracy: percent(best.accuracy) })
            : t('comparison.summary.noBest')}
        </dd>
      </dl>
    </div>
  )
}

export function DatasetComparison({ datasets }: { datasets: DatasetSummary[] }) {
  const { t } = useTranslation('performance')
  const ready = datasets.filter((d) => d.status === 'ready' && (d.models?.length ?? 0) > 0)
  const labels: Record<string, string> = Object.fromEntries(datasets.map((d) => [d.id, datasetLabel(d.id)]))
  const config: ChartConfig = Object.fromEntries(
    datasets.map((d) => [d.id, { label: datasetLabel(d.id), color: SERIES_COLOR[d.id] }]),
  )
  const data = MODEL_ORDER.map((id) => {
    const row: Record<string, string | number> = { model: MODEL_LABELS[id] }
    for (const dataset of ready) {
      const model = dataset.models?.find((m) => m.id === id)
      if (model) row[dataset.id] = Number((model.accuracy * 100).toFixed(1))
    }
    return row
  })
  const wild = datasets.find((d) => d.id === 'dataset2')
  const controlled = datasets.find((d) => d.id === 'dataset1')

  return (
    <Figure label={t('report.figure', { number: 1 })} title={t('comparison.title')} takeaway={takeaway(datasets)}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
        {ready.length === 0 ? (
          <div className="flex h-72 items-center justify-center rounded-sm border border-dashed border-border text-sm text-muted-foreground">
            {t('comparison.emptyChart')}
          </div>
        ) : (
          // Plots keep their axes left to right in every language; titles, legend and tooltip are translated.
          <ChartContainer config={config} className="aspect-auto h-72 w-full" dir="ltr">
            <BarChart data={data} margin={{ top: 20, right: 8, bottom: 4, left: 8 }} barCategoryGap="28%" barGap={4} accessibilityLayer>
              <CartesianGrid vertical={false} strokeDasharray="2 3" />
              <XAxis dataKey="model" tickLine={false} axisLine={{ stroke: 'var(--border)' }} tickMargin={8} />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tickLine={false}
                axisLine={false}
                width={52}
                label={{ value: t('comparison.yAxis'), angle: -90, position: 'insideLeft', style: axisLabelStyle() }}
              />
              <ChartTooltip
                cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
                content={<ChartTooltipContent formatter={tooltipRow(labels, (v) => `${v.toFixed(1)}%`)} />}
              />
              <ChartLegend content={<ChartLegendContent />} />
              {ready.map((dataset) => (
                <Bar key={dataset.id} dataKey={dataset.id} fill={`var(--color-${dataset.id})`} radius={[2, 2, 0, 0]} maxBarSize={56}>
                  <LabelList
                    dataKey={dataset.id}
                    position="top"
                    offset={6}
                    formatter={(value: unknown) => (typeof value === 'number' ? value.toFixed(1) : '')}
                    className="fill-foreground font-mono"
                    fontSize={11}
                  />
                </Bar>
              ))}
            </BarChart>
          </ChartContainer>
        )}
        <div className="flex flex-col gap-4">
          {datasets.map((dataset) => (
            <SetSummary key={dataset.id} dataset={dataset} />
          ))}
          <p className="border-t border-border pt-3 text-sm leading-relaxed text-muted-foreground">
            {wild?.identities && controlled?.identities
              ? t('comparison.harderCounts', {
                  ...counted(wild.identities),
                  wild: wild.identities,
                  controlled: controlled.identities,
                })
              : t('comparison.harder')}
          </p>
        </div>
      </div>
    </Figure>
  )
}
