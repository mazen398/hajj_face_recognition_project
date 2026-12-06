import { VERDICT_LABELS } from '@/lib/format'
import type { Verdict } from '@/lib/types'
import { cn } from '@/lib/utils'

const styles: Record<Verdict, string> = {
  match: 'border-match/30 bg-match/10 text-match',
  review: 'border-review/40 bg-review/10 text-review',
  no_match: 'border-no-match/30 bg-no-match/10 text-no-match',
}

export function VerdictBadge({ verdict, className }: { verdict: Verdict; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        styles[verdict],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {VERDICT_LABELS[verdict]}
    </span>
  )
}
