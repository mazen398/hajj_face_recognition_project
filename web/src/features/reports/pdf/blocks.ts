// Draws the report blocks (section headings, key figures, bars, tables, paragraphs) into the PDF.
import autoTable from 'jspdf-autotable'
import { ascii } from '../data/text'
import { cellText, cellTone, type Block, type Figure, type Section } from '../model'
import { COLOR, CONTENT_WIDTH, PAGE, SIMULATED_LABEL, TONE_COLOR, ensureSpace, type PdfContext } from './layout'

export interface BlockOptions {
  /** Key figures per row */
  figureColumns: number
  /** Body font size for tables with nine or more columns */
  wideTableFontSize: number
}

const LEFT = PAGE.margin
const RIGHT = PAGE.width - PAGE.margin

function drawSectionHeading(context: PdfContext, section: Section) {
  const { doc } = context
  // Keep the heading together with the start of its content
  ensureSpace(context, 30)
  doc.setFont('times', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(...COLOR.pine)
  doc.text(ascii(section.title), LEFT, context.y)

  if (section.simulated) {
    doc.setFont('courier', 'normal')
    doc.setFontSize(7)
    const label = SIMULATED_LABEL.toUpperCase()
    const width = doc.getTextWidth(label) + 4
    doc.setDrawColor(...COLOR.brass)
    doc.setLineWidth(0.2)
    doc.setLineDashPattern([0.8, 0.6], 0)
    doc.rect(RIGHT - width, context.y - 3.6, width, 4.8, 'S')
    doc.setLineDashPattern([], 0)
    doc.setTextColor(...COLOR.brass)
    doc.text(label, RIGHT - width / 2, context.y - 0.3, { align: 'center' })
  }

  doc.setDrawColor(...COLOR.hairline)
  doc.setLineWidth(0.2)
  doc.line(LEFT, context.y + 2.2, RIGHT, context.y + 2.2)
  context.y += 8.5
}

function drawSubtitle(context: PdfContext, title: string) {
  const { doc } = context
  doc.setFont('courier', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(...COLOR.muted)
  doc.text(ascii(title).toUpperCase(), LEFT, context.y, { charSpace: 0.25 })
  context.y += 4.5
}

function drawFigures(context: PdfContext, items: Figure[], columns: number) {
  const { doc } = context
  const perRow = Math.min(columns, items.length)
  const gap = 3
  const width = (CONTENT_WIDTH - gap * (perRow - 1)) / perRow
  const height = 21

  for (let start = 0; start < items.length; start += perRow) {
    ensureSpace(context, height + 2)
    items.slice(start, start + perRow).forEach((figure, index) => {
      const x = LEFT + index * (width + gap)
      doc.setDrawColor(...COLOR.hairline)
      doc.setLineWidth(0.2)
      doc.rect(x, context.y, width, height, 'S')

      doc.setFont('courier', 'normal')
      doc.setFontSize(6.5)
      doc.setTextColor(...COLOR.muted)
      doc.text(ascii(figure.label).toUpperCase(), x + 3, context.y + 5, { charSpace: 0.2 })

      doc.setFont('times', 'normal')
      doc.setTextColor(...COLOR.ink)
      let size = 15
      doc.setFontSize(size)
      const value = ascii(figure.value)
      while (size > 9 && doc.getTextWidth(value) > width - 6) {
        size -= 1
        doc.setFontSize(size)
      }
      doc.text(value, x + 3, context.y + 11.8)

      if (figure.note) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(6.5)
        doc.setTextColor(...COLOR.muted)
        const lines = (doc.splitTextToSize(ascii(figure.note), width - 6) as string[]).slice(0, 2)
        doc.text(lines, x + 3, context.y + 15.6, { lineHeightFactor: 1.2 })
      }
    })
    context.y += height + gap
  }
  context.y += 2
}

function drawParagraph(context: PdfContext, text: string, muted: boolean) {
  const { doc } = context
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(muted ? 8 : 9.5)
  const lineHeight = muted ? 3.7 : 4.4
  const lines = doc.splitTextToSize(ascii(text), CONTENT_WIDTH) as string[]
  ensureSpace(context, lines.length * lineHeight + 2)
  doc.setTextColor(...(muted ? COLOR.muted : COLOR.ink))
  doc.text(lines, LEFT, context.y, { lineHeightFactor: lineHeight / ((muted ? 8 : 9.5) * 0.3528) })
  context.y += lines.length * lineHeight + 2.5
}

function drawBarRows(context: PdfContext, block: Extract<Block, { kind: 'bars' }>) {
  const { doc } = context
  const row = 6.4
  ensureSpace(context, block.items.length * row + 12)
  if (block.title) drawSubtitle(context, block.title)
  const labelWidth = 40
  const valueWidth = 46
  const trackX = LEFT + labelWidth
  const trackWidth = CONTENT_WIDTH - labelWidth - valueWidth

  for (const item of block.items) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...COLOR.ink)
    doc.text(ascii(item.label), LEFT, context.y + 3.2)
    doc.setFillColor(...COLOR.track)
    doc.rect(trackX, context.y, trackWidth, 4.2, 'F')
    const filled = block.max > 0 ? Math.max(0, Math.min(1, item.value / block.max)) * trackWidth : 0
    if (filled > 0) {
      doc.setFillColor(...(item.tone ? TONE_COLOR[item.tone] : COLOR.pine))
      doc.rect(trackX, context.y, filled, 4.2, 'F')
    }
    doc.text(ascii(item.display), RIGHT, context.y + 3.2, { align: 'right' })
    context.y += row
  }
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(...COLOR.muted)
  doc.text(`Bar length: ${ascii(block.unit)}.`, LEFT, context.y + 2)
  context.y += 7
}

function drawBarColumns(context: PdfContext, block: Extract<Block, { kind: 'bars' }>) {
  const { doc } = context
  const chart = 30
  ensureSpace(context, chart + 20)
  if (block.title) drawSubtitle(context, block.title)
  const slot = CONTENT_WIDTH / block.items.length
  const base = context.y + chart

  block.items.forEach((item, index) => {
    const height = block.max > 0 ? Math.max(0.3, (item.value / block.max) * chart) : 0.3
    doc.setFillColor(...(item.tone ? TONE_COLOR[item.tone] : COLOR.pine))
    doc.rect(LEFT + index * slot + slot * 0.15, base - height, slot * 0.7, height, 'F')
    doc.setFont('courier', 'normal')
    doc.setFontSize(6)
    doc.setTextColor(...COLOR.muted)
    doc.text(ascii(item.label), LEFT + index * slot + slot / 2, base + 3, { align: 'center' })
  })
  doc.setDrawColor(...COLOR.hairline)
  doc.setLineWidth(0.2)
  doc.line(LEFT, base, RIGHT, base)

  const peak = block.items.reduce((best, item) => (item.value > best.value ? item : best), block.items[0])
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.text(`Bar height: ${ascii(block.unit)}. Tallest bar: ${ascii(peak.display)} at ${ascii(peak.label)}.`, LEFT, base + 7.5)
  context.y = base + 12
}

function drawTable(context: PdfContext, block: Extract<Block, { kind: 'table' }>, options: BlockOptions) {
  const { doc } = context
  ensureSpace(context, 22)
  if (block.title) drawSubtitle(context, block.title)
  if (block.rows.length === 0) {
    drawParagraph(context, block.emptyText, true)
    return
  }

  const wide = block.columns.length >= 9
  const fontSize = wide ? options.wideTableFontSize : 8
  autoTable(doc, {
    startY: context.y,
    margin: { left: LEFT, right: PAGE.margin, top: PAGE.top, bottom: PAGE.height - PAGE.bottom },
    theme: 'plain',
    head: [block.columns.map((column) => ascii(column.header))],
    body: block.rows.map((row) => row.map((cell) => ascii(cellText(cell)))),
    rowPageBreak: 'avoid',
    styles: {
      font: 'helvetica',
      fontSize,
      textColor: COLOR.ink,
      cellPadding: { top: 1.5, bottom: 1.5, left: wide ? 1.3 : 2, right: wide ? 1.3 : 2 },
      lineColor: COLOR.hairline,
      overflow: 'linebreak',
      valign: 'middle',
    },
    headStyles: { fillColor: COLOR.pine, textColor: COLOR.paper, fontStyle: 'bold', fontSize: fontSize - 0.5 },
    bodyStyles: { lineWidth: { bottom: 0.15 } },
    columnStyles: Object.fromEntries(
      block.columns.map((column, index) => [
        index,
        { halign: column.align ?? 'left', font: column.mono ? 'courier' : 'helvetica' },
      ]),
    ),
    didParseCell: (data) => {
      const column = block.columns[data.column.index]
      if (data.section === 'head') {
        data.cell.styles.halign = column?.align ?? 'left'
        data.cell.styles.font = 'helvetica'
        return
      }
      const cell = block.rows[data.row.index]?.[data.column.index]
      const tone = cell === undefined ? undefined : cellTone(cell)
      if (tone) data.cell.styles.textColor = TONE_COLOR[tone]
    },
  })
  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? context.y
  context.y = finalY + 6
}

export function drawSection(context: PdfContext, section: Section, options: BlockOptions) {
  drawSectionHeading(context, section)
  for (const block of section.blocks) {
    if (block.kind === 'figures') drawFigures(context, block.items, options.figureColumns)
    else if (block.kind === 'paragraph') drawParagraph(context, block.text, block.tone === 'muted')
    else if (block.kind === 'table') drawTable(context, block, options)
    else if (block.layout === 'rows') drawBarRows(context, block)
    else drawBarColumns(context, block)
  }
  context.y += 4
}
