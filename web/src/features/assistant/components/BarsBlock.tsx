import { Bar, BarChart, CartesianGrid, Cell, LabelList, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { isRtl, numberLocale, t } from '@/i18n'
import type { Block } from '../types'
import { TONE_VAR, formatValue } from './format-value'

type Bars = Extract<Block, { kind: 'bars' }>

/** Charts keep their LTR geometry in Arabic; CSS direction (not dir="ltr") keeps the Arabic font for labels */
const LTR = { direction: 'ltr' } as const

/** Axis ticks: "25k" in English, the locale's short form ("25 ألف") in Arabic */
const compact = (value: number) => {
  if (!isRtl()) return value >= 1000 ? `${Math.round(value / 1000)}k` : String(value)
  return new Intl.NumberFormat(numberLocale(), { notation: 'compact', maximumFractionDigits: 0 }).format(value)
}

/** A small bar chart. Few items: horizontal bars with direct labels. Many items: columns. */
export function BarsBlock({ block, animate }: { block: Bars; animate: boolean }) {
  const config = { value: { label: block.caption ?? t('assistant:blocks.value'), color: 'var(--chart-1)' } } satisfies ChartConfig
  const data = block.items.map((item) => ({ ...item, fill: TONE_VAR[item.tone ?? 'primary'] }))
  const summary = block.items.map((item) => `${item.label}: ${formatValue(item.value, block.format)}`).join(t('assistant:list.separator'))

  if (data.length > 8) {
    return (
      <ChartContainer config={config} className="aspect-auto h-44 w-full" style={LTR} role="img" aria-label={summary}>
        <BarChart data={data} margin={{ left: 0, right: 4, top: 4 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval={2} tickMargin={6} />
          <YAxis tickLine={false} axisLine={false} width={isRtl() ? 52 : 36} tickFormatter={compact} />
          <ChartTooltip
            cursor={false}
            content={<ChartTooltipContent hideIndicator formatter={(value) => formatValue(Number(value), block.format)} />}
          />
          <Bar dataKey="value" radius={1} isAnimationActive={animate}>
            {data.map((item) => (
              <Cell key={item.label} fill={item.fill} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
    )
  }

  const labelWidth = Math.min(170, Math.max(...data.map((item) => item.label.length)) * 7.5 + 18)
  const max = Math.max(...data.map((item) => item.value), 0)
  return (
    <ChartContainer
      config={config}
      className="aspect-auto w-full max-w-xl"
      style={{ ...LTR, height: data.length * 30 + 8 }}
      role="img"
      aria-label={summary}
    >
      <BarChart data={data} layout="vertical" margin={{ left: 0, right: 64, top: 0, bottom: 0 }} barCategoryGap={7}>
        <XAxis type="number" hide domain={[0, block.format === 'percent' ? 1 : max || 1]} />
        <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={labelWidth} />
        <Bar dataKey="value" radius={1} minPointSize={2} isAnimationActive={animate}>
          {data.map((item) => (
            <Cell key={item.label} fill={item.fill} />
          ))}
          <LabelList
            dataKey="value"
            position="right"
            offset={8}
            className="fill-foreground font-mono text-[0.6875rem]"
            formatter={(value) => formatValue(Number(value), block.format)}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}
