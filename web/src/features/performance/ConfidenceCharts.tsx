// Section 3, charts: reliability of the calibrated confidence, and where the wrong answers sit.
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { RAW_METRIC_LABELS, formatNumber } from '@/lib/format'
import type { ModelEvaluation } from '@/lib/types'
import { Figure, axisLabelStyle, tooltipHeading, tooltipRow } from './Report'
import { counted, formatRawBin, formatRawRange, formatRawTick, metricInline, rawAxisLabel, tp } from './lib'

function reliabilityTakeaway(model: ModelEvaluation) {
  const bins = model.calibration.filter((bin) => bin.count > 0)
  const total = bins.reduce((sum, bin) => sum + bin.count, 0)
  if (total === 0) return tp('charts.empty')
  const meanGap = bins.reduce((sum, bin) => sum + bin.count * Math.abs(bin.accuracy - bin.mean_confidence), 0) / total
  const worst = bins.reduce((a, b) => (Math.abs(b.accuracy - b.mean_confidence) > Math.abs(a.accuracy - a.mean_confidence) ? b : a))
  const worstGap = Math.abs(worst.accuracy - worst.mean_confidence) * 100
  return tp('charts.reliability.takeaway', {
    ...counted(bins.length),
    mean: (meanGap * 100).toFixed(1),
    worst: worstGap.toFixed(1),
    metric: metricInline(model.raw_metric),
    range: formatRawRange(model.raw_metric, worst.raw_min, worst.raw_max, true),
  })
}

/** Tooltip heading of a raw-score bin: metric, range and number of photos in the bin. */
function binHeading(model: ModelEvaluation, range: string, count: number) {
  return tooltipHeading(
    tp('charts.tooltip', { metric: RAW_METRIC_LABELS[model.raw_metric], range, count, n: formatNumber(count) }),
  )
}

export function ReliabilityChart({ model, label }: { model: ModelEvaluation; label: string }) {
  const { t } = useTranslation('performance')
  const config: ChartConfig = {
    accuracy: { label: t('charts.series.observed'), color: 'var(--chart-1)' },
    confidence: { label: t('charts.series.meanCalibrated'), color: 'var(--chart-2)' },
  }
  const data = model.calibration.map((bin) => ({
    bin: formatRawBin(model.raw_metric, bin.raw_min, bin.raw_max),
    accuracy: Number((bin.accuracy * 100).toFixed(1)),
    confidence: Number((bin.mean_confidence * 100).toFixed(1)),
    count: bin.count,
  }))
  const labels = { accuracy: t('charts.series.observed'), confidence: t('charts.series.meanConfidence') }

  return (
    <Figure label={label} title={t('charts.reliability.title')} takeaway={reliabilityTakeaway(model)}>
      {data.length === 0 ? (
        <p className="flex h-72 items-center justify-center text-sm text-muted-foreground">{t('charts.empty')}</p>
      ) : (
        // Plots keep their axes left to right in every language; titles, legend and tooltip are translated.
        <ChartContainer config={config} className="aspect-auto h-80 w-full" dir="ltr">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 22, left: 8 }} accessibilityLayer>
            <CartesianGrid vertical={false} strokeDasharray="2 3" />
            <XAxis
              dataKey="bin"
              tickLine={false}
              axisLine={{ stroke: 'var(--border)' }}
              tickMargin={6}
              interval="preserveStartEnd"
              fontSize={10}
              label={{ value: rawAxisLabel('reliability', model), position: 'insideBottom', offset: -14, style: axisLabelStyle() }}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickLine={false}
              axisLine={false}
              width={52}
              label={{ value: t('charts.reliability.yAxis'), angle: -90, position: 'insideLeft', style: axisLabelStyle() }}
            />
            <ChartTooltip
              cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
              content={
                <ChartTooltipContent
                  labelFormatter={(_, payload) => {
                    const row = payload?.[0]?.payload
                    return binHeading(model, String(row?.bin ?? ''), Number(row?.count ?? 0))
                  }}
                  formatter={tooltipRow(labels, (v) => `${v.toFixed(1)}%`)}
                />
              }
            />
            <ChartLegend verticalAlign="top" content={<ChartLegendContent />} />
            <Bar dataKey="accuracy" fill="var(--color-accuracy)" fillOpacity={0.85} radius={[2, 2, 0, 0]} maxBarSize={44} />
            <Line
              dataKey="confidence"
              type="linear"
              stroke="var(--color-confidence)"
              strokeWidth={2}
              dot={{ r: 3, fill: 'var(--card)', stroke: 'var(--color-confidence)', strokeWidth: 2 }}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ChartContainer>
      )}
    </Figure>
  )
}

function histogramTakeaway(model: ModelEvaluation) {
  const bins = model.score_histogram
  const total = bins.reduce((sum, bin) => sum + bin.count, 0)
  if (bins.length === 0 || total === 0) return tp('charts.empty')
  const wrong = bins.reduce((sum, bin) => sum + (bin.count - bin.correct), 0)
  if (wrong === 0) return tp('charts.histogram.takeaway.allCorrect', counted(total))
  const low = bins[0].raw_min
  const high = bins[bins.length - 1].raw_max
  const middle = (low + high) / 2
  const weak = bins.filter((bin) => {
    const centre = (bin.raw_min + bin.raw_max) / 2
    return model.higher_is_better ? centre < middle : centre > middle
  })
  const weakCount = weak.reduce((sum, bin) => sum + bin.count, 0)
  const weakWrong = weak.reduce((sum, bin) => sum + (bin.count - bin.correct), 0)
  const cut = `${formatRawTick(model.raw_metric, middle, high - low)}${model.raw_metric === 'vote_share' ? '%' : ''}`
  const side = model.higher_is_better ? 'below' : 'above'
  return tp(`charts.histogram.takeaway.${side}${weakCount > 0 ? 'WithRate' : ''}`, {
    ...counted(total),
    wrong: formatNumber(wrong),
    share: ((weakWrong / wrong) * 100).toFixed(0),
    metric: metricInline(model.raw_metric),
    cut,
    rate: weakCount > 0 ? ((weakWrong / weakCount) * 100).toFixed(0) : '',
  })
}

export function ScoreHistogram({ model, label }: { model: ModelEvaluation; label: string }) {
  const { t } = useTranslation('performance')
  const config: ChartConfig = {
    correct: { label: t('charts.series.correctIdentity'), color: 'var(--verdict-match)' },
    wrong: { label: t('charts.series.wrongIdentity'), color: 'var(--verdict-no-match)' },
  }
  const data = model.score_histogram.map((bin) => ({
    bin: formatRawTick(model.raw_metric, bin.raw_min, bin.raw_max - bin.raw_min),
    range: formatRawRange(model.raw_metric, bin.raw_min, bin.raw_max),
    correct: bin.correct,
    wrong: bin.count - bin.correct,
    count: bin.count,
  }))
  const labels = { correct: t('charts.series.correct'), wrong: t('charts.series.wrong') }

  return (
    <Figure label={label} title={t('charts.histogram.title')} takeaway={histogramTakeaway(model)}>
      {data.length === 0 ? (
        <p className="flex h-72 items-center justify-center text-sm text-muted-foreground">{t('charts.empty')}</p>
      ) : (
        // Plots keep their axes left to right in every language; titles, legend and tooltip are translated.
        <ChartContainer config={config} className="aspect-auto h-80 w-full" dir="ltr">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 22, left: 8 }} barCategoryGap={2} accessibilityLayer>
            <CartesianGrid vertical={false} strokeDasharray="2 3" />
            <XAxis
              dataKey="bin"
              tickLine={false}
              axisLine={{ stroke: 'var(--border)' }}
              tickMargin={6}
              interval="preserveStartEnd"
              minTickGap={14}
              fontSize={10}
              label={{ value: rawAxisLabel('histogram', model), position: 'insideBottom', offset: -14, style: axisLabelStyle() }}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={52}
              label={{ value: t('charts.histogram.yAxis'), angle: -90, position: 'insideLeft', style: axisLabelStyle() }}
            />
            <ChartTooltip
              cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
              content={
                <ChartTooltipContent
                  labelFormatter={(_, payload) => {
                    const row = payload?.[0]?.payload
                    return binHeading(model, String(row?.range ?? ''), Number(row?.count ?? 0))
                  }}
                  formatter={tooltipRow(labels, (v) => formatNumber(v))}
                />
              }
            />
            <ChartLegend verticalAlign="top" content={<ChartLegendContent />} />
            <Bar dataKey="correct" stackId="score" fill="var(--color-correct)" />
            <Bar dataKey="wrong" stackId="score" fill="var(--color-wrong)" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ChartContainer>
      )}
    </Figure>
  )
}
