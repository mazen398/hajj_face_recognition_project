import type { ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { percent } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Checkpoint, OperationsTotals } from '@/mock/operations'
import { LiveNumber } from './control-shared'

function Kpi({ label, children, note, className }: { label: string; children: ReactNode; note: ReactNode; className?: string }) {
  return (
    <div className={cn('bg-card px-4 py-3.5', className)}>
      <p className="eyebrow">{label}</p>
      <div className="mt-1.5 font-display text-[1.75rem] leading-none font-medium">{children}</div>
      <div className="mt-2 text-xs text-muted-foreground">{note}</div>
    </div>
  )
}

interface KpiStripProps {
  totals: OperationsTotals
  checkpoints: Checkpoint[]
  zoneCount: number
  criticalAlerts: number
}

/** Headline figures of the simulation. One hairline grid, not five separate cards. */
export function KpiStrip({ totals, checkpoints, zoneCount, criticalAlerts }: KpiStripProps) {
  const { t } = useTranslation('control')
  const matchShare = totals.screenedToday ? totals.matchedToday / totals.screenedToday : 0
  const reviewShare = totals.screenedToday ? totals.reviewToday / totals.screenedToday : 0
  const noMatchShare = totals.screenedToday ? totals.noMatchToday / totals.screenedToday : 0
  const degraded = checkpoints.filter((checkpoint) => checkpoint.status === 'degraded').length
  const offline = checkpoints.filter((checkpoint) => checkpoint.status === 'offline').length

  return (
    <section
      aria-label={t('kpi.ariaLabel')}
      className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border md:grid-cols-3 xl:grid-cols-5"
    >
      <Kpi label={t('kpi.pilgrims.label')} note={t('kpi.pilgrims.note', { count: zoneCount })}>
        <LiveNumber value={totals.pilgrimsOnSite} />
      </Kpi>

      <Kpi
        label={t('kpi.screened.label')}
        note={
          <>
            <div
              className="mb-1.5 flex h-1.5 overflow-hidden rounded-sm bg-muted"
              role="img"
              aria-label={t('shared.verdictSplit', {
                match: percent(matchShare),
                review: percent(reviewShare),
                noMatch: percent(noMatchShare),
              })}
            >
              <span className="bg-match" style={{ width: `${matchShare * 100}%` }} />
              <span className="bg-review" style={{ width: `${reviewShare * 100}%` }} />
              <span className="bg-no-match" style={{ width: `${noMatchShare * 100}%` }} />
            </div>
            <Trans
              t={t}
              i18nKey="kpi.screened.note"
              values={{ value: percent(matchShare) }}
              components={{ value: <span className="font-medium text-match" /> }}
            />
          </>
        }
      >
        <LiveNumber value={totals.screenedToday} />
      </Kpi>

      <Kpi
        label={t('kpi.online.label')}
        note={degraded + offline === 0 ? t('kpi.online.allReporting') : t('kpi.online.exceptions', { degraded, offline })}
      >
        <LiveNumber value={totals.checkpointsOnline} />
        <span className="ms-1.5 font-sans text-sm font-normal text-muted-foreground">
          {t('kpi.online.ofTotal', { total: totals.checkpointsTotal })}
        </span>
      </Kpi>

      <Kpi
        label={t('kpi.alerts.label')}
        note={criticalAlerts ? t('kpi.alerts.critical', { count: criticalAlerts }) : t('kpi.alerts.noneCritical')}
      >
        <span className={cn(criticalAlerts > 0 && 'text-no-match')}>
          <LiveNumber value={totals.openAlerts} />
        </span>
      </Kpi>

      <Kpi
        label={t('kpi.threshold.label')}
        note={t('kpi.threshold.note', {
          normal: zoneCount - totals.zonesCritical - totals.zonesElevated,
          total: zoneCount,
        })}
        className="col-span-2 md:col-span-2 xl:col-span-1"
      >
        <span className="flex items-baseline gap-x-4">
          <span className={cn(totals.zonesCritical > 0 ? 'text-no-match' : 'text-muted-foreground')}>
            <LiveNumber value={totals.zonesCritical} />
            <span className="ms-1.5 font-sans text-sm font-normal">{t('kpi.threshold.critical')}</span>
          </span>
          <span className={cn(totals.zonesElevated > 0 ? 'text-review' : 'text-muted-foreground')}>
            <LiveNumber value={totals.zonesElevated} />
            <span className="ms-1.5 font-sans text-sm font-normal">{t('kpi.threshold.elevated')}</span>
          </span>
        </span>
      </Kpi>
    </section>
  )
}
