// Page furniture shared by every PDF report: palette, header band, running header, footer.
import type { jsPDF } from 'jspdf'
import { brand } from '@/lib/brand'
import { ascii, dateTime } from '../data/text'
import type { ReportDoc, Tone } from '../model'

export type Rgb = [number, number, number]

export const COLOR = {
  pine: [14, 79, 58] as Rgb, // #0e4f3a
  paper: [246, 243, 236] as Rgb, // #f6f3ec
  ink: [23, 33, 28] as Rgb, // #17211c
  hairline: [221, 214, 198] as Rgb, // #ddd6c6
  muted: [95, 103, 95] as Rgb, // #5f675f
  brass: [169, 121, 43] as Rgb, // #a9792b
  review: [183, 121, 31] as Rgb, // #b7791f
  noMatch: [166, 58, 43] as Rgb, // #a63a2b
  track: [236, 231, 219] as Rgb, // #ece7db
}

export const TONE_COLOR: Record<Tone, Rgb> = {
  match: COLOR.pine,
  review: COLOR.review,
  no_match: COLOR.noMatch,
  muted: COLOR.muted,
  brass: COLOR.brass,
}

export const PAGE = {
  width: 210,
  height: 297,
  margin: 16,
  /** First line of content on continuation pages */
  top: 21,
  /** Content must end above this line (footer below) */
  bottom: 279,
}
export const CONTENT_WIDTH = PAGE.width - PAGE.margin * 2
export const SIMULATED_LABEL = 'Simulated data'

export interface PdfContext {
  doc: jsPDF
  report: ReportDoc
  /** Current vertical position, mm */
  y: number
}

export function ensureSpace(context: PdfContext, height: number) {
  if (context.y + height > PAGE.bottom) {
    context.doc.addPage()
    context.y = PAGE.top
  }
}

/** Loads the brand logo as a PNG data URL. Resolves null when it cannot be read. */
function loadLogo(source: string): Promise<string | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => {
      try {
        const size = 256
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const scale = Math.min(size / image.width, size / image.height)
        const width = image.width * scale
        const height = image.height * scale
        canvas.getContext('2d')?.drawImage(image, (size - width) / 2, (size - height) / 2, width, height)
        resolve(canvas.toDataURL('image/png'))
      } catch {
        resolve(null)
      }
    }
    image.onerror = () => resolve(null)
    image.src = source
  })
}

/** Header band on page 1: logo box, organisation, product name, generated time, then title and filters. */
export async function drawReportHeader(context: PdfContext) {
  const { doc, report } = context
  const band = 30
  doc.setFillColor(...COLOR.pine)
  doc.rect(0, 0, PAGE.width, band, 'F')

  const box = { x: PAGE.margin, y: 7, size: 16 }
  const logo = brand.logoSrc ? await loadLogo(brand.logoSrc) : null
  if (logo) {
    doc.addImage(logo, 'PNG', box.x, box.y, box.size, box.size)
  } else {
    // Reserved logo slot
    doc.setDrawColor(...COLOR.paper)
    doc.setLineWidth(0.25)
    doc.rect(box.x, box.y, box.size, box.size, 'S')
    doc.setFont('courier', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...COLOR.paper)
    doc.text('Logo', box.x + box.size / 2, box.y + box.size / 2 + 1, { align: 'center' })
  }

  const textX = box.x + box.size + 5
  doc.setTextColor(...COLOR.paper)
  doc.setFont('courier', 'normal')
  doc.setFontSize(7.5)
  doc.text(ascii(brand.organisation).toUpperCase(), textX, 13.5, { charSpace: 0.3 })
  doc.setFont('times', 'bold')
  doc.setFontSize(16)
  doc.text(ascii(brand.name), textX, 20.5)

  const right = PAGE.width - PAGE.margin
  doc.setFont('courier', 'normal')
  doc.setFontSize(7.5)
  doc.text('GENERATED', right, 13.5, { align: 'right', charSpace: 0.3 })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text(dateTime(report.generatedAt), right, 19.5, { align: 'right' })

  let y = band + 13
  doc.setTextColor(...COLOR.ink)
  doc.setFont('times', 'bold')
  doc.setFontSize(21)
  doc.text(ascii(report.title), PAGE.margin, y)
  y += 6.5

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(...COLOR.muted)
  const summary = doc.splitTextToSize(ascii(report.summary), CONTENT_WIDTH) as string[]
  doc.text(summary, PAGE.margin, y)
  y += summary.length * 4.4 + 2.5

  doc.setFont('courier', 'normal')
  doc.setFontSize(8)
  for (const filter of report.filters) {
    doc.setTextColor(...COLOR.muted)
    const label = `${ascii(filter.label).toUpperCase()}  `
    doc.text(label, PAGE.margin, y)
    doc.setTextColor(...COLOR.ink)
    doc.text(ascii(filter.value), PAGE.margin + doc.getTextWidth(label), y)
    y += 4.2
  }

  if (report.sections.some((section) => section.simulated)) {
    const all = report.sections.every((section) => section.simulated)
    doc.setTextColor(...COLOR.brass)
    doc.text(
      all
        ? `${SIMULATED_LABEL}: nothing in this report comes from a live system.`
        : `Sections marked "${SIMULATED_LABEL}" do not come from a live system.`,
      PAGE.margin,
      y,
    )
    y += 4.2
  }

  y += 1
  doc.setDrawColor(...COLOR.hairline)
  doc.setLineWidth(0.2)
  doc.line(PAGE.margin, y, PAGE.width - PAGE.margin, y)
  context.y = y + 8
}

/** Call once after all content: running header on pages 2+, footer with "Page X of Y" on every page. */
export function drawPageFurniture({ doc, report }: PdfContext) {
  const pages = doc.getNumberOfPages()
  const left = PAGE.margin
  const right = PAGE.width - PAGE.margin
  const simulated = report.sections.some((section) => section.simulated)

  for (let page = 1; page <= pages; page++) {
    doc.setPage(page)
    doc.setDrawColor(...COLOR.hairline)
    doc.setLineWidth(0.2)
    doc.setFont('courier', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(...COLOR.muted)

    if (page > 1) {
      doc.text(ascii(brand.name), left, 11)
      doc.text(ascii(report.title), right, 11, { align: 'right' })
      doc.line(left, 13.5, right, 13.5)
    }

    doc.line(left, PAGE.height - 13, right, PAGE.height - 13)
    doc.text(`Generated by ${ascii(brand.name)}`, left, PAGE.height - 8.5)
    doc.text(`Page ${page} of ${pages}`, right, PAGE.height - 8.5, { align: 'right' })
    if (simulated) {
      doc.setTextColor(...COLOR.brass)
      doc.text(`Contains ${SIMULATED_LABEL.toLowerCase()}`, PAGE.width / 2, PAGE.height - 8.5, { align: 'center' })
    }
  }
}
