import { AnimatePresence } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { AnimatedListItem } from '@/components/ui/animated-list'
import { VerdictBadge } from '@/components/shared/VerdictBadge'
import { dateLocale } from '@/i18n'
import { datasetLabel, identityName, percent } from '@/lib/format'
import { cn } from '@/lib/utils'
import { CorrectMark, FacePhoto, Ltr, Section } from './parts'
import type { SessionEntry } from './useIdentify'

interface SessionHistoryProps {
  entries: SessionEntry[]
  activeId: string | null
  disabled: boolean
  onOpen: (entry: SessionEntry) => void
}

const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' })

/** Results of this browser session, newest first. Kept in memory only. */
export function SessionHistory({ entries, activeId, disabled, onOpen }: SessionHistoryProps) {
  const { t } = useTranslation('identify')
  return (
    <Section
      eyebrow={t('history.eyebrow')}
      title={t('history.title')}
      aside={entries.length > 0 ? <span className="tabular font-mono">{entries.length}</span> : undefined}
      bodyClassName="p-0"
    >
      {entries.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">{t('history.empty')}</p>
      ) : (
        <div role="list" className="divide-y divide-border">
          <AnimatePresence initial={false}>
            {entries.map((entry) => {
              const { response } = entry
              const headline = response.results.find((item) => item.model === response.best_model) ?? response.results[0]
              if (!headline) return null
              const open = response.id === activeId
              return (
                <AnimatedListItem key={response.id}>
                  <div role="listitem">
                    <button
                      type="button"
                      disabled={disabled}
                      aria-current={open ? 'true' : undefined}
                      onClick={() => onOpen(entry)}
                      className={cn(
                        'relative grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 text-start outline-none transition-colors focus-visible:bg-accent/60 disabled:cursor-not-allowed disabled:opacity-60',
                        open ? 'bg-accent/50' : 'hover:bg-accent/30',
                      )}
                    >
                      {open && <span className="absolute inset-y-0 start-0 w-0.5 bg-primary" aria-hidden />}
                      <FacePhoto src={entry.probeSrc} alt={t('photo.probeAlt')} className="w-9" />
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">
                            {identityName(headline.identity, headline.display_name)}
                          </span>
                          {response.probe.source === 'held_out' && <CorrectMark correct={headline.correct} compact />}
                        </span>
                        <span className="tabular mt-0.5 block truncate font-mono text-[0.6875rem] text-muted-foreground">
                          {timeOf(response.timestamp)} · {datasetLabel(response.dataset)}
                        </span>
                      </span>
                      <span className="flex flex-col items-end gap-1">
                        <Ltr className="tabular font-mono text-xs">{percent(headline.confidence)}</Ltr>
                        <VerdictBadge verdict={headline.verdict} className="px-1.5 text-[0.6875rem]" />
                      </span>
                    </button>
                  </div>
                </AnimatedListItem>
              )
            })}
          </AnimatePresence>
        </div>
      )}
    </Section>
  )
}
