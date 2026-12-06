import { Trans, useTranslation } from 'react-i18next'
import { ArrowDownRight, ArrowUpRight, Minus, X } from 'lucide-react'
import { BlurFade } from '@/components/ui/blur-fade'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { formatNumber, percent } from '@/lib/format'
import { cn } from '@/lib/utils'
import { DENSITY_THRESHOLDS, type Checkpoint, type Zone } from '@/mock/operations'
import {
  ZONE_STATUS_BG,
  ZONE_STATUS_TEXT,
  ZoneStatusBadge,
  formatSigned,
  showsArabicSubtitle,
  zoneDisplayName,
  zoneSiteLabel,
} from './control-shared'

/** Upper end of the density scale drawn in the gauge, people per square metre. */
const DENSITY_SCALE_MAX = 5.5

function DensityGauge({ zone }: { zone: Zone }) {
  const { t } = useTranslation('control')
  const position = (value: number) => `${Math.min(100, (value / DENSITY_SCALE_MAX) * 100)}%`
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="eyebrow">{t('zoneDetail.density')}</p>
        <p className={cn('font-display text-xl leading-none font-medium tabular', ZONE_STATUS_TEXT[zone.status])}>
          {zone.density.toFixed(2)}
          <span className="ms-1 font-sans text-xs font-normal text-muted-foreground">{t('zoneDetail.densityUnit')}</span>
        </p>
      </div>
      <div
        className="relative mt-2 h-2 rounded-sm bg-muted"
        role="img"
        aria-label={t('zoneDetail.densityLabel', {
          density: zone.density.toFixed(2),
          elevated: DENSITY_THRESHOLDS.elevated,
          critical: DENSITY_THRESHOLDS.critical,
        })}
      >
        <div
          className={cn('h-full rounded-sm transition-[width] duration-700', ZONE_STATUS_BG[zone.status])}
          style={{ width: position(zone.density) }}
        />
        <span className="absolute -inset-y-1 w-px bg-review" style={{ insetInlineStart: position(DENSITY_THRESHOLDS.elevated) }} />
        <span className="absolute -inset-y-1 w-px bg-no-match" style={{ insetInlineStart: position(DENSITY_THRESHOLDS.critical) }} />
      </div>
      <div className="relative mt-1.5 h-4 font-mono text-[0.625rem] text-muted-foreground">
        <span className="absolute start-0">0</span>
        <span
          className="absolute -translate-x-1/2 text-review rtl:translate-x-1/2"
          style={{ insetInlineStart: position(DENSITY_THRESHOLDS.elevated) }}
        >
          {DENSITY_THRESHOLDS.elevated.toFixed(1)}
        </span>
        <span
          className="absolute -translate-x-1/2 text-no-match rtl:translate-x-1/2"
          style={{ insetInlineStart: position(DENSITY_THRESHOLDS.critical) }}
        >
          {DENSITY_THRESHOLDS.critical.toFixed(1)}
        </span>
        <span className="absolute end-0">{DENSITY_SCALE_MAX.toFixed(1)}</span>
      </div>
    </div>
  )
}

function Figure({ label, value, unit, tone }: { label: string; value: string; unit: string; tone?: string }) {
  return (
    <div>
      <dt className="eyebrow">{label}</dt>
      <dd className={cn('mt-1 font-mono text-sm tabular', tone)}>
        {value} <span className="font-sans text-xs text-muted-foreground">{unit}</span>
      </dd>
    </div>
  )
}

interface ZoneDetailProps {
  zone: Zone
  /** True when the operator picked this zone; false when it is only the default (densest) zone. */
  pinned: boolean
  checkpoints: Checkpoint[]
  onClear: () => void
}

export function ZoneDetail({ zone, pinned, checkpoints, onClear }: ZoneDetailProps) {
  const { t } = useTranslation('control')
  const name = zoneDisplayName(zone)
  const site = zoneSiteLabel(zone)
  const share = zone.occupancy / zone.capacity
  const net = zone.inflowPerMin - zone.outflowPerMin
  const TrendIcon = zone.trend > 0 ? ArrowUpRight : zone.trend < 0 ? ArrowDownRight : Minus
  const zoneCheckpoints = checkpoints.filter((checkpoint) => checkpoint.zoneId === zone.id)

  return (
    <BlurFade duration={0.3} offset={4} blur="3px" className="flex h-full flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">{pinned ? t('zoneDetail.selected', { site }) : t('zoneDetail.densest', { site })}</p>
          <h3 className="mt-1 font-display text-xl leading-tight font-medium">{name}</h3>
          {showsArabicSubtitle() && (
            <p dir="rtl" lang="ar" className="text-left font-arabic text-sm text-muted-foreground">
              {zone.arabicName}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <ZoneStatusBadge status={zone.status} />
          {pinned && (
            <Button variant="ghost" size="icon" className="size-7" onClick={onClear} aria-label={t('zoneDetail.clear')}>
              <X className="size-4" />
            </Button>
          )}
        </div>
      </div>

      <div>
        <div className="flex items-baseline justify-between">
          <p className="eyebrow">{t('zoneDetail.occupancy')}</p>
          <p className="font-mono text-xs tabular text-muted-foreground">{t('shared.capacityShare', { value: percent(share, 0) })}</p>
        </div>
        <p className="mt-1 font-display text-xl leading-none font-medium tabular">
          {formatNumber(zone.occupancy)}
          <span className="ms-1.5 font-sans text-xs font-normal text-muted-foreground">
            {t('zoneDetail.ofCapacity', { capacity: formatNumber(zone.capacity) })}
          </span>
        </p>
        <Progress
          value={Math.min(100, share * 100)}
          aria-label={t('zoneDetail.occupancyLabel', { name, value: percent(share, 0) })}
          className={cn(
            // Progress sizes its fill by width, so it already fills from the start side in both directions.
            'mt-2 h-2 rounded-sm bg-muted',
            zone.status === 'critical' && '[&>[data-slot=progress-indicator]]:bg-no-match',
            zone.status === 'elevated' && '[&>[data-slot=progress-indicator]]:bg-review',
          )}
        />
      </div>

      <DensityGauge zone={zone} />

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-3">
        <Figure label={t('zoneDetail.inflow')} value={formatNumber(zone.inflowPerMin)} unit={t('zoneDetail.perMin')} />
        <Figure label={t('zoneDetail.outflow')} value={formatNumber(zone.outflowPerMin)} unit={t('zoneDetail.perMin')} />
        <Figure
          label={t('zoneDetail.netFlow')}
          value={formatSigned(net)}
          unit={t('zoneDetail.perMin')}
          tone={net > 0 ? 'text-review' : undefined}
        />
        <div>
          <dt className="eyebrow">{t('zoneDetail.trend')}</dt>
          <dd className={cn('mt-1 flex items-center gap-1 font-mono text-sm tabular', zone.trend > 0 && 'text-review')}>
            <TrendIcon className="size-3.5 rtl-flip" aria-hidden />
            {formatSigned(zone.trend)} <span className="font-sans text-xs text-muted-foreground">{t('zoneDetail.people')}</span>
          </dd>
        </div>
      </dl>

      <p className="mt-auto border-t border-border pt-3 text-xs text-muted-foreground">
        {zoneCheckpoints.length === 0 ? (
          t('zoneDetail.noCheckpoint')
        ) : (
          <Trans
            t={t}
            i18nKey="zoneDetail.checkpointsHere"
            values={{ ids: zoneCheckpoints.map((checkpoint) => checkpoint.id).join(', ') }}
            components={{ ids: <bdi dir="ltr" /> }}
          />
        )}{' '}
        {pinned ? t('zoneDetail.filtered') : t('zoneDetail.selectHint')}
      </p>
    </BlurFade>
  )
}
