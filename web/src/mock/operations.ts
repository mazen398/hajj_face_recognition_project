// SIMULATED operations data for the proof-of-concept pages (control center,
// reports, assistant). Nothing here comes from a real system. It is generated
// deterministically from a seed so every page shows the same picture.
//
// The recognition pages do NOT use this file: they use the real API in lib/api.ts.

// Every display string is read from the "mock" translation namespace at CALL
// time, so the data comes back in the current language (English or Arabic).
// Ids (CP-04, AL-2291, permit numbers) and time slots stay Latin.

import i18n, { t } from '@/i18n'
import type { ModelId } from '@/lib/types'

/** English text of a mock key, whatever the current language is */
const englishText = (key: string) => i18n.getFixedT('en', 'mock')(key)

// ---------------------------------------------------------------------------
// Deterministic random numbers
// ---------------------------------------------------------------------------
export function createRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hashString(text: string) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

// ---------------------------------------------------------------------------
// Zones
// ---------------------------------------------------------------------------
export type ZoneStatus = 'normal' | 'elevated' | 'critical'

export interface Zone {
  id: string
  /** Zone name in the current language */
  name: string
  arabicName: string
  /** Zone name in English, whatever the current language is */
  englishName?: string
  /** Site key, for logic. Show `siteLabel` instead. */
  site: 'Makkah' | 'Mina' | 'Arafat' | 'Muzdalifah'
  /** Site name in the current language */
  siteLabel: string
  /** Safe capacity, people */
  capacity: number
  /** Current head count */
  occupancy: number
  /** People per square metre */
  density: number
  /** Change in occupancy over the last 15 minutes, people */
  trend: number
  inflowPerMin: number
  outflowPerMin: number
  status: ZoneStatus
  /** Position on the schematic map, 0-100 in both axes */
  position: { x: number; y: number }
}

/** Name of a holy site in the current language (the one source for site names) */
export const siteLabel = (site: Zone['site']) => t(`mock:sites.${site}`)

/** Density thresholds, people per square metre */
export const DENSITY_THRESHOLDS = { elevated: 3.0, critical: 4.5 }

export function zoneStatus(density: number): ZoneStatus {
  if (density >= DENSITY_THRESHOLDS.critical) return 'critical'
  if (density >= DENSITY_THRESHOLDS.elevated) return 'elevated'
  return 'normal'
}

const ZONE_SEEDS: Omit<Zone, 'name' | 'englishName' | 'siteLabel' | 'occupancy' | 'density' | 'trend' | 'inflowPerMin' | 'outflowPerMin' | 'status'>[] = [
  { id: 'mataf', arabicName: 'المطاف', site: 'Makkah', capacity: 107000, position: { x: 16, y: 44 } },
  { id: 'masaa', arabicName: 'المسعى', site: 'Makkah', capacity: 118000, position: { x: 24, y: 30 } },
  { id: 'king-abdulaziz-gate', arabicName: 'باب الملك عبدالعزيز', site: 'Makkah', capacity: 42000, position: { x: 12, y: 62 } },
  { id: 'jamarat', arabicName: 'جسر الجمرات', site: 'Mina', capacity: 300000, position: { x: 44, y: 40 } },
  { id: 'mina-camps', arabicName: 'مخيمات منى', site: 'Mina', capacity: 2600000, position: { x: 56, y: 54 } },
  { id: 'mina-station', arabicName: 'محطة منى ٣', site: 'Mina', capacity: 36000, position: { x: 50, y: 24 } },
  { id: 'muzdalifah', arabicName: 'مزدلفة', site: 'Muzdalifah', capacity: 1400000, position: { x: 70, y: 46 } },
  { id: 'arafat', arabicName: 'عرفات', site: 'Arafat', capacity: 2800000, position: { x: 88, y: 56 } },
  { id: 'namirah', arabicName: 'مسجد نمرة', site: 'Arafat', capacity: 350000, position: { x: 84, y: 34 } },
]

/** Share of capacity in use at the simulated moment, per zone */
const LOAD: Record<string, number> = {
  mataf: 0.93,
  masaa: 0.71,
  'king-abdulaziz-gate': 0.84,
  jamarat: 0.97,
  'mina-camps': 0.62,
  'mina-station': 0.78,
  muzdalifah: 0.18,
  arafat: 0.09,
  namirah: 0.12,
}

/**
 * Zones at a simulated moment. `tick` advances the simulation: pass an
 * incrementing integer (e.g. once every few seconds) to get gently moving,
 * still deterministic numbers.
 */
export function getZones(tick = 0): Zone[] {
  return ZONE_SEEDS.map((seed) => {
    const random = createRandom(hashString(seed.id) + tick * 7919)
    const wave = Math.sin((tick + (hashString(seed.id) % 40)) / 6) * 0.025
    const load = Math.min(1.04, Math.max(0.04, LOAD[seed.id] + wave + (random() - 0.5) * 0.012))
    const occupancy = Math.round(seed.capacity * load)
    // Capacity is defined as 4.5 people per square metre
    const density = Math.round(load * DENSITY_THRESHOLDS.critical * 100) / 100
    const flowBase = seed.capacity / 900
    const inflowPerMin = Math.round(flowBase * (0.8 + random() * 0.5) * (0.5 + load))
    const outflowPerMin = Math.round(flowBase * (0.8 + random() * 0.5) * (0.5 + load) * (1 - wave * 6))
    return {
      ...seed,
      name: t(`mock:zones.${seed.id}`),
      englishName: englishText(`zones.${seed.id}`),
      siteLabel: siteLabel(seed.site),
      occupancy,
      density,
      trend: (inflowPerMin - outflowPerMin) * 15,
      inflowPerMin,
      outflowPerMin,
      status: zoneStatus(density),
    }
  })
}

// ---------------------------------------------------------------------------
// Face-recognition checkpoints
// ---------------------------------------------------------------------------
export type CheckpointStatus = 'online' | 'degraded' | 'offline'

export interface Checkpoint {
  id: string
  name: string
  zoneId: string
  /** Algorithm deployed at the gate (one of the platform's three) */
  model: ModelId
  status: CheckpointStatus
  lanes: number
  /** Faces screened per minute */
  throughputPerMin: number
  screenedToday: number
  /** Share of screenings that ended in each verdict, sums to 1 */
  verdictShare: { match: number; review: number; no_match: number }
  /** People currently waiting for manual review */
  reviewQueue: number
  medianLatencyMs: number
}

const CHECKPOINT_SEEDS: Pick<Checkpoint, 'id' | 'zoneId' | 'model' | 'lanes'>[] = [
  { id: 'CP-01', zoneId: 'mataf', model: 'lbph', lanes: 12 },
  { id: 'CP-02', zoneId: 'king-abdulaziz-gate', model: 'lbph', lanes: 10 },
  { id: 'CP-03', zoneId: 'masaa', model: 'pca_lda_knn', lanes: 6 },
  { id: 'CP-04', zoneId: 'jamarat', model: 'lbph', lanes: 16 },
  { id: 'CP-05', zoneId: 'jamarat', model: 'lbph', lanes: 16 },
  { id: 'CP-06', zoneId: 'mina-station', model: 'pca_lda_knn', lanes: 8 },
  { id: 'CP-07', zoneId: 'mina-camps', model: 'pca_knn', lanes: 4 },
  { id: 'CP-08', zoneId: 'muzdalifah', model: 'pca_lda_knn', lanes: 6 },
  { id: 'CP-09', zoneId: 'arafat', model: 'lbph', lanes: 8 },
  { id: 'CP-10', zoneId: 'namirah', model: 'lbph', lanes: 6 },
]

/** Typical share of confident matches per algorithm in the simulation */
const MATCH_SHARE: Record<ModelId, number> = { lbph: 0.94, pca_lda_knn: 0.83, pca_knn: 0.58 }

export function getCheckpoints(tick = 0): Checkpoint[] {
  return CHECKPOINT_SEEDS.map((seed, index) => {
    const random = createRandom(hashString(seed.id) + tick * 104729)
    const stable = createRandom(hashString(seed.id))
    const status: CheckpointStatus = seed.id === 'CP-07' ? 'degraded' : seed.id === 'CP-09' ? 'offline' : 'online'
    const perLane = status === 'offline' ? 0 : status === 'degraded' ? 9 : 16 + stable() * 6
    const throughputPerMin = Math.round(seed.lanes * perLane * (0.92 + random() * 0.16))
    const match = Math.min(0.985, MATCH_SHARE[seed.model] + (stable() - 0.5) * 0.04)
    const review = (1 - match) * (0.62 + stable() * 0.15)
    return {
      ...seed,
      name: t(`mock:checkpoints.${seed.id}`),
      status,
      throughputPerMin,
      screenedToday: Math.round(seed.lanes * 16 * 60 * (9.5 + index * 0.21)) + tick * throughputPerMin,
      verdictShare: { match, review, no_match: 1 - match - review },
      reviewQueue: status === 'offline' ? 0 : Math.round(throughputPerMin * review * (0.4 + random() * 0.5)),
      medianLatencyMs: Math.round(seed.model === 'lbph' ? 38 + stable() * 14 : 6 + stable() * 6),
    }
  })
}

// ---------------------------------------------------------------------------
// Hourly flow for the current day
// ---------------------------------------------------------------------------
export interface HourlyFlow {
  /** "00:00" ... "23:00" */
  hour: string
  entries: number
  exits: number
  screened: number
  matched: number
  review: number
  noMatch: number
  /** Peak density reached in any zone during the hour, people per square metre */
  peakDensity: number
}

export function getHourlyFlow(): HourlyFlow[] {
  const random = createRandom(20261127)
  return Array.from({ length: 24 }, (_, hour) => {
    // Two daily peaks: after Fajr and around Asr / Maghrib
    const shape =
      0.18 +
      0.55 * Math.exp(-((hour - 6) ** 2) / 8) +
      0.8 * Math.exp(-((hour - 16.5) ** 2) / 10) +
      0.25 * Math.exp(-((hour - 21) ** 2) / 6)
    const entries = Math.round(shape * 96000 * (0.94 + random() * 0.12))
    const exits = Math.round(shape * 91000 * (0.9 + random() * 0.18))
    const screened = Math.round(entries * 0.86)
    const matched = Math.round(screened * (0.905 + random() * 0.02))
    const review = Math.round((screened - matched) * 0.68)
    return {
      hour: `${String(hour).padStart(2, '0')}:00`,
      entries,
      exits,
      screened,
      matched,
      review,
      noMatch: screened - matched - review,
      peakDensity: Math.round((1.4 + shape * 3.6) * 100) / 100,
    }
  })
}

// ---------------------------------------------------------------------------
// Alerts
// ---------------------------------------------------------------------------
export type AlertSeverity = 'info' | 'warning' | 'critical'
export type AlertKind = 'density' | 'recognition' | 'equipment' | 'welfare'

export interface OperationsAlert {
  id: string
  /** Minutes before "now" */
  minutesAgo: number
  severity: AlertSeverity
  kind: AlertKind
  zoneId: string
  title: string
  detail: string
  status: 'open' | 'acknowledged' | 'resolved'
}

/** Numbers quoted in the alert texts, kept here so both languages interpolate the same values */
const ALERT_SEEDS: (Omit<OperationsAlert, 'title' | 'detail'> & {
  titleValues?: Record<string, string | number>
  detailValues?: Record<string, string | number>
})[] = [
  { id: 'AL-2291', minutesAgo: 2, severity: 'critical', kind: 'density', zoneId: 'jamarat', status: 'open', titleValues: { limit: DENSITY_THRESHOLDS.critical.toFixed(1) }, detailValues: { surplus: 310, count: 10 } },
  { id: 'AL-2290', minutesAgo: 6, severity: 'warning', kind: 'recognition', zoneId: 'mina-camps', status: 'open', titleValues: { checkpoint: 'CP-07', rate: 58 }, detailValues: { model: 'PCA + KNN', alternative: 'LBPH' } },
  { id: 'AL-2289', minutesAgo: 11, severity: 'warning', kind: 'density', zoneId: 'mataf', status: 'acknowledged', titleValues: { share: 93 } },
  { id: 'AL-2288', minutesAgo: 19, severity: 'critical', kind: 'equipment', zoneId: 'arafat', status: 'acknowledged', titleValues: { checkpoint: 'CP-09' }, detailValues: { count: 14 } },
  { id: 'AL-2287', minutesAgo: 27, severity: 'info', kind: 'recognition', zoneId: 'king-abdulaziz-gate', status: 'resolved', titleValues: { checkpoint: 'CP-02' }, detailValues: { count: 41 } },
  { id: 'AL-2286', minutesAgo: 38, severity: 'warning', kind: 'welfare', zoneId: 'mina-camps', status: 'resolved', detailValues: { checkpoint: 'CP-07', confidence: 96, sector: 4 } },
  { id: 'AL-2285', minutesAgo: 52, severity: 'info', kind: 'density', zoneId: 'mina-station', status: 'resolved', detailValues: { limit: DENSITY_THRESHOLDS.elevated.toFixed(1) } },
  { id: 'AL-2284', minutesAgo: 74, severity: 'warning', kind: 'recognition', zoneId: 'jamarat', status: 'resolved', titleValues: { checkpoint: 'CP-05' } },
]

export function getAlerts(): OperationsAlert[] {
  return ALERT_SEEDS.map(({ titleValues, detailValues, ...seed }) => ({
    ...seed,
    title: t(`mock:alerts.${seed.id}.title`, titleValues ?? {}),
    detail: t(`mock:alerts.${seed.id}.detail`, detailValues ?? {}),
  }))
}

// ---------------------------------------------------------------------------
// Demo pilgrim record attached to a recognised identity
// ---------------------------------------------------------------------------
export interface PilgrimRecord {
  /** Fictional permit number */
  permitNumber: string
  /** Fictional campaign (hamlah) group, in the current language */
  campaign: string
  /** Camp location, in the current language */
  camp: string
  /** Assigned Jamarat time slot ("05:30 - 07:00"): Latin, show it with dir="ltr" */
  jamaratSlot: string
  /** Mobility key, for logic. Show `mobilityLabel` instead. */
  mobility: 'Independent' | 'Assisted' | 'Wheelchair'
  /** Mobility in the current language */
  mobilityLabel: string
}

/** Keys under mock:pilgrim.campaigns */
const CAMPAIGNS = ['alRahma', 'darAlSalam', 'alNoor', 'taibah', 'alSafa', 'zamzam']
const SLOTS = ['05:30 - 07:00', '08:00 - 09:30', '10:30 - 12:00', '14:00 - 15:30', '16:30 - 18:00', '20:00 - 21:30']

/**
 * A FICTIONAL service record for an identity, derived only from its name so
 * the same identity always shows the same record. It exists to demonstrate
 * what a match would unlock; it says nothing about the person in the photo.
 */
export function getPilgrimRecord(identity: string): PilgrimRecord {
  const random = createRandom(hashString(identity))
  const pick = <T,>(items: T[]) => items[Math.floor(random() * items.length)]
  const mobilityRoll = random()
  // The random draws below keep their original order, so a record is the same in both languages
  const permitNumber = `HJ-47-${String(100000 + Math.floor(random() * 899999))}`
  const campaign = pick(CAMPAIGNS)
  const sector = 1 + Math.floor(random() * 9)
  const tent = 10 + Math.floor(random() * 480)
  const jamaratSlot = pick(SLOTS)
  const mobility: PilgrimRecord['mobility'] = mobilityRoll > 0.94 ? 'Wheelchair' : mobilityRoll > 0.82 ? 'Assisted' : 'Independent'
  return {
    permitNumber,
    campaign: t(`mock:pilgrim.campaigns.${campaign}`),
    camp: t('mock:pilgrim.camp', { sector, tent }),
    jamaratSlot,
    mobility,
    mobilityLabel: t(`mock:pilgrim.mobility.${mobility}`),
  }
}

// ---------------------------------------------------------------------------
// Totals
// ---------------------------------------------------------------------------
export interface OperationsTotals {
  pilgrimsOnSite: number
  screenedToday: number
  matchedToday: number
  reviewToday: number
  noMatchToday: number
  checkpointsOnline: number
  checkpointsTotal: number
  openAlerts: number
  zonesCritical: number
  zonesElevated: number
}

export function getTotals(tick = 0): OperationsTotals {
  const zones = getZones(tick)
  const checkpoints = getCheckpoints(tick)
  const flow = getHourlyFlow()
  const sum = (pick: (row: HourlyFlow) => number) => flow.reduce((total, row) => total + pick(row), 0)
  return {
    pilgrimsOnSite: zones.reduce((total, zone) => total + zone.occupancy, 0),
    screenedToday: sum((row) => row.screened),
    matchedToday: sum((row) => row.matched),
    reviewToday: sum((row) => row.review),
    noMatchToday: sum((row) => row.noMatch),
    checkpointsOnline: checkpoints.filter((checkpoint) => checkpoint.status === 'online').length,
    checkpointsTotal: checkpoints.length,
    openAlerts: getAlerts().filter((alert) => alert.status !== 'resolved').length,
    zonesCritical: zones.filter((zone) => zone.status === 'critical').length,
    zonesElevated: zones.filter((zone) => zone.status === 'elevated').length,
  }
}
