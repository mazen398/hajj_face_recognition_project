import type { ReactNode } from 'react'
import { t } from '@/i18n'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { cn } from '@/lib/utils'

interface PageHeaderProps {
  /** Small mono label above the title, e.g. "Recognition" or "Proof of concept" */
  eyebrow: string
  title: string
  description?: string
  /** Controls shown on the right (selectors, buttons) */
  actions?: ReactNode
  className?: string
}

/** Standard page top: every page starts with this, then its content in <PageBody>. */
export function PageHeader({ eyebrow, title, description, actions, className }: PageHeaderProps) {
  return (
    <header className={cn('border-b border-border px-5 pt-5 pb-5 md:px-8', className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <SidebarTrigger className="-ms-1.5 size-7 text-muted-foreground" />
            <p className="eyebrow">{eyebrow}</p>
          </div>
          <h1 className="mt-1.5 font-display text-[1.75rem] leading-tight font-medium tracking-tight text-balance">
            {title}
          </h1>
          {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}

export function PageBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('px-5 py-6 md:px-8', className)}>{children}</div>
}

/** Marks a section whose numbers are simulated, so nobody mistakes it for live data. */
export function DemoDataNote({ children }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-sm border border-dashed border-brass/60 px-2 py-0.5 font-mono text-[0.6875rem] uppercase tracking-wider text-brass">
      {children ?? t('common:demo.simulated')}
    </span>
  )
}
