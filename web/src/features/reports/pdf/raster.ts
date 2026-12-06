// Arabic PDF export. jsPDF's built-in fonts cannot shape Arabic, so the Arabic PDF is an
// image of the rendered preview sheet: captured with html2canvas, sliced into A4 portrait
// pages (breaking between sections, blocks or table rows where possible) and numbered.
// The English PDF keeps the text builders in ./index.
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'
import { t } from '@/i18n'
import type { ReportDoc } from '../model'
import { reportFileName } from './index'

const A4 = { width: 210, height: 297 }
const MARGIN = { side: 12, top: 12, bottom: 18 }
const CONTENT_WIDTH = A4.width - MARGIN.side * 2
const CONTENT_HEIGHT = A4.height - MARGIN.top - MARGIN.bottom
/** A page ends at a natural break only when that keeps at least this share of the page filled */
const MIN_FILL = 0.55
/** Capture resolution: device pixels per CSS pixel */
const SCALE = 2

// ---------------------------------------------------------------------------
// Colours: html2canvas 1.4 cannot parse oklch(), oklab(), color-mix() and friends.
// The clone gets every colour property inlined as rgb(a), resolved by the browser.
// ---------------------------------------------------------------------------

const MODERN_COLOR = /\b(?:oklch|oklab|lab|lch|hwb|color-mix|color)\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/gi
const COLOR_PROPERTIES = [
  'color',
  'background-color',
  'background-image',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'text-decoration-color',
  'column-rule-color',
  'caret-color',
  'box-shadow',
  'text-shadow',
  'fill',
  'stroke',
  'stop-color',
  'flood-color',
  'lighting-color',
]

const colorCache = new Map<string, string>()
let probe: CanvasRenderingContext2D | null = null

/** Any CSS colour the browser understands, as rgb() / rgba() */
function toRgb(value: string) {
  const cached = colorCache.get(value)
  if (cached) return cached
  if (!probe) {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    probe = canvas.getContext('2d', { willReadFrequently: true })
  }
  let result = 'rgba(0, 0, 0, 0)'
  if (probe) {
    probe.clearRect(0, 0, 1, 1)
    probe.fillStyle = 'rgba(0, 0, 0, 0)'
    probe.fillStyle = value
    probe.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data
    result = a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`
  }
  colorCache.set(value, result)
  return result
}

const ARABIC_FACE = 'IBM Plex Sans Arabic'
const ARABIC_TEXT = /[؀-ۿ]/

/**
 * Inlines rgb colours on the clone, and makes sure Arabic text is drawn with the Arabic face:
 * html2canvas measures words from the layout but draws them itself, so a fallback font that
 * differs between the two leaves gaps between Arabic words.
 */
function prepareClone(root: Element, view: Window) {
  for (const node of [root, ...root.querySelectorAll('*')]) {
    // Elements of the cloned document belong to another window, so check the shape, not the class
    const element = node as Element & Partial<ElementCSSInlineStyle>
    if (!element.style) continue
    const computed = view.getComputedStyle(element)
    if (!element.closest('[dir="ltr"]') && ARABIC_TEXT.test(element.textContent ?? '')) {
      const family = computed.getPropertyValue('font-family')
      if (!family.includes(ARABIC_FACE)) element.style.setProperty('font-family', `'${ARABIC_FACE}', ${family}`)
    }
    for (const property of COLOR_PROPERTIES) {
      const value = computed.getPropertyValue(property)
      if (!value || !MODERN_COLOR.test(value)) continue
      MODERN_COLOR.lastIndex = 0
      const replaced =
        property === 'background-image' && /gradient\(/.test(value) ? 'none' : value.replace(MODERN_COLOR, toRgb)
      element.style.setProperty(property, replaced)
    }
    MODERN_COLOR.lastIndex = 0
  }
}

// ---------------------------------------------------------------------------
// Charts: html2canvas misdraws recharts SVGs (styles set by classes and CSS variables are
// lost, and bars drawn with a negative width on the mirrored axis land on the wrong side).
// Each SVG of the live sheet is rasterised by the browser itself, with its computed styles
// inlined, and the clone shows that picture instead.
// ---------------------------------------------------------------------------

const SVG_PROPERTIES = [
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-dasharray',
  'opacity',
  'visibility',
  'display',
  'color',
  'font-family',
  'font-size',
  'font-weight',
  'letter-spacing',
  'text-anchor',
  'dominant-baseline',
]
/** An SVG drawn as an image cannot use the page's web fonts: name installed faces as fallbacks */
const SYSTEM_FALLBACK = "'Segoe UI', Tahoma, Arial, sans-serif"

interface SvgSnapshot {
  src: string
  width: number
  height: number
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(t('reports:page.export.unknownError')))
    image.src = src
  })
}

async function snapshotSvg(svg: SVGSVGElement, scale: number): Promise<SvgSnapshot | null> {
  const rect = svg.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return null
  const copy = svg.cloneNode(true) as SVGSVGElement
  const live = [svg, ...svg.querySelectorAll('*')]
  const copied = [copy, ...copy.querySelectorAll('*')]
  live.forEach((element, index) => {
    const target = copied[index] as Element & Partial<ElementCSSInlineStyle>
    if (!target?.style) return
    const computed = getComputedStyle(element)
    for (const property of SVG_PROPERTIES) {
      let value = computed.getPropertyValue(property)
      if (!value) continue
      if (MODERN_COLOR.test(value)) value = value.replace(MODERN_COLOR, toRgb)
      MODERN_COLOR.lastIndex = 0
      if (property === 'font-family') value = `${value}, ${SYSTEM_FALLBACK}`
      target.style.setProperty(property, value)
    }
  })
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  copy.setAttribute('width', String(rect.width))
  copy.setAttribute('height', String(rect.height))
  copy.style.removeProperty('width')
  copy.style.removeProperty('height')
  const markup = new XMLSerializer().serializeToString(copy)
  const image = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`)
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(rect.width * scale)
  canvas.height = Math.ceil(rect.height * scale)
  const context = canvas.getContext('2d')
  if (!context) return null
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return { src: canvas.toDataURL('image/png'), width: rect.width, height: rect.height }
}

/** One entry per SVG of the sheet, in document order (null when it is not drawn) */
async function snapshotSvgs(sheet: HTMLElement, scale: number) {
  const result: (SvgSnapshot | null)[] = []
  for (const svg of sheet.querySelectorAll('svg')) {
    result.push(await snapshotSvg(svg, scale).catch(() => null))
  }
  return result
}

function swapSvgs(clone: HTMLElement, snapshots: (SvgSnapshot | null)[]) {
  const svgs = [...clone.querySelectorAll('svg')]
  svgs.forEach((svg, index) => {
    const snapshot = snapshots[index]
    if (!snapshot) return
    const image = svg.ownerDocument.createElement('img')
    image.src = snapshot.src
    image.alt = ''
    image.style.display = 'block'
    image.style.width = `${snapshot.width}px`
    image.style.height = `${snapshot.height}px`
    image.style.maxWidth = 'none'
    svg.replaceWith(image)
  })
}

// ---------------------------------------------------------------------------
// Page breaks
// ---------------------------------------------------------------------------

/** Vertical offsets (CSS px from the top of the sheet) where a page may end without cutting a row */
function breakPoints(sheet: HTMLElement) {
  const top = sheet.getBoundingClientRect().top
  const selectors = [
    '[data-pdf-section]',
    '[data-pdf-section] > div > *',
    'figure',
    'p',
    'dl > div',
    'tr',
  ].join(', ')
  const points = new Set<number>()
  for (const element of sheet.querySelectorAll(selectors)) {
    const rect = element.getBoundingClientRect()
    if (rect.height === 0) continue
    points.add(Math.round(rect.top - top))
    if (element.matches('[data-pdf-section]')) points.add(Math.round(rect.bottom - top))
  }
  return [...points].sort((a, b) => a - b)
}

function slices(totalHeight: number, pageHeight: number, points: number[]) {
  const ranges: [number, number][] = []
  let start = 0
  while (start < totalHeight - 1) {
    const limit = start + pageHeight
    if (limit >= totalHeight) {
      ranges.push([start, totalHeight])
      break
    }
    const natural = points.filter((point) => point > start + pageHeight * MIN_FILL && point <= limit).pop()
    const end = natural ?? limit
    ranges.push([start, end])
    start = end
  }
  return ranges
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

export function arabicFileName(report: ReportDoc) {
  return reportFileName(report).replace(/\.pdf$/, '-ar.pdf')
}

/** Captures the preview sheet on the page and saves it as an image PDF. Returns the file name and page count. */
export async function exportPreviewPdf(report: ReportDoc) {
  const sheet = document.querySelector<HTMLElement>('[data-report-sheet]')
  if (!sheet) throw new Error(t('reports:page.export.noSheet'))

  await document.fonts.ready
  const sheetHeight = sheet.getBoundingClientRect().height
  const points = breakPoints(sheet)
  const background = toRgb(getComputedStyle(sheet).backgroundColor || '#ffffff')
  const charts = await snapshotSvgs(sheet, SCALE)

  const canvas = await html2canvas(sheet, {
    scale: SCALE,
    backgroundColor: background,
    useCORS: true,
    logging: false,
    // The full sheet, not only the part inside the viewport
    height: sheet.scrollHeight,
    windowHeight: Math.max(window.innerHeight, sheet.scrollHeight),
    onclone: (clonedDocument) => {
      const clone = clonedDocument.querySelector<HTMLElement>('[data-report-sheet]')
      const view = clonedDocument.defaultView
      if (!clone || !view) return
      swapSvgs(clone, charts)
      prepareClone(clone, view)
    },
  })

  const ratio = canvas.height / sheetHeight
  const pxPerMm = canvas.width / CONTENT_WIDTH
  const pageHeight = Math.floor(CONTENT_HEIGHT * pxPerMm)
  const ranges = slices(
    canvas.height,
    pageHeight,
    points.map((point) => Math.round(point * ratio)),
  )

  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
  doc.setProperties({ title: report.title, subject: report.summary })
  const page = document.createElement('canvas')
  page.width = canvas.width
  const context = page.getContext('2d')
  if (!context) throw new Error(t('reports:page.export.unknownError'))

  ranges.forEach(([start, end], index) => {
    const height = end - start
    page.height = height
    context.fillStyle = background
    context.fillRect(0, 0, page.width, height)
    context.drawImage(canvas, 0, start, canvas.width, height, 0, 0, canvas.width, height)
    if (index > 0) doc.addPage()
    doc.addImage(page.toDataURL('image/png'), 'PNG', MARGIN.side, MARGIN.top, CONTENT_WIDTH, height / pxPerMm, undefined, 'FAST')
  })

  // Page numbers in Latin digits
  const pages = doc.getNumberOfPages()
  for (let number = 1; number <= pages; number++) {
    doc.setPage(number)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(95, 103, 95)
    doc.text(`${number} / ${pages}`, A4.width / 2, A4.height - 9, { align: 'center' })
  }

  const fileName = arabicFileName(report)
  doc.save(fileName)
  return { fileName, pages }
}
