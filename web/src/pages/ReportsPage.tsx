import { Download, Info, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { BlurFade } from '@/components/ui/blur-fade'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { PageBody, PageHeader } from '@/components/shared/PageHeader'
import { BatchControl } from '@/features/reports/controls/BatchControl'
import { ClearLogDialog } from '@/features/reports/controls/ClearLogDialog'
import { ReportFiltersPanel, ReportTypeList } from '@/features/reports/controls/ReportPicker'
import type { ReportDoc, ReportFilters, ReportType } from '@/features/reports/model'
import { ReportSheet } from '@/features/reports/preview/ReportSheet'
import { SheetDatasetPending, SheetEmptyLog, SheetError, SheetLoading } from '@/features/reports/preview/SheetStates'
import { useReport, type ReportState } from '@/features/reports/use-report'
import { isRtl } from '@/i18n'
import { usePlatform } from '@/lib/platform-context'

function goToBatch() {
  const target = document.getElementById('screening-batch')
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
  target?.focus({ preventScroll: true })
}

function Preview({ state }: { state: ReportState }) {
  if (state.status === 'ready') return <ReportSheet report={state.doc} />
  if (state.status === 'loading') return <SheetLoading />
  if (state.status === 'empty') return <SheetEmptyLog onGoToBatch={goToBatch} />
  if (state.status === 'error') return <SheetError message={state.message} onRetry={state.retry} />
  return <SheetDatasetPending dataset={state.dataset} />
}

function ExportButton({ report }: { report: ReportDoc | null }) {
  const { t } = useTranslation('reports')
  const [exporting, setExporting] = useState(false)

  async function exportPdf() {
    if (!report) return
    setExporting(true)
    try {
      // jsPDF is loaded only when the operator exports
      const { fileName, pages } = isRtl()
        ? await (await import('@/features/reports/pdf/raster')).exportPreviewPdf(report)
        : await (await import('@/features/reports/pdf')).exportReportPdf(report)
      toast.success(t('page.export.done'), { description: t('page.export.doneDescription', { fileName, count: pages }) })
    } catch (error) {
      toast.error(t('page.export.failed'), {
        description: error instanceof Error ? error.message : t('page.export.unknownError'),
      })
    } finally {
      setExporting(false)
    }
  }

  return (
    <Button onClick={exportPdf} disabled={!report || exporting}>
      {exporting ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />}
      {exporting ? t('page.export.busy') : t('page.export.idle')}
    </Button>
  )
}

export default function ReportsPage() {
  const { t } = useTranslation('reports')
  const platform = usePlatform()
  const [type, setType] = useState<ReportType>('recognition')
  const [filters, setFilters] = useState<ReportFilters>({
    logDataset: 'all',
    logModel: 'all',
    evaluationDataset: platform.dataset,
  })
  const state = useReport(type, filters)

  return (
    <>
      <PageHeader
        eyebrow={t('common:nav.operations')}
        title={t('common:nav.reports')}
        description={t('page.description')}
        actions={<ExportButton report={state.status === 'ready' ? state.doc : null} />}
      />
      <PageBody>
        {/* Below 1280px the settings sit above the sheet in two columns so the sheet keeps a readable width */}
        <div className="grid gap-8 xl:gap-6 2xl:gap-8 xl:grid-cols-[19rem_minmax(0,1fr)] 2xl:grid-cols-[21rem_minmax(0,1fr)]">
          <aside className="grid content-start gap-6 md:grid-cols-2 xl:grid-cols-1" aria-label={t('page.settings')}>
            <div className="space-y-6">
              <ReportTypeList value={type} onChange={setType} />
              <ReportFiltersPanel type={type} filters={filters} onChange={setFilters} />
              <Separator className="hidden xl:block" />
            </div>
            <div className="space-y-6">
              <BatchControl />
              <ClearLogDialog />
            </div>
          </aside>

          <div className="min-w-0">
            <p className="eyebrow mb-2">{t('page.preview')}</p>
            {isRtl() && (
              <p className="mb-3 flex items-start gap-2 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {t('page.arabicPdfNote')}
              </p>
            )}
            {/* One entrance per report type; data refreshes inside a type do not replay it */}
            <BlurFade key={type} duration={0.3} offset={8} direction="up" blur="3px">
              <Preview state={state} />
            </BlurFade>
          </div>
        </div>
      </PageBody>
    </>
  )
}
