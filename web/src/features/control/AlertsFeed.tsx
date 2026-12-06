import { useTranslation } from 'react-i18next'
import { Activity, HeartPulse, ScanFace, Users, type LucideIcon } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { AnimatedList } from '@/components/ui/animated-list'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import type { AlertKind, AlertSeverity, OperationsAlert, Zone } from '@/mock/operations'
import { zoneDisplayName } from './control-shared'

export type AlertFilter = 'open' | 'all'

const KIND_ICONS: Record<AlertKind, LucideIcon> = {
  density: Users,
  recognition: ScanFace,
  equipment: Activity,
  welfare: HeartPulse,
}
const SEVERITY_RULE: Record<AlertSeverity, string> = {
  info: 'border-s-input',
  warning: 'border-s-review',
  critical: 'border-s-no-match',
}
const SEVERITY_TEXT: Record<AlertSeverity, string> = {
  info: 'text-muted-foreground',
  warning: 'text-review',
  critical: 'text-no-match',
}

function AlertRow({ alert, zoneName }: { alert: OperationsAlert; zoneName: string }) {
  const { t } = useTranslation('control')
  const Icon = KIND_ICONS[alert.kind]
  return (
    <article
      className={cn(
        'w-full rounded-sm border border-s-[3px] border-border bg-card px-3 py-2.5',
        SEVERITY_RULE[alert.severity],
        alert.status === 'resolved' && 'bg-transparent',
      )}
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[0.6875rem] tracking-wider uppercase">
        <span className={cn('font-medium', SEVERITY_TEXT[alert.severity])}>{t(`alerts.severity.${alert.severity}`)}</span>
        <span className="flex items-center gap-1 text-muted-foreground">
          <Icon className="size-3" aria-hidden />
          {t(`alerts.kind.${alert.kind}`)}
        </span>
        <span className="text-muted-foreground">{zoneName}</span>
        <span className="ms-auto text-muted-foreground normal-case tabular">
          {t('alerts.minutesAgo', { count: alert.minutesAgo })}
        </span>
      </div>
      <h3 className="mt-1.5 text-sm leading-snug font-medium">{alert.title}</h3>
      <p className="mt-0.5 text-[0.8125rem] leading-snug text-muted-foreground">{alert.detail}</p>
      <p className="mt-1.5 flex items-center gap-2 font-mono text-[0.6875rem] text-muted-foreground">
        <span dir="ltr">{alert.id}</span>
        <span aria-hidden>·</span>
        <span className={cn(alert.status === 'open' && 'font-medium text-foreground')}>{t(`alerts.state.${alert.status}`)}</span>
      </p>
    </article>
  )
}

interface AlertsFeedProps {
  alerts: OperationsAlert[]
  zones: Zone[]
  filter: AlertFilter
  /** Name of the zone the feed is filtered to, for the empty state */
  filterName: string | null
}

export function AlertsFeed({ alerts, zones, filter, filterName }: AlertsFeedProps) {
  const { t } = useTranslation('control')
  const reduceMotion = useReducedMotion()
  const zoneName = (zoneId: string) => {
    const zone = zones.find((candidate) => candidate.id === zoneId)
    return zone ? zoneDisplayName(zone) : zoneId
  }
  const visible = filter === 'open' ? alerts.filter((alert) => alert.status !== 'resolved') : alerts

  if (visible.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-sm text-muted-foreground">
        {filter === 'open'
          ? filterName
            ? t('alerts.empty.openForZone', { zone: filterName })
            : t('alerts.empty.open')
          : filterName
            ? t('alerts.empty.allForZone', { zone: filterName })
            : t('alerts.empty.all')}
      </p>
    )
  }

  const rows = (items: OperationsAlert[]) =>
    items.map((alert) => <AlertRow key={alert.id} alert={alert} zoneName={zoneName(alert.zoneId)} />)

  return (
    <ScrollArea className="h-[26rem] [&_[data-slot=scroll-area-viewport]>div]:!block">
      <div className="p-3">
        {filter === 'open' && !reduceMotion ? (
          // AnimatedList reveals one item at a time and puts the latest on top,
          // so feed it oldest first: the newest alert arrives last and lands first.
          <AnimatedList delay={700} className="items-stretch gap-2">
            {rows([...visible].sort((a, b) => b.minutesAgo - a.minutesAgo))}
          </AnimatedList>
        ) : (
          <div className="flex flex-col gap-2">{rows(visible)}</div>
        )}
      </div>
    </ScrollArea>
  )
}
