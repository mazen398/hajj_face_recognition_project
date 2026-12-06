// Answers about crowd operations. Every number here is SIMULATED: it comes from
// mock/operations and is marked as such in the UI. Zone, site, checkpoint and
// alert names come from mock/operations already in the current language.
import { t } from '@/i18n'
import { MODEL_LABELS, VERDICT_LABELS, formatNumber } from '@/lib/format'
import { DENSITY_THRESHOLDS, type Zone } from '@/mock/operations'
import type { Answer, Snapshot, Tone } from '../types'
import { SOURCES, counted, joinClauses, joinList, ltr, modelInText, pct, questions } from './shared'

const sources = () => [SOURCES.operations]
const STATUS_TONE: Record<string, Tone> = {
  critical: 'no_match',
  elevated: 'review',
  normal: 'match',
  offline: 'no_match',
  degraded: 'review',
  online: 'match',
  open: 'no_match',
  acknowledged: 'review',
  warning: 'review',
  info: 'muted',
}
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
const density = (zone: Zone) => t('assistant:intents.operations.density', { value: zone.density.toFixed(2) })
const load = (zone: Zone) => pct(zone.occupancy / zone.capacity, 0)
const zoneRow = (zone: Zone) => [
  zone.name,
  zone.siteLabel,
  { text: zone.density.toFixed(2), mono: true },
  { text: load(zone), mono: true },
  { text: t(`assistant:status.zone.${zone.status}`), tone: STATUS_TONE[zone.status] },
]
const zoneColumns = () => [
  { label: t('assistant:intents.operations.zone') },
  { label: t('assistant:intents.operations.site') },
  { label: t('assistant:intents.operations.peoplePerM2'), align: 'right' as const },
  { label: t('assistant:intents.operations.ofCapacity'), align: 'right' as const },
  { label: t('assistant:intents.operations.status') },
]

export function busiestZone({ operations }: Snapshot): Answer {
  const zones = [...operations.zones].sort((a, b) => b.density - a.density)
  const [top] = zones
  const direction =
    top.trend > 0
      ? t('assistant:intents.busiest_zone.rising', { people: counted('people', top.trend) })
      : top.trend < 0
        ? t('assistant:intents.busiest_zone.falling', { people: counted('people', -top.trend) })
        : t('assistant:intents.busiest_zone.steady')
  return {
    intent: 'busiest_zone',
    text: t('assistant:intents.busiest_zone.text', {
      zone: top.name,
      site: top.siteLabel,
      density: density(top),
      people: counted('people', top.occupancy),
      capacity: formatNumber(top.capacity),
      load: load(top),
      direction,
      critical: DENSITY_THRESHOLDS.critical.toFixed(1),
    }),
    blocks: [
      {
        kind: 'table',
        caption: t('assistant:intents.busiest_zone.caption'),
        simulated: true,
        columns: zoneColumns(),
        rows: zones.slice(0, 5).map(zoneRow),
      },
    ],
    sources: sources(),
    followUps: questions('zoneStatus', 'alerts', 'peakHour'),
  }
}

export function zoneStatus({ operations }: Snapshot): Answer {
  const flagged = operations.zones.filter((zone) => zone.status !== 'normal').sort((a, b) => b.density - a.density)
  const critical = flagged.filter((zone) => zone.status === 'critical')
  const elevated = flagged.filter((zone) => zone.status === 'elevated')
  const text = t('assistant:intents.zone_status.text', {
    zones: counted('monitoredZones', operations.zones.length),
    critical: critical.length
      ? t('assistant:intents.zone_status.critical', { count: critical.length, zones: joinList(critical.map((zone) => zone.name)) })
      : t('assistant:intents.zone_status.noneCritical'),
    elevated: elevated.length
      ? t('assistant:intents.zone_status.elevated', { count: elevated.length, zones: joinList(elevated.map((zone) => zone.name)) })
      : t('assistant:intents.zone_status.noneElevated'),
    elevatedLimit: DENSITY_THRESHOLDS.elevated.toFixed(1),
    criticalLimit: DENSITY_THRESHOLDS.critical.toFixed(1),
  })
  return {
    intent: 'zone_status',
    text: flagged.length ? text : `${text} ${t('assistant:intents.zone_status.allNormal')}`,
    blocks: flagged.length
      ? [{ kind: 'table', caption: t('assistant:intents.zone_status.caption'), simulated: true, columns: zoneColumns(), rows: flagged.map(zoneRow) }]
      : undefined,
    sources: sources(),
    followUps: questions('busiestZone', 'alerts', 'pilgrims'),
  }
}

export function checkpointStatus({ operations }: Snapshot): Answer {
  const zoneNames = Object.fromEntries(operations.zones.map((zone) => [zone.id, zone.name]))
  const down = operations.checkpoints.filter((checkpoint) => checkpoint.status !== 'online')
  const describe = down.map((checkpoint) =>
    t('assistant:intents.checkpoints.down', {
      id: ltr(checkpoint.id),
      name: checkpoint.name,
      status: t(`assistant:status.checkpointInline.${checkpoint.status}`),
      model: modelInText(checkpoint.model),
    }),
  )
  const order = { offline: 0, degraded: 1, online: 2 }
  return {
    intent: 'checkpoints',
    text: [
      t('assistant:intents.checkpoints.text', {
        count: operations.totals.checkpointsTotal,
        online: formatNumber(operations.totals.checkpointsOnline),
      }),
      down.length
        ? t('assistant:intents.checkpoints.downList', { list: capital(joinClauses(describe)) })
        : t('assistant:intents.checkpoints.noneDown'),
      t('assistant:intents.checkpoints.tableNote'),
    ].join(' '),
    blocks: [
      {
        kind: 'table',
        caption: t('assistant:intents.checkpoints.caption'),
        simulated: true,
        columns: [
          { label: t('assistant:intents.checkpoints.id') },
          { label: t('assistant:intents.checkpoints.gate') },
          { label: t('assistant:intents.checkpoints.zone') },
          { label: t('assistant:intents.checkpoints.algorithm') },
          { label: t('assistant:intents.checkpoints.throughput'), align: 'right' },
          { label: t('assistant:intents.checkpoints.status') },
        ],
        rows: [...operations.checkpoints]
          .sort((a, b) => order[a.status] - order[b.status])
          .map((checkpoint) => [
            { text: checkpoint.id, mono: true },
            checkpoint.name,
            zoneNames[checkpoint.zoneId] ?? checkpoint.zoneId,
            MODEL_LABELS[checkpoint.model],
            { text: formatNumber(checkpoint.throughputPerMin), mono: true },
            { text: t(`assistant:status.checkpoint.${checkpoint.status}`), tone: STATUS_TONE[checkpoint.status] },
          ]),
      },
    ],
    sources: sources(),
    followUps: questions('alerts', 'bestAlgorithm', 'screened'),
  }
}

export function openAlerts({ operations }: Snapshot): Answer {
  const zoneNames = Object.fromEntries(operations.zones.map((zone) => [zone.id, zone.name]))
  const active = operations.alerts.filter((alert) => alert.status !== 'resolved').sort((a, b) => a.minutesAgo - b.minutesAgo)
  const open = active.filter((alert) => alert.status === 'open')
  const critical = active.filter((alert) => alert.severity === 'critical')
  const latest = active[0]
  return {
    intent: 'alerts',
    text: active.length
      ? [
          t('assistant:intents.alerts.summary', {
            count: active.length,
            open: formatNumber(open.length),
            acknowledged: formatNumber(active.length - open.length),
          }),
          t('assistant:intents.alerts.critical', { count: critical.length }),
          t('assistant:intents.alerts.latest', { count: latest.minutesAgo, title: latest.title }),
          latest.detail,
        ].join(' ')
      : t('assistant:intents.alerts.none', { count: operations.alerts.length }),
    blocks: active.length
      ? [
          {
            kind: 'table',
            caption: t('assistant:intents.alerts.caption'),
            simulated: true,
            columns: [
              { label: t('assistant:intents.alerts.id') },
              { label: t('assistant:intents.alerts.alert') },
              { label: t('assistant:intents.alerts.zone') },
              { label: t('assistant:intents.alerts.severity') },
              { label: t('assistant:intents.alerts.age'), align: 'right' },
            ],
            rows: active.map((alert) => [
              { text: alert.id, mono: true },
              alert.title,
              zoneNames[alert.zoneId] ?? alert.zoneId,
              { text: t(`assistant:status.severity.${alert.severity}`), tone: STATUS_TONE[alert.severity] },
              { text: t('assistant:intents.alerts.minutes', { count: alert.minutesAgo }), mono: true },
            ]),
          },
        ]
      : undefined,
    sources: sources(),
    followUps: questions('checkpoints', 'zoneStatus', 'busiestZone'),
  }
}

export function peakHour({ operations }: Snapshot): Answer {
  const peak = operations.hourly.reduce((best, row) => (row.entries > best.entries ? row : best))
  const quiet = operations.hourly.reduce((best, row) => (row.entries < best.entries ? row : best))
  return {
    intent: 'peak_hour',
    text: t('assistant:intents.peak_hour.text', {
      hour: ltr(peak.hour),
      entries: counted('entries', peak.entries),
      screened: counted('faces', peak.screened),
      density: peak.peakDensity.toFixed(2),
      quietHour: ltr(quiet.hour),
      quietEntries: counted('entries', quiet.entries),
    }),
    blocks: [
      {
        kind: 'bars',
        caption: t('assistant:intents.peak_hour.caption'),
        simulated: true,
        format: 'number',
        items: operations.hourly.map((row) => ({ label: row.hour.slice(0, 2), value: row.entries, tone: row.hour === peak.hour ? 'brass' : 'muted' })),
      },
    ],
    sources: sources(),
    followUps: questions('busiestZone', 'screened', 'pilgrims'),
  }
}

export function pilgrimsOnSite({ operations }: Snapshot): Answer {
  const bySite = new Map<string, { label: string; count: number }>()
  for (const zone of operations.zones) {
    const entry = bySite.get(zone.site) ?? { label: zone.siteLabel, count: 0 }
    entry.count += zone.occupancy
    bySite.set(zone.site, entry)
  }
  const sites = [...bySite.values()].sort((a, b) => b.count - a.count)
  return {
    intent: 'pilgrims_on_site',
    text: t('assistant:intents.pilgrims_on_site.text', {
      count: operations.totals.pilgrimsOnSite,
      pilgrims: formatNumber(operations.totals.pilgrimsOnSite),
      zones: counted('monitoredZones', operations.zones.length),
      site: sites[0].label,
      siteCount: formatNumber(sites[0].count),
    }),
    blocks: [
      {
        kind: 'figures',
        caption: t('assistant:intents.pilgrims_on_site.caption'),
        simulated: true,
        items: sites.map(({ label, count }) => ({ label, value: count, format: 'number' as const, unit: t('assistant:blocks.people') })),
      },
    ],
    sources: sources(),
    followUps: questions('busiestZone', 'zoneStatus', 'peakHour'),
  }
}

export function screenedToday({ operations }: Snapshot): Answer {
  const { totals } = operations
  return {
    intent: 'screened_today',
    text: t('assistant:intents.screened_today.text', {
      faces: counted('faces', totals.screenedToday),
      matched: formatNumber(totals.matchedToday),
      share: pct(totals.matchedToday / totals.screenedToday),
      review: formatNumber(totals.reviewToday),
      noMatch: formatNumber(totals.noMatchToday),
    }),
    blocks: [
      {
        kind: 'bars',
        caption: t('assistant:intents.screened_today.caption'),
        simulated: true,
        format: 'number',
        items: [
          { label: VERDICT_LABELS.match, value: totals.matchedToday, tone: 'match' },
          { label: VERDICT_LABELS.review, value: totals.reviewToday, tone: 'review' },
          { label: VERDICT_LABELS.no_match, value: totals.noMatchToday, tone: 'no_match' },
        ],
      },
    ],
    sources: sources(),
    followUps: questions('logSummary', 'checkpoints', 'peakHour'),
  }
}
