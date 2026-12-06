// The preview: one report laid out like a printed A4 page on the paper background.
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { DemoDataNote } from '@/components/shared/PageHeader'
import { brand } from '@/lib/brand'
import { dateTime } from '../data/text'
import type { ReportDoc } from '../model'
import { BlockView } from './blocks'

/** Pine band shared by the report and by its loading, empty and error states. Mirrors the PDF header. */
function SheetBand({ generated }: { generated?: string }) {
  const { t } = useTranslation('reports')
  return (
    <div className="flex items-center gap-4 bg-primary px-6 py-4 text-primary-foreground 2xl:px-10">
      {brand.logoSrc ? (
        <img
          src={brand.logoSrc}
          alt={t('sheet.logoAlt', { name: brand.name })}
          className="size-12 shrink-0 object-contain"
        />
      ) : (
        <div
          className="flex size-12 shrink-0 items-center justify-center border border-primary-foreground/70 font-mono text-[0.625rem] uppercase tracking-wider"
          aria-label={t('sheet.logoSlot')}
        >
          {t('common:brand.logoPlaceholder')}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-primary-foreground/80">
          {brand.organisation}
        </p>
        <p className="font-display text-xl leading-tight font-medium">{brand.name}</p>
      </div>
      {generated && (
        <div className="hidden text-end sm:block">
          <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-primary-foreground/80">
            {t('sheet.generated')}
          </p>
          <p className="tabular text-sm">{generated}</p>
        </div>
      )}
    </div>
  )
}

/** A4-proportioned frame. `children` is the page content under the band. */
export function SheetFrame({
  generated,
  exportable = false,
  children,
}: {
  generated?: string
  /** Marks the finished report sheet, which the Arabic PDF export captures as an image */
  exportable?: boolean
  children: ReactNode
}) {
  return (
    <article
      className="mx-auto flex min-h-[62rem] w-full max-w-[52rem] flex-col border border-border bg-card"
      data-report-sheet={exportable ? '' : undefined}
    >
      <div data-pdf-section="">
        <SheetBand generated={generated} />
      </div>
      <div className="flex flex-1 flex-col px-6 py-8 2xl:px-10">{children}</div>
    </article>
  )
}

export function ReportSheet({ report }: { report: ReportDoc }) {
  const { t } = useTranslation('reports')
  const simulated = report.sections.some((section) => section.simulated)
  const allSimulated = report.sections.every((section) => section.simulated)
  return (
    <SheetFrame generated={dateTime(report.generatedAt)} exportable>
      <header className="border-b border-border pb-5" data-pdf-section="">
        <h2 className="font-display text-[2rem] leading-tight font-medium tracking-tight">{report.title}</h2>
        <p className="mt-1.5 max-w-[68ch] text-sm text-muted-foreground">{report.summary}</p>
        <dl className="mt-4 grid gap-x-8 gap-y-1 font-mono text-xs sm:grid-cols-[max-content_1fr]">
          {report.filters.map((filter) => (
            <div key={filter.label} className="contents">
              <dt className="uppercase tracking-wider text-muted-foreground">{filter.label}</dt>
              <dd>{filter.value}</dd>
            </div>
          ))}
        </dl>
        {simulated && (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-brass">
            <DemoDataNote />
            {allSimulated ? t('sheet.allSimulated') : t('sheet.partSimulated')}
          </p>
        )}
      </header>

      <div className="flex-1 space-y-9 pt-7">
        {report.sections.map((section) => (
          <section key={section.title} aria-label={section.title} data-pdf-section="">
            <div className="mb-4 flex items-end justify-between gap-3 border-b border-border pb-1.5">
              <h3 className="font-display text-lg leading-tight font-medium text-primary">{section.title}</h3>
              {section.simulated && <DemoDataNote />}
            </div>
            <div className="space-y-4">
              {section.blocks.map((block, index) => (
                <BlockView key={index} block={block} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <footer
        className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 font-mono text-[0.6875rem] text-muted-foreground"
        data-pdf-section=""
      >
        <span>{t('sheet.generatedBy', { name: brand.name })}</span>
        <span>{t('sheet.previewNote')}</span>
      </footer>
    </SheetFrame>
  )
}
