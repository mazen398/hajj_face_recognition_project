import { useTranslation } from 'react-i18next'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatNumber, percent } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Zone } from '@/mock/operations'
import {
  ZONE_STATUS_BG,
  ZONE_STATUS_TEXT,
  ZoneStatusBadge,
  formatSigned,
  showsArabicSubtitle,
  zoneDisplayName,
  zoneSiteLabel,
} from './control-shared'

const headClass = 'eyebrow h-9 text-start'

interface ZonesTableProps {
  zones: Zone[]
  selectedId: string | null
  onSelect: (zoneId: string | null) => void
}

export function ZonesTable({ zones, selectedId, onSelect }: ZonesTableProps) {
  const { t } = useTranslation('control')
  if (zones.length === 0) {
    return <p className="px-4 py-8 text-center text-sm text-muted-foreground">{t('shared.noZones')}</p>
  }

  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className={cn(headClass, 'ps-4')}>{t('zones.head.zone')}</TableHead>
          <TableHead className={cn(headClass, 'hidden xl:table-cell')}>{t('zones.head.site')}</TableHead>
          <TableHead className={headClass}>{t('zones.head.occupancy')}</TableHead>
          <TableHead className={cn(headClass, 'text-end')}>{t('zones.head.density')}</TableHead>
          <TableHead className={cn(headClass, 'text-end')}>{t('zones.head.trend')}</TableHead>
          <TableHead className={cn(headClass, 'pe-4')}>{t('zones.head.status')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {zones.map((zone) => {
          const share = zone.occupancy / zone.capacity
          const selected = zone.id === selectedId
          const TrendIcon = zone.trend > 0 ? ArrowUpRight : zone.trend < 0 ? ArrowDownRight : Minus
          return (
            <TableRow key={zone.id} data-state={selected ? 'selected' : undefined} className="data-[state=selected]:bg-accent/60">
              <TableCell className="ps-4">
                <button
                  type="button"
                  onClick={() => onSelect(selected ? null : zone.id)}
                  aria-pressed={selected}
                  title={selected ? t('zones.clearSelection') : t('zones.select')}
                  className="group flex cursor-pointer flex-col gap-x-2 rounded-sm xl:flex-row xl:items-baseline text-start outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="font-medium underline-offset-4 group-hover:underline">{zoneDisplayName(zone)}</span>
                  {showsArabicSubtitle() && (
                    <span dir="rtl" lang="ar" className="font-arabic text-xs text-muted-foreground">
                      {zone.arabicName}
                    </span>
                  )}
                </button>
              </TableCell>
              <TableCell className="hidden text-muted-foreground xl:table-cell">{zoneSiteLabel(zone)}</TableCell>
              <TableCell>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 max-xl:w-40">
                  <div
                    className="h-1.5 w-16 shrink-0 overflow-hidden rounded-sm bg-muted"
                    role="img"
                    aria-label={t('shared.capacityShare', { value: percent(share, 0) })}
                  >
                    <div
                      className={cn('h-full transition-[width] duration-700', ZONE_STATUS_BG[zone.status])}
                      style={{ width: `${Math.min(100, share * 100)}%` }}
                    />
                  </div>
                  <span className="w-9 font-mono text-xs tabular">{percent(share, 0)}</span>
                  <span className="font-mono text-xs tabular text-muted-foreground">
                    {formatNumber(zone.occupancy)} / {formatNumber(zone.capacity)}
                  </span>
                </div>
              </TableCell>
              <TableCell className={cn('text-end font-mono tabular', ZONE_STATUS_TEXT[zone.status])}>
                {zone.density.toFixed(2)}
              </TableCell>
              <TableCell className="text-end">
                <span className={cn('inline-flex items-center gap-1 font-mono text-xs tabular', zone.trend > 0 ? 'text-review' : 'text-muted-foreground')}>
                  <TrendIcon className="size-3.5 rtl-flip" aria-hidden />
                  {formatSigned(zone.trend)}
                </span>
              </TableCell>
              <TableCell className="pe-4">
                <ZoneStatusBadge status={zone.status} />
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
