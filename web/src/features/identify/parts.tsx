// Small building blocks shared by the Identify page sections.
import { useState, type ReactNode } from 'react'
import { Check, ImageOff, Minus, X } from 'lucide-react'
import { isRtl, t } from '@/i18n'
import { ApiError } from '@/lib/api'
import { datasetLabel, stageLabel } from '@/lib/format'
import type { DatasetId, Verdict } from '@/lib/types'
import { cn } from '@/lib/utils'

/** index.css tokens as CSS variable references, for SVG stroke and gradient-stop colours. */
export const TOKEN_VAR = {
  border: 'var(--border)',

  verdict: {
    match: 'var(--verdict-match)',
    review: 'var(--verdict-review)',
    no_match: 'var(--verdict-no-match)',
  } satisfies Record<Verdict, string>,
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return t('identify:units.bytes', { value: bytes })
  if (bytes < 1024 * 1024) return t('identify:units.kilobytes', { value: (bytes / 1024).toFixed(0) })
  return t('identify:units.megabytes', { value: (bytes / (1024 * 1024)).toFixed(1) })
}

// Unicode isolates: LEFT-TO-RIGHT ISOLATE and POP DIRECTIONAL ISOLATE
const LRI = String.fromCharCode(0x2066)
const PDI = String.fromCharCode(0x2069)

/**
 * Keeps a Latin fragment (an id, "PCA + KNN", a file name) in its own order when it is
 * interpolated into a right-to-left sentence. Left-to-right text is returned unchanged.
 */
export const ltrText = (text: string | number) => (isRtl() ? `${LRI}${text}${PDI}` : String(text))

/** Latin-only island (ids, algorithm names, numeric ranges): keeps its order and the Latin typefaces in Arabic. */
export function Ltr({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span dir="ltr" className={className}>
      {children}
    </span>
  )
}

/** Fixed English sentences of the recognition API, by translation key. */
const SERVER_MESSAGES: Record<string, string> = {
  'The file could not be read as an image.': 'notAnImage',
  'The image could not be processed.': 'notProcessed',
  'Only held-out photos can be used as probes.': 'heldOutOnly',
  'Unknown sample': 'unknownSample',
}

/** API errors arrive in English: translate the ones that can be recognised, fall back to the server text. */
export function apiErrorMessage(error: unknown, dataset?: DatasetId) {
  if (error instanceof ApiError) {
    if (error.status === 0) return t('common:errors.unreachable')
    if (error.status === 503) {
      const preparing = /^(.+) is still being prepared: (.+)$/.exec(error.message)
      const name = dataset ? datasetLabel(dataset) : preparing?.[1]
      if (name && preparing) return t('identify:errors.preparing', { dataset: name, stage: stageLabel(preparing[2]) })
      if (name) return t('identify:errors.preparingNoStage', { dataset: name })
    }
    if (error.status === 413) return t('identify:errors.tooLarge')
    const known = SERVER_MESSAGES[error.message]
    if (known) return t(`identify:errors.${known}`)
  }
  return error instanceof Error ? error.message : t('identify:errors.unknown')
}

interface SectionProps {
  title: string
  eyebrow?: string
  aside?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}

/** Flat bordered panel with a serif title row. */
export function Section({ title, eyebrow, aside, children, className, bodyClassName }: SectionProps) {
  return (
    <section className={cn('rounded-md border border-border bg-card', className)}>
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3">
        <div className="min-w-0">
          {eyebrow && <p className="eyebrow mb-0.5">{eyebrow}</p>}
          <h2 className="font-display text-[1.0625rem] leading-snug font-medium">{title}</h2>
        </div>
        {aside && <div className="flex items-center gap-2 text-xs text-muted-foreground">{aside}</div>}
      </header>
      <div className={cn('p-4', bodyClassName)}>{children}</div>
    </section>
  )
}

interface FacePhotoProps {
  src: string | null | undefined
  alt: string
  className?: string
  /** Render enlarged low-resolution images with hard pixel edges */
  pixelated?: boolean
  eager?: boolean
}

/** Face image in a fixed 7:8 box (the shape of the enrolment crops), with a fallback when it fails to load. */
export function FacePhoto({ src, alt, className, pixelated, eager }: FacePhotoProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const failed = !src || failedSrc === src
  return (
    <div className={cn('relative aspect-[7/8] overflow-hidden rounded-sm border border-border bg-muted', className)}>
      {failed ? (
        <div
          role="img"
          aria-label={t('identify:parts.imageUnavailable', { alt })}
          className="flex size-full items-center justify-center text-muted-foreground"
        >
          <ImageOff className="size-4" aria-hidden />
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailedSrc(src)}
          className="size-full object-cover"
          style={pixelated ? { imageRendering: 'pixelated' } : undefined}
        />
      )}
    </div>
  )
}

/** Correct / incorrect mark for probes whose true identity is known. */
export function CorrectMark({ correct, compact }: { correct: boolean | null; compact?: boolean }) {
  if (correct === null) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Minus className="size-3.5" aria-hidden />
        {compact ? (
          <span className="sr-only">{t('identify:parts.cannotBeChecked')}</span>
        ) : (
          t('identify:parts.cannotBeChecked')
        )}
      </span>
    )
  }
  const Icon = correct ? Check : X
  const label = correct ? t('identify:parts.correct') : t('identify:parts.incorrect')
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap',
        correct ? 'text-match' : 'text-no-match',
      )}
    >
      <span
        className={cn(
          'inline-flex size-4 items-center justify-center rounded-full',
          correct ? 'bg-match text-primary-foreground' : 'bg-no-match text-primary-foreground',
        )}
      >
        <Icon className="size-3" strokeWidth={3} aria-hidden />
      </span>
      {compact ? <span className="sr-only">{label}</span> : label}
    </span>
  )
}

/** Label / value pair used in the result facts lists. */
export function Fact({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-0.5 text-sm text-foreground">{children}</dd>
    </div>
  )
}
