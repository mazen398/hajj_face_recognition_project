import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, RefreshCw, ScanFace, UserRound } from 'lucide-react'
import { VerdictBadge } from '@/components/shared/VerdictBadge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { useRecognitionLog } from '@/hooks/use-platform'
import { t as translate } from '@/i18n'
import { ApiError } from '@/lib/api'
import { MODEL_LABELS, datasetLabel, formatDateTime, identityName, percent } from '@/lib/format'
import type { LogEntry } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Panel } from './control-shared'

const REFRESH_MS = 5000

/** Error text in the current language: by status where known, otherwise the server's own message. */
function errorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 0) return translate('common:errors.unreachable')
    if (error.status === 503) return translate('control:recognitions.error.preparing')
  }
  return error instanceof Error ? error.message : translate('control:recognitions.error.noAnswer')
}

function EntryRow({ entry }: { entry: LogEntry }) {
  const { t } = useTranslation('control')
  const thumbnail = entry.probe_thumbnail ?? entry.probe_url
  const name = identityName(entry.identity, entry.display_name)
  return (
    <li className="flex items-center gap-3 border-b border-border px-4 py-2.5 last:border-b-0">
      <div className="size-10 shrink-0 overflow-hidden rounded-sm border border-border bg-muted">
        {thumbnail ? (
          <img src={thumbnail} alt={t('recognitions.probeAlt', { name })} loading="lazy" className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground" role="img" aria-label={t('recognitions.noThumbnail')}>
            <UserRound className="size-4" aria-hidden />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          <bdi>{name}</bdi>
        </p>
        <p className="truncate font-mono text-[0.6875rem] text-muted-foreground">
          <time dateTime={entry.timestamp} className="tabular">
            {formatDateTime(entry.timestamp)}
          </time>{' '}
          · <bdi dir="ltr">{MODEL_LABELS[entry.model]}</bdi> · {datasetLabel(entry.dataset)}
        </p>
      </div>
      <p className="shrink-0 text-end font-mono text-sm tabular" title={t('recognitions.confidenceTitle')}>
        {percent(entry.confidence)}
      </p>
      <VerdictBadge verdict={entry.verdict} className="shrink-0" />
    </li>
  )
}

/** The one REAL panel on this page: the platform's own recognition log. */
export function RecognitionsPanel() {
  const { t } = useTranslation('control')
  // Polls while the tab is visible (react-query pauses interval refetches in a hidden tab).
  const { data, isPending, isError, error, refetch, isFetching } = useRecognitionLog(30, { refetchInterval: REFRESH_MS })

  const entries = data?.items ?? []

  return (
    <Panel
      eyebrow={t('recognitions.eyebrow')}
      title={t('recognitions.title')}
      description={t('recognitions.description')}
      className="border-t-2 border-t-primary"
      contentClassName="p-0"
      action={
        <span className="flex items-center gap-1.5 font-mono text-[0.6875rem] text-muted-foreground">
          <RefreshCw className={cn('size-3', isFetching && 'motion-safe:animate-spin')} aria-hidden />
          {data ? t('recognitions.logged', { count: data.total }) : isError ? t('recognitions.unavailable') : t('recognitions.loading')}
        </span>
      }
    >
      {isPending ? (
        <div className="space-y-3 p-4" aria-busy="true" aria-label={t('recognitions.loadingLabel')}>
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-sm" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="h-3 w-3/5" />
              </div>
              <Skeleton className="h-5 w-20 rounded-sm" />
            </div>
          ))}
        </div>
      ) : isError && !data ? (
        <div className="px-4 py-10 text-center">
          <p className="text-sm font-medium text-no-match">{t('recognitions.error.title')}</p>
          <p className="mt-1 text-xs text-muted-foreground">{errorMessage(error)}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void refetch()} disabled={isFetching}>
            <RefreshCw className={cn('size-3.5', isFetching && 'motion-safe:animate-spin')} aria-hidden />
            {isFetching ? t('recognitions.retrying') : t('recognitions.retry')}
          </Button>
        </div>
      ) : entries.length === 0 ? (
        <div className="flex flex-col items-center px-4 py-10 text-center">
          <ScanFace className="size-6 text-muted-foreground" aria-hidden />
          <p className="mt-2 text-sm font-medium">{t('recognitions.empty.title')}</p>
          <p className="mt-1 max-w-xs text-xs text-muted-foreground">{t('recognitions.empty.body')}</p>
          <Button asChild size="sm" className="mt-3">
            <Link to="/">
              {t('recognitions.empty.action')}
              <ArrowRight className="size-3.5 rtl-flip" aria-hidden />
            </Link>
          </Button>
        </div>
      ) : (
        <ScrollArea className="h-[26rem] [&_[data-slot=scroll-area-viewport]>div]:!block">
          {isError && (
            <p role="status" className="border-b border-border bg-no-match/10 px-4 py-2 text-xs text-no-match">
              {t('recognitions.stale')}
            </p>
          )}
          <ul>
            {entries.map((entry) => (
              <EntryRow key={`${entry.id}-${entry.model}`} entry={entry} />
            ))}
          </ul>
        </ScrollArea>
      )}
    </Panel>
  )
}
