import { useTranslation } from 'react-i18next'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { VerdictBadge } from '@/components/shared/VerdictBadge'
import { MODEL_LABELS, RAW_METRIC_LABELS, formatMs, formatRaw, identityName, percent } from '@/lib/format'
import type { ModelId, RecognitionResponse } from '@/lib/types'
import { cn } from '@/lib/utils'
import { CorrectMark, Ltr, Section } from './parts'

interface ModelComparisonProps {
  response: RecognitionResponse
  shownModel: ModelId
  onShow: (model: ModelId) => void
}

/** One row per algorithm that ran. Selecting a row switches the detail sections below. */
export function ModelComparison({ response, shownModel, onShow }: ModelComparisonProps) {
  const { t } = useTranslation('identify')
  const heldOut = response.probe.source === 'held_out'
  return (
    <Section
      eyebrow={t('comparison.eyebrow')}
      title={t('comparison.title')}
      aside={<span>{t('comparison.aside')}</span>}
      bodyClassName="p-0"
    >
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="eyebrow h-9 ps-4 text-start">{t('common:model.picker')}</TableHead>
            <TableHead className="eyebrow h-9 text-start">{t('comparison.columns.identity')}</TableHead>
            <TableHead className="eyebrow h-9 text-end">{t('comparison.columns.confidence')}</TableHead>
            <TableHead className="eyebrow h-9 text-start">{t('comparison.columns.verdict')}</TableHead>
            <TableHead className="eyebrow h-9 text-end">{t('comparison.columns.raw')}</TableHead>
            <TableHead className="eyebrow hidden h-9 text-end @4xl:table-cell">{t('comparison.columns.time')}</TableHead>
            <TableHead className="eyebrow h-9 text-end">{t('comparison.columns.accuracy')}</TableHead>
            {heldOut && <TableHead className="eyebrow h-9 pe-4 text-end">{t('comparison.columns.check')}</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {response.results.map((result) => {
            const shown = result.model === shownModel
            const headline = result.model === response.best_model
            return (
              <TableRow
                key={result.model}
                data-state={shown ? 'selected' : undefined}
                onClick={() => onShow(result.model)}
                className={cn('cursor-pointer', shown && 'bg-accent/50 hover:bg-accent/50')}
              >
                <TableCell className="relative py-2.5 ps-4">
                  {shown && <span className="absolute inset-y-0 start-0 w-0.5 bg-primary" aria-hidden />}
                  <button
                    type="button"
                    aria-pressed={shown}
                    onClick={(event) => {
                      event.stopPropagation()
                      onShow(result.model)
                    }}
                    className="rounded-sm text-start text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <Ltr>{MODEL_LABELS[result.model]}</Ltr>
                    <span className="sr-only">{t('comparison.showDetails')}</span>
                  </button>
                  {headline && (
                    <span className="ms-2 rounded-sm border border-brass/50 px-1.5 py-px font-mono text-[0.625rem] tracking-wider text-brass uppercase">
                      {t('comparison.headline')}
                    </span>
                  )}
                  <span className="tabular mt-0.5 block font-mono text-[0.6875rem] text-muted-foreground @4xl:hidden">
                    {t('comparison.answeredIn', { time: formatMs(result.duration_ms) })}
                  </span>
                </TableCell>
                <TableCell className="py-2.5">{identityName(result.identity, result.display_name)}</TableCell>
                <TableCell className="tabular py-2.5 text-end font-mono">
                  <Ltr>{percent(result.confidence)}</Ltr>
                </TableCell>
                <TableCell className="py-2.5">
                  <VerdictBadge verdict={result.verdict} />
                </TableCell>
                <TableCell className="tabular py-2.5 text-end font-mono text-xs">
                  <span title={RAW_METRIC_LABELS[result.raw_metric]}>
                    <Ltr>{formatRaw(result.raw_metric, result.raw_value)}</Ltr>
                    <span className="ms-1 text-muted-foreground">
                      {result.raw_metric === 'vote_share' ? t('comparison.vote') : t('comparison.distance')}
                    </span>
                  </span>
                </TableCell>
                <TableCell className="tabular hidden py-2.5 text-end font-mono text-xs @4xl:table-cell">
                  {formatMs(result.duration_ms)}
                </TableCell>
                <TableCell className="tabular py-2.5 text-end font-mono text-xs">
                  <Ltr>{percent(result.model_accuracy)}</Ltr>
                </TableCell>
                {heldOut && (
                  <TableCell className="py-2.5 pe-4 text-end">
                    <CorrectMark correct={result.correct} />
                  </TableCell>
                )}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      <p className="border-t border-border px-4 py-2.5 text-xs text-muted-foreground">{t('comparison.footer')}</p>
    </Section>
  )
}
