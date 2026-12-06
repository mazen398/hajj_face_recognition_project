import { useMemo, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Pause, Play, X } from 'lucide-react'
import { DemoDataNote, PageBody, PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { AlertsFeed, type AlertFilter } from '@/features/control/AlertsFeed'
import { CheckpointsTable } from '@/features/control/CheckpointsTable'
import { Panel, zoneDisplayName } from '@/features/control/control-shared'
import { FlowCharts } from '@/features/control/FlowCharts'
import { KpiStrip } from '@/features/control/KpiStrip'
import { RecognitionsPanel } from '@/features/control/RecognitionsPanel'
import { SiteMap } from '@/features/control/SiteMap'
import { useSimulationTick } from '@/features/control/use-simulation-tick'
import { ZoneDetail } from '@/features/control/ZoneDetail'
import { ZonesTable } from '@/features/control/ZonesTable'
import { getAlerts, getCheckpoints, getHourlyFlow, getTotals, getZones } from '@/mock/operations'

export default function ControlCenterPage() {
  const { t } = useTranslation('control')
  const [running, setRunning] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [alertFilter, setAlertFilter] = useState<AlertFilter>('open')
  const tick = useSimulationTick(running)

  const zones = useMemo(() => getZones(tick), [tick])
  const checkpoints = useMemo(() => getCheckpoints(tick), [tick])
  const totals = useMemo(() => getTotals(tick), [tick])
  const alerts = useMemo(() => getAlerts(), [])
  const flow = useMemo(() => getHourlyFlow(), [])

  const selectedZone = zones.find((zone) => zone.id === selectedId) ?? null
  const densestZone = zones.reduce<(typeof zones)[number] | null>(
    (best, zone) => (best === null || zone.density > best.density ? zone : best),
    null,
  )
  const detailZone = selectedZone ?? densestZone
  const filterName = selectedZone ? zoneDisplayName(selectedZone) : null

  const shownCheckpoints = selectedZone ? checkpoints.filter((checkpoint) => checkpoint.zoneId === selectedZone.id) : checkpoints
  const shownAlerts = selectedZone ? alerts.filter((alert) => alert.zoneId === selectedZone.id) : alerts
  const criticalAlerts = alerts.filter((alert) => alert.status !== 'resolved' && alert.severity === 'critical').length

  const zoneFilterBar = selectedZone && (
    <div className="flex items-center justify-between gap-3 border-b border-border bg-accent/40 px-4 py-1.5 text-xs">
      <span>
        <Trans
          t={t}
          i18nKey="page.zoneFilter"
          values={{ name: zoneDisplayName(selectedZone) }}
          components={{ name: <span className="font-medium" /> }}
        />
      </span>
      <Button variant="ghost" size="sm" className="h-6 gap-1 px-2 text-xs" onClick={() => setSelectedId(null)}>
        <X className="size-3" aria-hidden />
        {t('page.clearFilter')}
      </Button>
    </div>
  )

  return (
    <>
      <PageHeader
        eyebrow={t('common:nav.operations')}
        title={t('common:nav.control')}
        description={t('page.description')}
        actions={
          <>
            <DemoDataNote />
            <Button variant="outline" size="sm" onClick={() => setRunning((current) => !current)}>
              {running ? <Pause className="size-3.5" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
              {running ? t('page.pause') : t('page.resume')}
            </Button>
          </>
        }
      />
      <PageBody className="space-y-5">
        <KpiStrip totals={totals} checkpoints={checkpoints} zoneCount={zones.length} criticalAlerts={criticalAlerts} />

        <Panel
          eyebrow={t('map.eyebrow')}
          title={t('map.title')}
          description={running ? t('map.descriptionRunning') : t('map.descriptionPaused')}
          action={<DemoDataNote />}
        >
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_16rem]">
            <SiteMap zones={zones} selectedId={selectedId} onSelect={setSelectedId} />
            <div className="border-t border-border pt-4 xl:border-s xl:border-t-0 xl:ps-5 xl:pt-0">
              {detailZone ? (
                <ZoneDetail
                  key={detailZone.id}
                  zone={detailZone}
                  pinned={selectedZone !== null}
                  checkpoints={checkpoints}
                  onClear={() => setSelectedId(null)}
                />
              ) : (
                <p className="text-sm text-muted-foreground">{t('shared.noZones')}</p>
              )}
            </div>
          </div>
        </Panel>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
          <Panel
            eyebrow={t('alerts.eyebrow')}
            title={t('alerts.title')}
            contentClassName="p-0"
            action={
              <>
                <DemoDataNote />
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  value={alertFilter}
                  onValueChange={(value) => value && setAlertFilter(value as AlertFilter)}
                  aria-label={t('alerts.filterLabel')}
                >
                  <ToggleGroupItem value="open" className="h-7 px-2.5 text-xs">
                    {t('alerts.filter.open')}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="all" className="h-7 px-2.5 text-xs">
                    {t('alerts.filter.all')}
                  </ToggleGroupItem>
                </ToggleGroup>
              </>
            }
          >
            {zoneFilterBar}
            <AlertsFeed alerts={shownAlerts} zones={zones} filter={alertFilter} filterName={filterName} />
          </Panel>

          <RecognitionsPanel />
        </div>

        <Panel
          eyebrow={t('zones.eyebrow')}
          title={t('zones.title')}
          description={t('zones.description')}
          action={<DemoDataNote />}
          contentClassName="p-0"
        >
          <ZonesTable zones={zones} selectedId={selectedId} onSelect={setSelectedId} />
        </Panel>

        <Panel
          eyebrow={t('checkpoints.eyebrow')}
          title={t('checkpoints.title')}
          description={t('checkpoints.description')}
          action={<DemoDataNote />}
          contentClassName="p-0"
        >
          {zoneFilterBar}
          <CheckpointsTable checkpoints={shownCheckpoints} zones={zones} filterName={filterName} />
        </Panel>

        <Panel eyebrow={t('flow.eyebrow')} title={t('flow.title')} action={<DemoDataNote />}>
          <FlowCharts flow={flow} />
        </Panel>
      </PageBody>
    </>
  )
}
