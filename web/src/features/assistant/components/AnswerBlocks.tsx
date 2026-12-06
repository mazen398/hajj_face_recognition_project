import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ImageOff } from 'lucide-react'
import { t as translate } from '@/i18n'
import { NumberTicker } from '@/components/ui/number-ticker'
import { Progress } from '@/components/ui/progress'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DemoDataNote } from '@/components/shared/PageHeader'
import { cn } from '@/lib/utils'
import type { Block, Cell, Figure, Tone } from '../types'
import { BarsBlock } from './BarsBlock'
import { formatValue } from './format-value'

const TONE_TEXT: Record<Tone, string> = {
  primary: 'text-primary',
  brass: 'text-brass',
  match: 'text-match',
  review: 'text-review',
  no_match: 'text-no-match',
  muted: 'text-muted-foreground',
}

function FigureValue({ figure, animate }: { figure: Figure; animate: boolean }) {
  const msUnit = translate('common:units.msShort')
  // A percentage stays "97.1%" in Arabic too
  const dir = figure.format === 'percent' ? 'ltr' : undefined
  const suffix = figure.format === 'percent' ? '%' : figure.format === 'ms' ? ` ${msUnit}` : figure.unit ? ` ${figure.unit}` : ''
  if (!animate) {
    const text = figure.format === 'number' && figure.unit ? `${formatValue(figure.value, 'number')} ${figure.unit}` : formatValue(figure.value, figure.format)
    return <span dir={dir}>{text}</span>
  }
  const decimals = figure.format === 'number' ? 0 : figure.format === 'decimal' ? 2 : 1
  return (
    <span dir={dir}>
      {/* Counts up to the measured value */}
      <NumberTicker
        value={figure.format === 'percent' ? figure.value * 100 : figure.value}
        decimalPlaces={decimals}
        className="tracking-normal text-foreground"
      />
      <span className={cn(suffix.trim().length > 2 && 'font-sans text-xs text-muted-foreground')}>{suffix}</span>
    </span>
  )
}

function FiguresBlock({ items, animate }: { items: Figure[]; animate: boolean }) {
  return (
    // Cell borders overlap the frame by 1px, so an incomplete last row stays plain card instead of a grey filler
    <dl className="grid grid-cols-2 overflow-hidden rounded-md border border-border bg-card sm:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))]">
      {items.map((figure) => (
        <div key={figure.label} className="-me-px -mb-px border-e border-b border-border px-3.5 py-3">
          <dt className="eyebrow">{figure.label}</dt>
          <dd className="mt-1 font-display text-2xl leading-none tabular">
            <FigureValue figure={figure} animate={animate} />
          </dd>
          {figure.note && <p className="mt-1.5 text-xs text-muted-foreground">{figure.note}</p>}
        </div>
      ))}
    </dl>
  )
}

function CellContent({ cell }: { cell: Cell }) {
  if (typeof cell === 'string') return <>{cell}</>
  const dot = cell.tone && cell.tone !== 'muted' && !cell.mono
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap', cell.mono && 'font-mono text-xs tabular', cell.tone && TONE_TEXT[cell.tone], dot && 'font-medium')}>
      {dot && <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden />}
      {cell.text}
    </span>
  )
}

function TableBlock({ block }: { block: Extract<Block, { kind: 'table' }> }) {
  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {block.columns.map((column) => (
              <TableHead key={column.label} className={cn('eyebrow h-8 px-3', column.align === 'right' && 'text-end')}>
                {column.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {block.rows.map((row, rowIndex) => (
            <TableRow key={rowIndex}>
              {row.map((cell, index) => (
                <TableCell
                  key={index}
                  className={cn('px-3 py-1.5 text-[0.8125rem] whitespace-normal', block.columns[index]?.align === 'right' && 'text-end whitespace-nowrap')}
                >
                  <CellContent cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function IdentityPhoto({ url, name }: { url: string | null; name: string }) {
  const { t } = useTranslation('assistant')
  const [failed, setFailed] = useState(false)
  if (!url || failed) {
    return (
      <div className="flex aspect-[7/8] w-full items-center justify-center rounded-sm border border-border bg-muted text-muted-foreground">
        <ImageOff className="size-4" aria-hidden />
        <span className="sr-only">{t('blocks.noPhoto', { name })}</span>
      </div>
    )
  }
  return (
    <img
      src={url}
      alt={t('blocks.photoAlt', { name })}
      loading="lazy"
      onError={() => setFailed(true)}
      className="aspect-[7/8] w-full rounded-sm border border-border bg-muted object-cover"
    />
  )
}

function IdentitiesBlock({ block }: { block: Extract<Block, { kind: 'identities' }> }) {
  return (
    <ol className="grid grid-cols-3 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(6.5rem,7.5rem))]">
      {block.items.map((item, index) => (
        <li key={`${item.name}-${index}`} className="min-w-0">
          <IdentityPhoto url={item.url} name={item.name} />
          <p className="mt-1.5 truncate text-[0.8125rem] font-medium" title={item.name}>
            <span className="me-1 font-mono text-[0.6875rem] text-muted-foreground">{index + 1}</span>
            {item.name}
          </p>
          <p className="font-mono text-[0.6875rem] leading-snug text-muted-foreground">{item.detail}</p>
        </li>
      ))}
    </ol>
  )
}

function BuildBlock({ block }: { block: Extract<Block, { kind: 'build' }> }) {
  const { t } = useTranslation('assistant')
  return (
    <ul className="divide-y divide-border rounded-md border border-border bg-card">
      {block.items.map((item) => (
        <li key={item.label} className="px-3.5 py-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[0.8125rem] font-medium">{item.label}</span>
            <span className={cn('font-mono text-[0.6875rem] tabular', item.status === 'error' ? 'text-destructive' : 'text-muted-foreground')}>
              {item.status === 'error' ? (
                t('blocks.failed')
              ) : (
                <>
                  {item.stage || t(`status.dataset.${item.status}`, { defaultValue: item.status })} ·{' '}
                  <bdi dir="ltr">{Math.round(item.progress * 100)}%</bdi>
                </>
              )}
            </span>
          </div>
          {item.status === 'error' ? (
            <p className="mt-1 text-xs text-destructive">{item.error ?? t('blocks.buildFailed')}</p>
          ) : (
            <Progress value={item.progress * 100} className="mt-2 h-1 rounded-sm" aria-label={t('blocks.buildProgress', { label: item.label })} />
          )}
        </li>
      ))}
    </ul>
  )
}

function TopicsBlock({ block, onAsk, disabled }: { block: Extract<Block, { kind: 'topics' }>; onAsk: (question: string) => void; disabled: boolean }) {
  return (
    <div className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
      {block.groups.map((group) => (
        <div key={group.title} className="min-w-0">
          <p className="eyebrow border-b border-border pb-1.5">{group.title}</p>
          <ul className="mt-1.5 space-y-0.5">
            {group.questions.map((question) => (
              <li key={question}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onAsk(question)}
                  className="w-full rounded-sm py-1 text-start text-[0.8125rem] leading-snug text-foreground/85 underline-offset-4 outline-none hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
                >
                  {question}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

interface AnswerBlocksProps {
  blocks: Block[]
  /** Count numbers up and animate bars (fresh answers only, never under reduced motion) */
  animate: boolean
  disabled: boolean
  onAsk: (question: string) => void
}

export function AnswerBlocks({ blocks, animate, disabled, onAsk }: AnswerBlocksProps) {
  return (
    <div className="space-y-5">
      {blocks.map((block, index) => (
        <figure key={index} className="min-w-0">
          {(block.caption || block.simulated) && (
            <figcaption className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              {block.caption && <span className="text-[0.8125rem] font-medium">{block.caption}</span>}
              {block.simulated && <DemoDataNote />}
            </figcaption>
          )}
          {block.kind === 'figures' && <FiguresBlock items={block.items} animate={animate} />}
          {block.kind === 'table' && <TableBlock block={block} />}
          {block.kind === 'bars' && <BarsBlock block={block} animate={animate} />}
          {block.kind === 'identities' && <IdentitiesBlock block={block} />}
          {block.kind === 'build' && <BuildBlock block={block} />}
          {block.kind === 'topics' && <TopicsBlock block={block} onAsk={onAsk} disabled={disabled} />}
        </figure>
      ))}
    </div>
  )
}
