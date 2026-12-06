// Section 4: held-out accuracy per enrolled identity, sortable, with a "hardest 10" filter.
import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ScrollArea } from '@/components/ui/scroll-area'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { formatNumber, identityName, percent } from '@/lib/format'
import type { ModelEvaluation, PerIdentityAccuracy } from '@/lib/types'
import { cn } from '@/lib/utils'
import { FaceThumb, Figure } from './Report'
import { counted, modelInline, tp, type CoverMap } from './lib'

type SortKey = 'display_name' | 'test_images' | 'correct' | 'accuracy'
type Direction = 'asc' | 'desc'
type Scope = 'all' | 'hardest'

const COLUMNS: { key: SortKey; numeric: boolean }[] = [
  { key: 'display_name', numeric: false },
  { key: 'test_images', numeric: true },
  { key: 'correct', numeric: true },
  { key: 'accuracy', numeric: false },
]

const byHardest = (a: PerIdentityAccuracy, b: PerIdentityAccuracy) =>
  a.accuracy - b.accuracy || b.test_images - a.test_images || a.display_name.localeCompare(b.display_name)

function takeaway(model: ModelEvaluation) {
  const rows = model.per_identity
  if (rows.length === 0) return tp('identities.noRows')
  const perfect = rows.filter((row) => row.correct === row.test_images).length
  const underHalf = rows.filter((row) => row.accuracy < 0.5).length
  const hardest = [...rows].sort(byHardest)[0]
  return tp('identities.takeaway', {
    // The plural form follows the photo count of the hardest identity
    ...counted(hardest.test_images),
    perfect: formatNumber(perfect),
    identities: formatNumber(rows.length),
    identityCount: rows.length,
    underHalf: formatNumber(underHalf),
    name: identityName(hardest.identity, hardest.display_name),
    correct: formatNumber(hardest.correct),
    accuracy: percent(hardest.accuracy, 0),
  })
}

function barTone(accuracy: number) {
  if (accuracy >= 0.8) return 'bg-match'
  if (accuracy >= 0.5) return 'bg-review'
  return 'bg-no-match'
}

export function PerIdentityTable({ model, covers, label }: { model: ModelEvaluation; covers: CoverMap; label: string }) {
  const { t } = useTranslation('performance')
  const [scope, setScope] = useState<Scope>('all')
  const [sort, setSort] = useState<{ key: SortKey; direction: Direction }>({ key: 'accuracy', direction: 'asc' })

  const rows = useMemo(() => {
    const base = scope === 'hardest' ? [...model.per_identity].sort(byHardest).slice(0, 10) : [...model.per_identity]
    const sign = sort.direction === 'asc' ? 1 : -1
    return base.sort((a, b) => {
      if (sort.key === 'display_name') return sign * a.display_name.localeCompare(b.display_name, undefined, { numeric: true })
      return sign * (a[sort.key] - b[sort.key]) || byHardest(a, b)
    })
  }, [model.per_identity, scope, sort])

  const toggleSort = (key: SortKey) =>
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: key === 'display_name' || key === 'accuracy' ? 'asc' : 'desc' },
    )

  return (
    <Figure
      label={label}
      title={t('identities.title', { model: modelInline(model.model) })}
      takeaway={takeaway(model)}
      className="h-full"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-xs text-muted-foreground tabular">
          {t('identities.showing', { ...counted(model.per_identity.length), shown: formatNumber(rows.length) })}
        </p>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={scope}
          onValueChange={(value) => value && setScope(value as Scope)}
          aria-label={t('identities.scopeAria')}
        >
          <ToggleGroupItem value="all" className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
            {t('identities.all')}
          </ToggleGroupItem>
          <ToggleGroupItem value="hardest" className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
            {t('identities.hardest')}
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t('identities.empty')}</p>
      ) : (
        <ScrollArea
          focusable={rows.length > 12}
          aria-label={t('identities.tableAria')}
          className={cn('rounded-sm border border-border', rows.length > 12 && 'h-[36rem]')}
        >
          <table className="w-full caption-bottom text-sm">
            <TableHeader className="sticky top-0 z-10 bg-secondary">
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-10 text-end font-mono text-[0.6875rem] uppercase">{t('identities.columns.number')}</TableHead>
                {COLUMNS.map((column) => {
                  const active = sort.key === column.key
                  const Icon = !active ? ArrowUpDown : sort.direction === 'asc' ? ArrowUp : ArrowDown
                  return (
                    <TableHead
                      key={column.key}
                      aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className={cn(column.numeric && 'text-end')}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(column.key)}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-sm font-mono text-[0.6875rem] uppercase tracking-wider outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
                          active ? 'text-foreground' : 'text-muted-foreground',
                        )}
                      >
                        {t(`identities.columns.${column.key}`)}
                        <Icon className="size-3" aria-hidden />
                      </button>
                    </TableHead>
                  )
                })}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => {
                const name = identityName(row.identity, row.display_name)
                return (
                  <TableRow key={row.identity}>
                    <TableCell className="text-end font-mono text-xs text-muted-foreground tabular">{index + 1}</TableCell>
                    <TableCell>
                      <span className="flex items-center gap-2.5">
                        <FaceThumb src={covers?.get(row.identity)} name={name} className="w-7" />
                        <bdi className="truncate font-medium">{name}</bdi>
                      </span>
                    </TableCell>
                    <TableCell className="text-end font-mono tabular">{row.test_images}</TableCell>
                    <TableCell className="text-end font-mono tabular">{row.correct}</TableCell>
                    <TableCell className="min-w-40">
                      <span className="flex items-center gap-2.5">
                        {/* The bar is a measurement: it fills from the start side of the reading direction */}
                        <span className="h-1.5 flex-1 bg-border" aria-hidden>
                          <span className={cn('block h-full', barTone(row.accuracy))} style={{ width: `${row.accuracy * 100}%` }} />
                        </span>
                        <span className="w-12 text-end font-mono tabular">
                          <bdi dir="ltr">{percent(row.accuracy, 0)}</bdi>
                        </span>
                      </span>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </table>
        </ScrollArea>
      )}
    </Figure>
  )
}
