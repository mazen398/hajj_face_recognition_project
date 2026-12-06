import { useTranslation } from 'react-i18next'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { MODEL_DESCRIPTIONS, MODEL_LABELS, formatMs, formatNumber, percent } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Checkpoint, Zone } from '@/mock/operations'
import { CheckpointStatusBadge, zoneDisplayName } from './control-shared'

const headClass = 'eyebrow h-9 text-start'

function VerdictSplit({ checkpoint }: { checkpoint: Checkpoint }) {
  const { t } = useTranslation('control')
  const { match, review, no_match } = checkpoint.verdictShare
  const label = t('shared.verdictSplit', { match: percent(match), review: percent(review), noMatch: percent(no_match) })
  return (
    <div className="flex flex-col gap-1 2xl:flex-row 2xl:items-center 2xl:gap-2.5">
      <div className="flex h-2 w-16 shrink-0 overflow-hidden 2xl:w-28 rounded-sm bg-muted" role="img" aria-label={label} title={label}>
        <span className="bg-match" style={{ width: `${match * 100}%` }} />
        <span className="bg-review" style={{ width: `${review * 100}%` }} />
        <span className="bg-no-match" style={{ width: `${no_match * 100}%` }} />
      </div>
      <span className="font-mono text-xs tabular">
        <span className="text-match">{(match * 100).toFixed(0)}</span>
        <span className="text-muted-foreground"> / </span>
        <span className="text-review">{(review * 100).toFixed(0)}</span>
        <span className="text-muted-foreground"> / </span>
        <span className="text-no-match">{(no_match * 100).toFixed(0)}</span>
      </span>
    </div>
  )
}

interface CheckpointsTableProps {
  checkpoints: Checkpoint[]
  zones: Zone[]
  /** Name of the zone the table is filtered to, for the empty state */
  filterName: string | null
}

export function CheckpointsTable({ checkpoints, zones, filterName }: CheckpointsTableProps) {
  const { t } = useTranslation('control')
  if (checkpoints.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-sm text-muted-foreground">
        {filterName ? t('checkpoints.emptyForZone', { zone: filterName }) : t('checkpoints.empty')}
      </p>
    )
  }
  const zoneName = (zoneId: string) => {
    const zone = zones.find((candidate) => candidate.id === zoneId)
    return zone ? zoneDisplayName(zone) : zoneId
  }

  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className={cn(headClass, 'ps-4')}>{t('checkpoints.head.checkpoint')}</TableHead>
          <TableHead className={headClass}>{t('common:model.picker')}</TableHead>
          <TableHead className={headClass}>{t('checkpoints.head.status')}</TableHead>
          <TableHead className={cn(headClass, 'hidden text-end 2xl:table-cell')}>{t('checkpoints.head.lanes')}</TableHead>
          <TableHead className={cn(headClass, 'text-end')}>{t('checkpoints.head.throughput')}</TableHead>
          <TableHead className={headClass}>{t('checkpoints.head.verdictSplit')}</TableHead>
          <TableHead className={cn(headClass, 'text-end')}>{t('checkpoints.head.inReview')}</TableHead>
          <TableHead className={cn(headClass, 'pe-4 text-end')} title={t('checkpoints.head.latencyTitle')}>
            <span className="2xl:hidden">{t('checkpoints.head.latency')}</span>
            <span className="max-2xl:hidden">{t('checkpoints.head.latencyMedian')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {checkpoints.map((checkpoint) => {
          const offline = checkpoint.status === 'offline'
          return (
            <TableRow key={checkpoint.id} className={cn(offline && 'text-muted-foreground')}>
              <TableCell className="ps-4 max-2xl:max-w-60 max-2xl:min-w-40 max-2xl:whitespace-normal">
                <p className="font-medium">{checkpoint.name}</p>
                <p className="font-mono text-[0.6875rem] text-muted-foreground">
                  <bdi dir="ltr">{checkpoint.id}</bdi> · {zoneName(checkpoint.zoneId)}
                  <span className="2xl:hidden"> · {t('checkpoints.lanes', { count: checkpoint.lanes })}</span>
                </p>
              </TableCell>
              <TableCell>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span
                      tabIndex={0}
                      dir="ltr"
                      className="cursor-help rounded-sm border border-border bg-background px-1.5 py-0.5 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {MODEL_LABELS[checkpoint.model]}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-64">{MODEL_DESCRIPTIONS[checkpoint.model]}</TooltipContent>
                </Tooltip>
              </TableCell>
              <TableCell>
                <CheckpointStatusBadge status={checkpoint.status} />
              </TableCell>
              <TableCell className="hidden text-end font-mono text-xs tabular 2xl:table-cell">{checkpoint.lanes}</TableCell>
              <TableCell className="text-end font-mono text-xs tabular">
                {offline ? '0' : formatNumber(checkpoint.throughputPerMin)}
              </TableCell>
              <TableCell>
                {offline ? <span className="text-xs">{t('checkpoints.offlineNote')}</span> : <VerdictSplit checkpoint={checkpoint} />}
              </TableCell>
              <TableCell
                className={cn(
                  'text-end font-mono text-xs tabular',
                  !offline && checkpoint.reviewQueue >= 20 && 'font-medium text-review',
                )}
              >
                {offline ? '–' : formatNumber(checkpoint.reviewQueue)}
              </TableCell>
              <TableCell className="pe-4 text-end font-mono text-xs tabular">
                {offline ? '–' : formatMs(checkpoint.medianLatencyMs)}
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
