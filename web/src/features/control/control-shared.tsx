import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useReducedMotion } from 'motion/react'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { NumberTicker } from '@/components/ui/number-ticker'
import { isRtl, t } from '@/i18n'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { CheckpointStatus, Zone, ZoneStatus } from '@/mock/operations'

// Label maps are read at render time, so they follow the current language.
export const ZONE_STATUS_LABELS: Record<ZoneStatus, string> = {
  get normal() {
    return t('control:status.zone.normal')
  },
  get elevated() {
    return t('control:status.zone.elevated')
  },
  get critical() {
    return t('control:status.zone.critical')
  },
}

/** Zone name in the current language (the mock layer already returns it translated). */
export function zoneDisplayName(zone: Zone) {
  return zone.name
}

/** The Arabic name is shown as a secondary label only when the main label is not already Arabic. */
export const showsArabicSubtitle = () => !isRtl()

/** Holy site a zone belongs to, in the current language. */
export function zoneSiteLabel(zone: Zone) {
  return zone.siteLabel
}
export const ZONE_STATUS_TEXT: Record<ZoneStatus, string> = {
  normal: 'text-primary',
  elevated: 'text-review',
  critical: 'text-no-match',
}
export const ZONE_STATUS_BG: Record<ZoneStatus, string> = {
  normal: 'bg-primary',
  elevated: 'bg-review',
  critical: 'bg-no-match',
}
const ZONE_STATUS_BADGE: Record<ZoneStatus, string> = {
  normal: 'border-primary/30 bg-primary/10 text-primary',
  elevated: 'border-review/40 bg-review/10 text-review',
  critical: 'border-no-match/30 bg-no-match/10 text-no-match',
}

export const CHECKPOINT_STATUS_LABELS: Record<CheckpointStatus, string> = {
  get online() {
    return t('control:status.checkpoint.online')
  },
  get degraded() {
    return t('control:status.checkpoint.degraded')
  },
  get offline() {
    return t('control:status.checkpoint.offline')
  },
}
const CHECKPOINT_STATUS_BADGE: Record<CheckpointStatus, string> = {
  online: 'border-primary/30 bg-primary/10 text-primary',
  degraded: 'border-review/40 bg-review/10 text-review',
  offline: 'border-no-match/30 bg-no-match/10 text-no-match',
}

const badgeBase =
  'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium whitespace-nowrap'

export function ZoneStatusBadge({ status, className }: { status: ZoneStatus; className?: string }) {
  return (
    <span className={cn(badgeBase, ZONE_STATUS_BADGE[status], className)}>
      <span className="size-1.5 rounded-full bg-current" />
      {ZONE_STATUS_LABELS[status]}
    </span>
  )
}

export function CheckpointStatusBadge({ status }: { status: CheckpointStatus }) {
  return (
    <span className={cn(badgeBase, CHECKPOINT_STATUS_BADGE[status])}>
      <span className="size-1.5 rounded-full bg-current" />
      {CHECKPOINT_STATUS_LABELS[status]}
    </span>
  )
}

/**
 * A number that rolls to its new value on every simulation tick.
 * The first value is painted as plain text straight away, so the figure on screen is
 * never a misleading 0 while an entrance animation runs (or while the browser throttles
 * animation frames). Static when the user prefers reduced motion.
 */
export function LiveNumber({ value, className }: { value: number; className?: string }) {
  const reduceMotion = useReducedMotion()
  const [initial] = useState(value)
  const [rolling, setRolling] = useState(false)
  const holder = useRef<HTMLSpanElement>(null)

  // Switch to the ticker in the same render pass as the first change, so the old value is never repainted.
  if (!rolling && value !== initial) setRolling(true)

  // NumberTicker paints its start value without thousands separators until its first
  // animation frame; format it before the browser paints.
  useLayoutEffect(() => {
    const ticker = rolling ? holder.current?.firstElementChild : null
    if (ticker) ticker.textContent = formatNumber(initial)
  }, [rolling, initial])

  if (reduceMotion || !rolling) return <span className={cn('tabular', className)}>{formatNumber(value)}</span>
  return (
    <span ref={holder}>
      <NumberTicker value={value} startValue={initial} className={cn('tracking-normal text-inherit', className)} />
    </span>
  )
}

/** Signed whole number with a real minus sign, e.g. "+1,240" or "−310". */
export function formatSigned(value: number) {
  if (value === 0) return '0'
  const signed = `${value > 0 ? '+' : '−'}${formatNumber(Math.abs(value))}`
  // In right-to-left text a leading sign would jump to the far side of the number:
  // isolate the figure as left-to-right (U+2066 ... U+2069) so the sign stays in front.
  return isRtl() ? `\u2066${signed}\u2069` : signed
}

interface PanelProps {
  eyebrow?: string
  title: string
  description?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  contentClassName?: string
}

/** Flat, hairline-bordered section used by every region of the control center. */
export function Panel({ eyebrow, title, description, action, children, className, contentClassName }: PanelProps) {
  return (
    <Card className={cn('gap-0 rounded-md py-0 shadow-none', className)}>
      <CardHeader className="gap-1 border-b border-border px-4 py-3 [.border-b]:pb-3">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <CardTitle className="font-display text-lg leading-snug font-medium">
          <h2>{title}</h2>
        </CardTitle>
        {description && <CardDescription className="text-[0.8125rem]">{description}</CardDescription>}
        {action && <CardAction className="flex flex-wrap items-center justify-end gap-2">{action}</CardAction>}
      </CardHeader>
      <CardContent className={cn('px-4 py-4', contentClassName)}>{children}</CardContent>
    </Card>
  )
}
