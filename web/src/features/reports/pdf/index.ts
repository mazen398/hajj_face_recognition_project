// PDF export. One builder per report type; all share the header, footer and block helpers.
// The builders read the same ReportDoc as the on-page preview, so the numbers are identical.
import { jsPDF } from 'jspdf'
import type { ReportDoc, ReportType } from '../model'
import { drawSection, type BlockOptions } from './blocks'
import { drawPageFurniture, drawReportHeader, type PdfContext } from './layout'

async function compose(report: ReportDoc, options: BlockOptions): Promise<jsPDF> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
  doc.setProperties({ title: report.title, subject: report.summary })
  const context: PdfContext = { doc, report, y: 0 }
  await drawReportHeader(context)
  for (const section of report.sections) drawSection(context, section, options)
  drawPageFurniture(context)
  return doc
}

/** Nine-column log table: needs the smallest table type to fit A4 portrait. */
export const buildRecognitionActivityPdf = (report: ReportDoc) =>
  compose(report, { figureColumns: 4, wideTableFontSize: 6.6 })

export const buildAlgorithmEvaluationPdf = (report: ReportDoc) =>
  compose(report, { figureColumns: 4, wideTableFontSize: 7 })

/** Eleven-column checkpoint table and eight key figures in two rows of four. */
export const buildCrowdOperationsPdf = (report: ReportDoc) =>
  compose(report, { figureColumns: 4, wideTableFontSize: 6.2 })

export const buildDailyBriefPdf = (report: ReportDoc) => compose(report, { figureColumns: 4, wideTableFontSize: 6.6 })

const BUILDERS: Record<ReportType, (report: ReportDoc) => Promise<jsPDF>> = {
  recognition: buildRecognitionActivityPdf,
  evaluation: buildAlgorithmEvaluationPdf,
  crowd: buildCrowdOperationsPdf,
  brief: buildDailyBriefPdf,
}

export function reportFileName(report: ReportDoc) {
  const date = report.generatedAt
  const pad = (value: number) => String(value).padStart(2, '0')
  return `hajj-identity-${report.slug}-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.pdf`
}

/** Builds the PDF for a prepared report and saves it. Returns the file name and page count. */
export async function exportReportPdf(report: ReportDoc) {
  const doc = await BUILDERS[report.type](report)
  const fileName = reportFileName(report)
  doc.save(fileName)
  return { fileName, pages: doc.getNumberOfPages() }
}
