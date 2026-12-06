// Crowd operations report: SIMULATED, built from mock/operations.
import { t } from '@/i18n'
import { MODEL_LABELS } from '@/lib/format'
import { getAlerts, getCheckpoints, getHourlyFlow, getTotals, getZones, type Zone } from '@/mock/operations'
import type { Block, Cell, ReportDoc, Section, TableBlock, Tone } from '../model'
import { count, countFigure, pct, pctFigure, plain, signed } from './text'

const ZONE_TONE: Record<Zone['status'], Tone> = { normal: 'match', elevated: 'review', critical: 'no_match' }
const CHECKPOINT_TONE = { online: 'match', degraded: 'review', offline: 'no_match' } as const
const SEVERITY_TONE = { info: 'muted', warning: 'review', critical: 'no_match' } as const


export function crowdSnapshot() {
  const totals = getTotals()
  const zones = getZones()
  const checkpoints = getCheckpoints()
  const alerts = getAlerts()
  const flow = getHourlyFlow()
  const peak = flow.reduce((best, row) => (row.entries > best.entries ? row : best), flow[0])
  const zoneName = (id: string) => plain(zones.find((zone) => zone.id === id)?.name ?? id)
  return { totals, zones, checkpoints, alerts, flow, peak, zoneName }
}

type Snapshot = ReturnType<typeof crowdSnapshot>

export function crowdFiguresBlock({ totals, peak }: Snapshot): Block {
  return {
    kind: 'figures',
    items: [
      countFigure(t('reports:crowd.figures.pilgrims'), totals.pilgrimsOnSite, t('reports:crowd.figures.pilgrimsNote')),
      countFigure(t('reports:crowd.figures.screened'), totals.screenedToday, t('reports:crowd.figures.screenedNote')),
      pctFigure(
        t('reports:crowd.figures.matched'),
        totals.screenedToday ? totals.matchedToday / totals.screenedToday : null,
        t('reports:crowd.figures.matchedNote', {
          review: count(totals.reviewToday),
          noMatch: count(totals.noMatchToday),
        }),
      ),
      {
        label: t('reports:crowd.figures.checkpointsOnline'),
        value: t('reports:format.ofTotal', { part: totals.checkpointsOnline, total: totals.checkpointsTotal }),
      },
      countFigure(t('reports:crowd.figures.openAlerts'), totals.openAlerts, t('reports:crowd.figures.openAlertsNote')),
      {
        label: t('reports:crowd.figures.zonesAbove'),
        value: `${totals.zonesCritical + totals.zonesElevated}`,
        numeric: { value: totals.zonesCritical + totals.zonesElevated, decimals: 0 },
        note: t('reports:crowd.figures.zonesAboveNote', {
          critical: totals.zonesCritical,
          elevated: totals.zonesElevated,
        }),
      },
      {
        label: t('reports:crowd.figures.peakHour'),
        value: peak.hour,
        note: t('reports:crowd.figures.peakHourNote', { entries: count(peak.entries), exits: count(peak.exits) }),
      },
      {
        label: t('reports:crowd.figures.peakDensity'),
        value: t('reports:format.density', { value: peak.peakDensity.toFixed(2) }),
        note: t('reports:crowd.figures.peakDensityNote'),
      },
    ],
  }
}

function zoneRow(zone: Zone): Cell[] {
  return [
    plain(zone.name),
    plain(zone.siteLabel),
    count(zone.occupancy),
    count(zone.capacity),
    pct(zone.occupancy / zone.capacity, 0),
    zone.density.toFixed(2),
    signed(zone.trend),
    { text: t(`reports:crowd.zoneStatus.${zone.status}`), tone: ZONE_TONE[zone.status] },
  ]
}

export function zonesBlock(zones: Zone[], emptyText = t('reports:crowd.empty.zones')): TableBlock {
  return {
    kind: 'table',
    columns: [
      { header: t('reports:crowd.columns.zone') },
      { header: t('reports:crowd.columns.site') },
      { header: t('reports:crowd.columns.occupancy'), align: 'right' },
      { header: t('reports:crowd.columns.capacity'), align: 'right' },
      { header: t('reports:crowd.columns.load'), align: 'right' },
      { header: t('reports:crowd.columns.density'), align: 'right' },
      { header: t('reports:crowd.columns.change'), align: 'right' },
      { header: t('reports:crowd.columns.status') },
    ],
    rows: zones.map(zoneRow),
    emptyText,
  }
}

export function alertsBlock({ alerts, zoneName }: Snapshot, openOnly = false): TableBlock {
  const shown = openOnly ? alerts.filter((alert) => alert.status !== 'resolved') : alerts
  return {
    kind: 'table',
    columns: [
      { header: t('reports:crowd.columns.alert'), mono: true },
      { header: t('reports:crowd.columns.age'), align: 'right' },
      { header: t('reports:crowd.columns.severity') },
      { header: t('reports:crowd.columns.zone') },
      { header: t('reports:crowd.columns.what') },
      { header: t('reports:crowd.columns.status') },
    ],
    rows: shown.map((alert) => [
      alert.id,
      t('reports:format.minutes', { value: alert.minutesAgo }),
      { text: t(`reports:crowd.severity.${alert.severity}`), tone: SEVERITY_TONE[alert.severity] },
      zoneName(alert.zoneId),
      plain(alert.title),
      t(`reports:crowd.alertStatus.${alert.status}`),
    ]),
    emptyText: t('reports:crowd.empty.alerts'),
  }
}

export function buildCrowdReport(): ReportDoc {
  const snapshot = crowdSnapshot()
  const { zones, checkpoints, flow, zoneName } = snapshot

  const sections: Section[] = [
    { title: t('reports:crowd.sections.totals'), simulated: true, blocks: [crowdFiguresBlock(snapshot)] },
    {
      title: t('reports:crowd.sections.flow'),
      simulated: true,
      blocks: [
        {
          kind: 'bars',
          title: t('reports:crowd.entriesPerHour'),
          layout: 'columns',
          max: Math.max(...flow.map((row) => row.entries)),
          unit: t('reports:crowd.flowUnit'),
          items: flow.map((row) => ({
            label: row.hour.slice(0, 2),
            value: row.entries,
            display: count(row.entries),
            tone: row.hour === snapshot.peak.hour ? 'brass' : undefined,
          })),
        },
        {
          kind: 'paragraph',
          tone: 'muted',
          text: t('reports:crowd.peakNote', {
            hour: snapshot.peak.hour,
            entries: count(snapshot.peak.entries),
            screened: count(snapshot.peak.screened),
          }),
        },
      ],
    },
    {
      title: t('reports:crowd.sections.zones'),
      simulated: true,
      blocks: [zonesBlock(zones), { kind: 'paragraph', tone: 'muted', text: t('reports:crowd.thresholds') }],
    },
    {
      title: t('reports:crowd.sections.checkpoints'),
      simulated: true,
      blocks: [
        {
          kind: 'table',
          columns: [
            { header: t('reports:crowd.columns.gate'), mono: true },
            { header: t('reports:crowd.columns.location') },
            { header: t('reports:crowd.columns.zone') },
            { header: t('common:model.picker') },
            { header: t('reports:crowd.columns.status') },
            { header: t('reports:crowd.columns.lanes'), align: 'right' },
            { header: t('reports:crowd.columns.facesPerMin'), align: 'right' },
            { header: t('reports:crowd.columns.screenedToday'), align: 'right' },
            { header: t('reports:crowd.columns.matchShare'), align: 'right' },
            { header: t('reports:crowd.columns.reviewQueue'), align: 'right' },
            { header: t('reports:crowd.columns.medianLatency'), align: 'right' },
          ],
          rows: checkpoints.map((checkpoint) => [
            checkpoint.id,
            plain(checkpoint.name),
            zoneName(checkpoint.zoneId),
            MODEL_LABELS[checkpoint.model],
            {
              text: t(`reports:crowd.checkpointStatus.${checkpoint.status}`),
              tone: CHECKPOINT_TONE[checkpoint.status],
            },
            count(checkpoint.lanes),
            count(checkpoint.throughputPerMin),
            count(checkpoint.screenedToday),
            pct(checkpoint.verdictShare.match),
            count(checkpoint.reviewQueue),
            t('common:units.ms', { value: checkpoint.medianLatencyMs }),
          ]),
          emptyText: t('reports:crowd.empty.checkpoints'),
        },
      ],
    },
    { title: t('reports:crowd.sections.alerts'), simulated: true, blocks: [alertsBlock(snapshot)] },
  ]

  return {
    type: 'crowd',
    title: t('reports:types.crowd.title'),
    summary: t('reports:crowd.summary'),
    slug: 'crowd-operations',
    generatedAt: new Date(),
    filters: [{ label: t('reports:crowd.filterSource'), value: t('reports:crowd.filterSourceValue') }],
    sections,
  }
}
