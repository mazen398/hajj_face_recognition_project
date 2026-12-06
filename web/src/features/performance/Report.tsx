// Layout primitives of the performance report: numbered sections, figures, state messages.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import CountUp from '@/components/CountUp'
import { isRtl } from '@/i18n'
import { cn } from '@/lib/utils'
import type { ErrorText } from './lib'

interface ReportSectionProps {
  number: string
  title: string
  /** One or two sentences under the title */
  lead?: ReactNode
  /** Controls on the right of the title */
  actions?: ReactNode
  children: ReactNode
  id?: string
}

export function ReportSection({ number, title, lead, actions, children, id }: ReportSectionProps) {
  const { t } = useTranslation('performance')
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className="border-t border-border pt-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="eyebrow">{t('report.section', { number })}</p>
          <h2 id={id ? `${id}-title` : undefined} className="mt-1 font-display text-xl font-medium tracking-tight">
            {title}
          </h2>
          {lead && <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted-foreground">{lead}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  )
}

interface FigureProps {
  /** e.g. "Figure 2" */
  label: string
  title: string
  /** One-line reading of the chart, computed from the data */
  takeaway: ReactNode
  children: ReactNode
  className?: string
}

/** A titled chart or table with its takeaway underneath, like a figure in a report. */
export function Figure({ label, title, takeaway, children, className }: FigureProps) {
  const { t } = useTranslation('performance')
  return (
    <figure className={cn('flex min-w-0 flex-col rounded-md border border-border bg-card', className)}>
      <div className="border-b border-border px-4 py-3">
        <p className="eyebrow">{label}</p>
        <h3 className="mt-0.5 text-sm font-medium">{title}</h3>
      </div>
      <div className="min-w-0 flex-1 px-4 py-4">{children}</div>
      <figcaption className="border-t border-border px-4 py-3 text-sm leading-relaxed text-foreground">
        <span className="eyebrow me-2 text-brass">{t('report.reading')}</span>
        {takeaway}
      </figcaption>
    </figure>
  )
}

export function StateMessage({
  tone = 'neutral',
  title,
  children,
  action,
}: {
  tone?: 'neutral' | 'error'
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex flex-wrap items-start gap-3 rounded-md border px-4 py-3.5 text-sm',
        tone === 'error' ? 'border-no-match/40 bg-no-match/5' : 'border-dashed border-border bg-card',
      )}
    >
      {tone === 'error' && <TriangleAlert className="mt-0.5 size-4 shrink-0 text-no-match" aria-hidden />}
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        {children && <p className="mt-0.5 text-muted-foreground">{children}</p>}
      </div>
      {action}
    </div>
  )
}

/**
 * The text of a request error. A message that could only be shown as the service sent it (in
 * English) is isolated, so its punctuation keeps its place inside an Arabic paragraph.
 */
export function ErrorMessage({ error, fallback }: { error: ErrorText | null; fallback?: string }) {
  if (!error) return <>{fallback}</>
  return error.fromServer ? <bdi>{error.text}</bdi> : <>{error.text}</>
}

const COUNT_SECONDS = 0.9

/**
 * A measured value that counts up once on load and always lands on the exact figure.
 * CountUp is time-based and writes the final value immediately under reduced motion. Its animation
 * needs animation frames, which a background tab does not get, so a timer writes the final figure
 * as well: a headline number is never left showing a partial count.
 */
export function Measured({ value, decimals = 1, className }: { value: number; decimals?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const timer = setTimeout(() => {
      const text = ref.current?.querySelector(':scope > span > span')
      if (text) text.textContent = value.toFixed(decimals)
    }, COUNT_SECONDS * 1000 + 300)
    return () => clearTimeout(timer)
  }, [value, decimals])
  return (
    <span ref={ref}>
      <CountUp
        to={value}
        decimals={decimals}
        duration={COUNT_SECONDS}
        easing="easeOut"
        trigger="load"
        className={cn('tabular', className)}
      />
    </span>
  )
}

/** Small face crop in a fixed 7:8 box, with a neutral fallback when the photo is missing. */
export function FaceThumb({ src, name, className }: { src?: string; name: string; className?: string }) {
  const { t } = useTranslation('performance')
  const [failed, setFailed] = useState(false)
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
  return (
    <span
      className={cn(
        'relative inline-flex aspect-[7/8] w-8 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-border bg-muted',
        className,
      )}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={t('report.photoAlt', { name })}
          loading="lazy"
          onError={() => setFailed(true)}
          className="size-full object-cover"
        />
      ) : (
        <span className="font-mono text-[0.625rem] text-muted-foreground" aria-hidden>
          {initials}
        </span>
      )}
    </span>
  )
}

/**
 * Text direction of the interface, for content inside a chart. Charts are drawn left to right in
 * every language (dir="ltr" on the chart), so their tooltips set the reading direction themselves.
 */
export const textDirection = (): 'rtl' | 'ltr' => (isRtl() ? 'rtl' : 'ltr')

/** Heading line of a chart tooltip, in the reading direction of the interface. */
export function tooltipHeading(text: string) {
  return (
    <span dir={textDirection()} className="block">
      {text}
    </span>
  )
}

/** Row used inside chart tooltips: coloured key, label, value with unit. */
export function tooltipRow(labels: Record<string, string>, format: (value: number) => string) {
  return (value: unknown, name: unknown, item: { color?: string }) => (
    <div dir={textDirection()} className="flex w-full items-center justify-between gap-4">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        <span className="size-2 rounded-[2px]" style={{ backgroundColor: item.color }} />
        {labels[String(name)] ?? String(name)}
      </span>
      <span className="font-mono font-medium tabular">{typeof value === 'number' ? format(value) : String(value)}</span>
    </div>
  )
}

/** Style of an axis title. The title is a phrase in the interface language, so it takes its direction. */
export const axisLabelStyle = () => ({
  fill: 'var(--muted-foreground)',
  fontSize: 11,
  textAnchor: 'middle' as const,
  direction: textDirection(),
})
