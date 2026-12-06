// On-page renderers for the report blocks. They print the same strings the PDF prints.
import { animate, useReducedMotion } from 'motion/react'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, Cell as BarCell, LabelList, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { isRtl, numberLocale } from '@/i18n'
import { cn } from '@/lib/utils'
import { cellText, cellTone, type BarItem, type Block, type Figure, type Tone } from '../model'

const ARABIC = /[؀-ۿ]/

/**
 * Isolates a printed value from the surrounding direction. Text without Arabic letters (ids,
 * "PCA + KNN", "+12", "64 x 64") is a Latin island; Arabic text follows the sheet.
 */
function Isolated({ text }: { text: string }) {
  return <bdi dir={ARABIC.test(text) ? undefined : 'ltr'}>{text}</bdi>
}

const TONE_CLASS: Record<Tone, string> = {
  match: 'text-match',
  review: 'text-review',
  no_match: 'text-no-match',
  muted: 'text-muted-foreground',
  brass: 'text-brass',
}

const TONE_FILL: Record<Tone, string> = {
  match: 'var(--verdict-match)',
  review: 'var(--verdict-review)',
  no_match: 'var(--verdict-no-match)',
  muted: 'var(--muted-foreground)',
  brass: 'var(--brass)',
}

const fill = (item: BarItem) => (item.tone ? TONE_FILL[item.tone] : 'var(--chart-1)')

/**
 * Counts up to the measured value in a fixed 0.7 s and always ends on the exact printed string,
 * so the sheet never rests on a number that differs from the PDF. A spring ticker was tried here
 * and kept showing a slightly low figure for several seconds, which is wrong for a report.
 */
function FigureValue({ figure }: { figure: Figure }) {
  const reduced = useReducedMotion()
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef(0)
  const { value } = figure
  const target = figure.numeric?.value
  const decimals = figure.numeric?.decimals ?? 0
  const suffix = figure.numeric?.suffix ?? ''

  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const finish = () => {
      node.textContent = value
      if (target !== undefined) shown.current = target
    }
    if (target === undefined || reduced || document.visibilityState !== 'visible' || shown.current === target) {
      finish()
      return
    }
    const paint = (latest: number) => {
      shown.current = latest
      node.textContent =
        latest.toLocaleString(numberLocale(), { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix
    }
    paint(shown.current)
    const controls = animate(shown.current, target, { duration: 0.7, ease: 'easeOut', onUpdate: paint, onComplete: finish })
    // Animation frames can stall (background tab, embedded pane); a timer still lands on the exact figure
    const guard = window.setTimeout(() => {
      controls.stop()
      finish()
    }, 900)
    return () => {
      window.clearTimeout(guard)
      controls.stop()
    }
  }, [value, target, decimals, suffix, reduced])

  return (
    <>
      <span className="sr-only">{value}</span>
      <span ref={ref} aria-hidden />
    </>
  )
}

function FiguresBlock({ items }: { items: Figure[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-border bg-border md:grid-cols-4">
      {items.map((figure) => (
        <div key={figure.label} className="bg-card px-3.5 py-3">
          <dt className="eyebrow">{figure.label}</dt>
          <dd className="tabular mt-1 font-display text-[1.6rem] leading-tight text-foreground">
            <FigureValue figure={figure} />
          </dd>
          {figure.note && <dd className="mt-1 text-xs leading-snug text-muted-foreground">{figure.note}</dd>}
        </div>
      ))}
    </dl>
  )
}

function BarTooltip({ active, payload }: { active?: boolean; payload?: { payload: BarItem }[] }) {
  const item = payload?.[0]?.payload
  if (!active || !item) return null
  return (
    <div className="rounded-sm border border-border bg-popover px-2.5 py-1.5 text-xs shadow-md">
      <span className="font-mono text-muted-foreground">{item.label}</span>
      <span className="tabular ms-2 font-medium text-foreground">{item.display}</span>
    </div>
  )
}

function BarsBlock({ block }: { block: Extract<Block, { kind: 'bars' }> }) {
  const { t } = useTranslation('reports')
  const reduced = useReducedMotion()
  const rows = block.layout === 'rows'
  const rtl = isRtl()
  const chartConfig = useMemo(
    () => ({ value: { label: t('sheet.value'), color: 'var(--chart-1)' } }) satisfies ChartConfig,
    [t],
  )
  const description = block.items
    .map((item) => t('sheet.barItem', { label: item.label, display: item.display }))
    .join(t('sheet.listSeparator'))
  return (
    <figure>
      {block.title && <figcaption className="eyebrow mb-2">{block.title}</figcaption>}
      {/* The SVG is laid out left to right; the bar rows are mirrored explicitly in Arabic, the hourly columns are not */}
      <ChartContainer
        config={chartConfig}
        className="aspect-auto w-full [direction:ltr] [&_.recharts-yAxis_.recharts-cartesian-axis-tick_text]:fill-foreground"
        style={{ height: rows ? block.items.length * 34 + 8 : 170 }}
        role="img"
        aria-label={description}
      >
        {rows ? (
          // Horizontal bars are a measurement filled from the start side: mirrored in Arabic
          <BarChart
            data={block.items}
            layout="vertical"
            margin={rtl ? { top: 0, right: 0, bottom: 0, left: 150 } : { top: 0, right: 150, bottom: 0, left: 0 }}
            barCategoryGap={8}
          >
            <XAxis type="number" domain={[0, block.max]} hide reversed={rtl} />
            <YAxis
              type="category"
              dataKey="label"
              width={128}
              orientation={rtl ? 'right' : 'left'}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--foreground)', fontSize: 12.5 }}
            />
            <Bar dataKey="value" radius={1} minPointSize={2} isAnimationActive={!reduced}>
              {block.items.map((item) => (
                <BarCell key={item.label} fill={fill(item)} />
              ))}
              {/* "right" is the bar's far end: on the reversed axis recharts draws bars with a
                  negative width and mirrors the label position itself */}
              <LabelList
                dataKey="display"
                position="right"
                offset={10}
                className="tabular fill-foreground font-mono"
                fontSize={12}
              />
            </Bar>
          </BarChart>
        ) : (
          <BarChart data={block.items} margin={{ top: 6, right: 0, bottom: 0, left: 0 }} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: 'var(--border)' }}
              interval={0}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 10, fontFamily: 'var(--font-mono)' }}
            />
            <YAxis hide domain={[0, block.max]} />
            <ChartTooltip cursor={{ fill: 'var(--muted)' }} content={<BarTooltip />} />
            <Bar dataKey="value" radius={1} isAnimationActive={!reduced}>
              {block.items.map((item) => (
                <BarCell key={item.label} fill={fill(item)} />
              ))}
            </Bar>
          </BarChart>
        )}
      </ChartContainer>
      <p className="mt-1.5 text-xs text-muted-foreground">
        {t(rows ? 'sheet.barLength' : 'sheet.barHeight', { unit: block.unit })}
      </p>
    </figure>
  )
}

function TableBlock({ block }: { block: Extract<Block, { kind: 'table' }> }) {
  // Wide tables get tighter cells so they fit the sheet; anything still wider scrolls sideways
  const wide = block.columns.length >= 8
  const pad = wide ? 'px-1.5' : 'px-2.5'
  const rtl = isRtl()
  return (
    <div>
      {block.title && <p className="eyebrow mb-2">{block.title}</p>}
      {block.rows.length === 0 ? (
        <p className="rounded-sm border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
          {block.emptyText}
        </p>
      ) : (
        <div className="rounded-sm border border-border">
          <Table className={wide ? 'text-[0.6875rem]' : 'text-xs'}>
            <TableHeader>
              <TableRow className="bg-primary hover:bg-primary">
                {block.columns.map((column) => (
                  <TableHead
                    key={column.header}
                    scope="col"
                    className={cn(
                      'h-auto py-1.5 align-bottom text-[0.6875rem] leading-tight font-semibold whitespace-normal text-primary-foreground',
                      pad,
                      column.align === 'right' && 'text-end',
                    )}
                  >
                    {column.header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {block.rows.map((row, rowIndex) => (
                <TableRow key={rowIndex}>
                  {row.map((cell, index) => {
                    const column = block.columns[index]
                    const tone = cellTone(cell)
                    const text = cellText(cell)
                    // Arabic headers widen the columns: keep Latin ids such as "CP-01" on one line
                    const latinId = rtl && column?.mono && !ARABIC.test(text)
                    return (
                      <TableCell
                        key={index}
                        className={cn(
                          'py-1.5 whitespace-normal',
                          pad,
                          column?.align === 'right' && 'tabular text-end whitespace-nowrap',
                          column?.mono && cn('font-mono', !wide && 'whitespace-nowrap'),
                          ((index === 0 && !wide) || tone) && 'whitespace-nowrap',
                          tone && cn(TONE_CLASS[tone], tone !== 'muted' && 'font-medium'),
                          latinId && 'whitespace-nowrap',
                        )}
                      >
                        <Isolated text={text} />
                      </TableCell>
                    )
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

export function BlockView({ block }: { block: Block }) {
  if (block.kind === 'figures') return <FiguresBlock items={block.items} />
  if (block.kind === 'table') return <TableBlock block={block} />
  if (block.kind === 'bars') return <BarsBlock block={block} />
  return (
    <p className={cn('max-w-[68ch] text-sm leading-relaxed', block.tone === 'muted' && 'text-xs text-muted-foreground')}>
      {block.text}
    </p>
  )
}
