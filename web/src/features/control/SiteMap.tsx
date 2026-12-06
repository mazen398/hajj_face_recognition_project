import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Ripple } from '@/components/ui/ripple'
import { isRtl } from '@/i18n'
import { cn } from '@/lib/utils'
import { DENSITY_THRESHOLDS, siteLabel, type Zone } from '@/mock/operations'
import { ZONE_STATUS_BG, ZONE_STATUS_LABELS, ZONE_STATUS_TEXT, showsArabicSubtitle, zoneDisplayName } from './control-shared'

type LabelSide = 'above' | 'below' | 'left' | 'right'

/** Where each zone's label sits so neighbours do not collide. Sides are geographic (physical), not reading order. */
const LABEL_SIDE: Record<string, LabelSide> = {
  mataf: 'left',
  masaa: 'above',
  'king-abdulaziz-gate': 'below',
  jamarat: 'left',
  'mina-camps': 'below',
  'mina-station': 'above',
  muzdalifah: 'below',
  arafat: 'below',
  namirah: 'above',
}

/** Main pilgrim route from Makkah to Arafat, then the short spurs off it. */
const MAIN_ROUTE = ['mataf', 'jamarat', 'mina-camps', 'muzdalifah', 'arafat']
const SPURS: [string, string][] = [
  ['king-abdulaziz-gate', 'mataf'],
  ['mataf', 'masaa'],
  ['jamarat', 'mina-station'],
  ['arafat', 'namirah'],
]

/** Site bands along the horizontal axis, in map units (0-100). The map is geographic, so it is not mirrored. */
const SITE_BANDS = [
  { site: 'Makkah', from: 0, to: 34 },
  { site: 'Mina', from: 34, to: 61 },
  { site: 'Muzdalifah', from: 61, to: 78 },
  { site: 'Arafat', from: 78, to: 100 },
] as const

const LABEL_POSITION: Record<LabelSide, string> = {
  above: 'bottom-full left-1/2 mb-1.5 -translate-x-1/2 items-center text-center',
  below: 'top-full left-1/2 mt-1.5 -translate-x-1/2 items-center text-center',
  left: 'right-full top-1/2 mr-2 -translate-y-1/2 items-end text-right',
  right: 'left-full top-1/2 ml-2 -translate-y-1/2 items-start text-left',
}

const markerSize = (zone: Zone) => Math.round(14 + 22 * Math.min(1, zone.occupancy / zone.capacity))

interface SiteMapProps {
  zones: Zone[]
  selectedId: string | null
  onSelect: (zoneId: string | null) => void
}

export function SiteMap({ zones, selectedId, onSelect }: SiteMapProps) {
  const { t } = useTranslation('control')
  // The map itself stays left-to-right; Arabic labels inside it are marked right-to-left one by one.
  const textDir = isRtl() ? 'rtl' : undefined
  const byId = new Map(zones.map((zone) => [zone.id, zone]))
  const point = (id: string) => byId.get(id)?.position
  const mainPoints = MAIN_ROUTE.map(point)
    .filter((position) => position !== undefined)
    .map((position) => `${position.x},${position.y}`)
    .join(' ')

  return (
    <div>
      <div className="overflow-x-auto" dir="ltr">
        <div className="relative h-[340px] min-w-[600px] overflow-hidden rounded-sm border border-border bg-background">
          {/* Site bands */}
          {SITE_BANDS.map((band, index) => (
            <div
              key={band.site}
              className={cn('absolute inset-y-0 px-2.5 pt-2', index > 0 && 'border-l border-dashed border-border')}
              style={{ left: `${band.from}%`, width: `${band.to - band.from}%` }}
            >
              <p dir={textDir} className="eyebrow text-left rtl:tracking-normal!">
                {siteLabel(band.site)}
              </p>
            </div>
          ))}

          {/* Route lines */}
          <svg
            className="absolute inset-0 size-full"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            role="img"
            aria-label={t('map.routeLabel')}
          >
            <polyline
              points={mainPoints}
              fill="none"
              stroke="var(--brass)"
              strokeWidth={2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {SPURS.map(([from, to]) => {
              const a = point(from)
              const b = point(to)
              if (!a || !b) return null
              return (
                <line
                  key={`${from}-${to}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke="var(--input)"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                  vectorEffect="non-scaling-stroke"
                />
              )
            })}
          </svg>

          {/* Zone markers */}
          {zones.map((zone) => {
            const size = markerSize(zone)
            const selected = zone.id === selectedId
            const dimmed = selectedId !== null && !selected
            return (
              <div
                key={zone.id}
                className={cn('absolute transition-opacity', dimmed && 'opacity-55', selected && 'z-10')}
                style={{ left: `${zone.position.x}%`, top: `${zone.position.y}%` }}
              >
                <div className="relative -translate-x-1/2 -translate-y-1/2" style={{ width: size, height: size }}>
                  {zone.status === 'critical' && (
                    <div
                      aria-hidden
                      className="pointer-events-none absolute top-1/2 left-1/2 size-40 -translate-x-1/2 -translate-y-1/2 scale-50"
                      style={{ '--foreground': 'var(--verdict-no-match)' } as CSSProperties}
                    >
                      <Ripple
                        mainCircleSize={(size + 8) * 2}
                        mainCircleOpacity={0.5}
                        numCircles={2}
                        className="mask-none [&>div]:shadow-none motion-reduce:[&>div]:animate-none"
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelect(selected ? null : zone.id)}
                    aria-pressed={selected}
                    aria-label={t('map.markerLabel', {
                      name: zoneDisplayName(zone),
                      status: ZONE_STATUS_LABELS[zone.status].toLowerCase(),
                      density: zone.density.toFixed(2),
                    })}
                    className={cn(
                      'relative block size-full cursor-pointer rounded-full border-2 border-card transition-[width,height,box-shadow] duration-700 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                      ZONE_STATUS_BG[zone.status],
                      selected && 'ring-2 ring-foreground ring-offset-2 ring-offset-background',
                    )}
                  />
                  <div
                    className={cn(
                      'pointer-events-none absolute flex w-max flex-col rounded-sm bg-background/85 px-1 leading-tight',
                      LABEL_POSITION[LABEL_SIDE[zone.id] ?? 'below'],
                    )}
                  >
                    <span dir={textDir} className={cn('text-xs', selected ? 'font-semibold' : 'font-medium')}>
                      {zoneDisplayName(zone)}
                    </span>
                    {showsArabicSubtitle() && (
                      <span dir="rtl" lang="ar" className="font-arabic text-[0.6875rem] text-muted-foreground">
                        {zone.arabicName}
                      </span>
                    )}
                    <span dir={textDir} className={cn('tabular font-mono text-[0.6875rem]', ZONE_STATUS_TEXT[zone.status])}>
                      {t('map.densityValue', { value: zone.density.toFixed(2) })}
                    </span>
                  </div>
                </div>
              </div>
            )
          })}

          <p
            dir={textDir}
            className="absolute right-2.5 bottom-2 font-mono text-[0.625rem] tracking-wider text-muted-foreground uppercase rtl:tracking-normal!"
          >
            {t('map.notToScale')}
          </p>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-primary" />
          {t('map.legend.normal', { value: DENSITY_THRESHOLDS.elevated.toFixed(1) })}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-review" />
          {t('map.legend.elevated', {
            from: DENSITY_THRESHOLDS.elevated.toFixed(1),
            to: DENSITY_THRESHOLDS.critical.toFixed(1),
          })}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-no-match" />
          {t('map.legend.critical', { value: DENSITY_THRESHOLDS.critical.toFixed(1) })}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="flex items-center gap-0.5">
            <span className="size-1.5 rounded-full bg-muted-foreground" />
            <span className="size-3 rounded-full bg-muted-foreground" />
          </span>
          {t('map.legend.markerSize')}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-brass" />
          {t('map.legend.route')}
        </span>
      </div>
    </div>
  )
}
