import type { ComponentProps, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { isRtl } from '@/i18n'
import { VERDICT_LABELS, VERDICT_VAR, formatNumber } from '@/lib/format'
import type { HourlyFlow } from '@/mock/operations'

/** Legend order for the verdict chart, matching the stack from the bottom up. */
const VERDICT_ORDER = ['matched', 'review', 'noMatch']

// The plots stay left-to-right in every language (time runs left to right), but the
// text inside the tooltip and legend follows the reading direction.
const textDirection = () => (isRtl() ? 'rtl' : undefined)

function LocalisedTooltipContent(props: ComponentProps<typeof ChartTooltipContent>) {
  return (
    <div dir={textDirection()}>
      <ChartTooltipContent {...props} />
    </div>
  )
}

function LocalisedLegendContent(props: ComponentProps<typeof ChartLegendContent>) {
  return (
    <div dir={textDirection()}>
      <ChartLegendContent {...props} />
    </div>
  )
}

function ChartBlock({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <h3 className="text-sm font-medium">{title}</h3>
      <p className="mt-0.5 mb-3 text-xs text-muted-foreground">{note}</p>
      <div dir="ltr">{children}</div>
    </div>
  )
}

export function FlowCharts({ flow }: { flow: HourlyFlow[] }) {
  const { t } = useTranslation('control')
  if (flow.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">{t('flow.empty')}</p>
  }
  const peak = flow.reduce((best, row) => (row.entries > best.entries ? row : best), flow[0])
  const screened = flow.reduce((total, row) => total + row.screened, 0)

  const flowConfig = {
    entries: { label: t('flow.entries'), color: 'var(--chart-1)' },
    exits: { label: t('flow.exits'), color: 'var(--chart-2)' },
  } satisfies ChartConfig

  const screeningConfig = {
    matched: { label: VERDICT_LABELS.match, color: VERDICT_VAR.match },
    review: { label: VERDICT_LABELS.review, color: VERDICT_VAR.review },
    noMatch: { label: VERDICT_LABELS.no_match, color: VERDICT_VAR.no_match },
  } satisfies ChartConfig

  // The plot is left-to-right, so an Arabic tick such as "25 ألف" is isolated as
  // right-to-left text (U+2067 ... U+2069); otherwise it would read "ألف 25".
  const compact = (value: number) => {
    if (value < 1000) return String(value)
    const label = t('flow.thousands', { count: Math.round(value / 1000) })
    return isRtl() ? `⁧${label}⁩` : label
  }
  // The Arabic thousands suffix is a word, so the value axis needs more room.
  const valueAxisWidth = isRtl() ? 60 : 36

  return (
    <div className="grid gap-x-8 gap-y-6 xl:grid-cols-2">
      <ChartBlock
        title={t('flow.movement.title')}
        note={t('flow.movement.note', { hour: peak.hour, entries: formatNumber(peak.entries) })}
      >
        <ChartContainer config={flowConfig} className="aspect-auto h-60 w-full">
          <AreaChart data={flow} margin={{ left: 0, right: 8, top: 4 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="hour" tickLine={false} axisLine={false} interval={2} tickMargin={6} />
            <YAxis tickLine={false} axisLine={false} width={valueAxisWidth} tickFormatter={compact} />
            <ChartTooltip content={<LocalisedTooltipContent indicator="line" />} />
            <ChartLegend content={<LocalisedLegendContent />} />
            <Area dataKey="entries" type="monotone" stroke="var(--color-entries)" fill="var(--color-entries)" fillOpacity={0.12} strokeWidth={1.75} />
            <Area dataKey="exits" type="monotone" stroke="var(--color-exits)" fill="var(--color-exits)" fillOpacity={0.08} strokeWidth={1.75} />
          </AreaChart>
        </ChartContainer>
      </ChartBlock>

      <ChartBlock
        title={t('flow.screening.title')}
        note={t('flow.screening.note', { screened: formatNumber(screened) })}
      >
        <ChartContainer config={screeningConfig} className="aspect-auto h-60 w-full">
          <BarChart data={flow} margin={{ left: 0, right: 8, top: 4 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="hour" tickLine={false} axisLine={false} interval={2} tickMargin={6} />
            <YAxis tickLine={false} axisLine={false} width={valueAxisWidth} tickFormatter={compact} />
            <ChartTooltip content={<LocalisedTooltipContent />} />
            <ChartLegend
              content={<LocalisedLegendContent />}
              itemSorter={(item) => VERDICT_ORDER.indexOf(String(item.dataKey))}
            />
            <Bar dataKey="matched" stackId="verdict" fill="var(--color-matched)" />
            <Bar dataKey="review" stackId="verdict" fill="var(--color-review)" />
            <Bar dataKey="noMatch" stackId="verdict" fill="var(--color-noMatch)" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ChartContainer>
      </ChartBlock>
    </div>
  )
}
