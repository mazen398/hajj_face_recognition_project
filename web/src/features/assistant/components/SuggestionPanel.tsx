import { useTranslation } from 'react-i18next'
import { ArrowRight } from 'lucide-react'
import { DemoDataNote } from '@/components/shared/PageHeader'
import { cn } from '@/lib/utils'
import { SUGGESTIONS } from '../suggestions'

interface SuggestionPanelProps {
  /** "start": three columns on the empty screen. "side": one compact column beside the transcript. */
  layout: 'start' | 'side'
  disabled: boolean
  onAsk: (question: string) => void
}

/** Suggested questions grouped by topic. Every one is covered by a scripted intent. */
export function SuggestionPanel({ layout, disabled, onAsk }: SuggestionPanelProps) {
  const { t } = useTranslation('assistant')
  const start = layout === 'start'
  return (
    <div className={cn(start ? 'grid gap-x-8 gap-y-8 md:grid-cols-3' : 'space-y-6')}>
      {SUGGESTIONS.map((group) => {
        const title = t(`suggestions.${group.id}.title`)
        return (
          <section key={group.id} aria-label={t('suggestions.groupLabel', { title })} className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-foreground/70 pb-2">
              <h3 className={cn('font-display font-medium', start ? 'text-lg' : 'text-base')}>{title}</h3>
              {group.simulated && <DemoDataNote>{t('transcript.simulated')}</DemoDataNote>}
            </div>
            {start && <p className="mt-2 text-xs text-muted-foreground">{t(`suggestions.${group.id}.note`)}</p>}
            <ul className={cn('divide-y divide-border', start ? 'mt-2' : 'mt-1')}>
              {group.questions.map((key) => {
                const question = t(`questions.${key}`)
                return (
                  <li key={key}>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onAsk(question)}
                      className={cn(
                        'group flex w-full items-baseline justify-between gap-3 rounded-sm text-start leading-snug outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50',
                        start ? 'py-2.5 text-sm' : 'py-2 text-[0.8125rem]',
                      )}
                    >
                      <span>{question}</span>
                      <ArrowRight
                        aria-hidden
                        className="rtl-flip size-3.5 shrink-0 translate-y-0.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary motion-reduce:transition-none rtl:group-hover:-translate-x-0.5"
                      />
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
