import { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { AnimatedBeam } from '@/components/ui/animated-beam'
import { AnimatedCircularProgressBar } from '@/components/ui/animated-circular-progress-bar'
import { NumberTicker } from '@/components/ui/number-ticker'
import { VerdictBadge } from '@/components/shared/VerdictBadge'
import { t } from '@/i18n'
import {
  MODEL_LABELS,
  VERDICT_TEXT,
  VERDICT_VAR,
  datasetLabel,
  formatDateTime,
  formatMs,
  formatRaw,
  identityName,
  percent,
} from '@/lib/format'
import type { ModelResult, RecognitionResponse } from '@/lib/types'
import { cn } from '@/lib/utils'
import { CorrectMark, FacePhoto, Fact, Ltr, TOKEN_VAR, ltrText } from './parts'

/** Calibrated confidence as a ring and a counting number, coloured by verdict. */
function ConfidenceGauge({ result }: { result: ModelResult }) {
  const { t } = useTranslation('identify')
  const reducedMotion = useReducedMotion()
  const target = result.confidence * 100
  // The ring animates from zero once mounted; with reduced motion it is drawn at its value.
  const [value, setValue] = useState(reducedMotion ? target : 0)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setValue(target))
    return () => cancelAnimationFrame(frame)
  }, [target])

  return (
    <div
      className="relative size-32 shrink-0"
      role="img"
      aria-label={t('match.gaugeLabel', { value: percent(result.confidence) })}
    >
      <AnimatedCircularProgressBar
        value={value}
        gaugePrimaryColor={VERDICT_VAR[result.verdict]}
        gaugeSecondaryColor="var(--border)"
        className="size-32 [&>span]:hidden"
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden>
        <p
          dir="ltr"
          className={cn('font-display text-[1.75rem] leading-none font-medium', VERDICT_TEXT[result.verdict])}
        >
          {reducedMotion ? (
            <span className="tabular">{target.toFixed(1)}</span>
          ) : (
            <NumberTicker
              value={target}
              decimalPlaces={1}
              className={cn('tracking-tight', VERDICT_TEXT[result.verdict])}
            />
          )}
          <span className="ms-0.5 text-base">%</span>
        </p>
        <p className="eyebrow mt-1">{t('match.confidence')}</p>
      </div>
    </div>
  )
}

function agreementText(response: RecognitionResponse) {
  const { count, of, models } = response.agreement
  if (of <= 1) return t('identify:match.agreement.single')
  const names = models.map((id) => ltrText(MODEL_LABELS[id])).join(t('identify:units.listSeparator'))
  if (count === of) return t('identify:match.agreement.all', { count: of })
  if (count <= 1) {
    return names ? t('identify:match.agreement.onlyNamed', { names }) : t('identify:match.agreement.onlyThis')
  }
  return t('identify:match.agreement.some', { count, of, names })
}

/**
 * The raw score in words, rebuilt from the structured fields (the API's own sentence is English only).
 * A probe outside the face space gets the "confidence withheld" explanation instead.
 */
function rawScoreText(result: ModelResult) {
  if (result.face_space && !result.face_space.within) {
    return t('identify:match.rawScore.withheld', {
      error: result.face_space.error.toFixed(1),
      limit: result.face_space.limit.toFixed(1),
    })
  }
  return result.raw_metric === 'vote_share'
    ? t('identify:match.rawScore.vote_share', { share: formatRaw(result.raw_metric, result.raw_value) })
    : t('identify:match.rawScore.chi_square_distance', { distance: formatRaw(result.raw_metric, result.raw_value) })
}

interface MatchPanelProps {
  response: RecognitionResponse
  headline: ModelResult
  probeSrc: string
}

export function MatchPanel({ response, headline, probeSrc }: MatchPanelProps) {
  const { t } = useTranslation('identify')
  const reducedMotion = useReducedMotion()
  const containerRef = useRef<HTMLDivElement>(null)
  const probeRef = useRef<HTMLDivElement>(null)
  const referenceRef = useRef<HTMLDivElement>(null)
  const { probe } = response
  const heldOut = probe.source === 'held_out'
  const verdictColor = TOKEN_VAR.verdict[headline.verdict]
  const name = identityName(headline.identity, headline.display_name)

  return (
    <section className="rounded-md border border-border bg-card" aria-label={t('match.label')}>
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-2.5">
        <p className="eyebrow">{t('match.header', { dataset: datasetLabel(response.dataset) })}</p>
        <p className="tabular font-mono text-[0.6875rem] text-muted-foreground">
          {formatDateTime(response.timestamp)} · <Ltr>{response.id}</Ltr>
        </p>
      </header>

      <div className="grid gap-x-7 gap-y-5 p-4 @2xl:grid-cols-[auto_minmax(0,1fr)] @2xl:p-5">
        {/* Probe and matched reference, connected by a beam. In RTL the probe is on the right; the beam detects the mirrored geometry and runs leftwards. */}
        <div ref={containerRef} className="relative flex items-start gap-12 self-start">
          {!reducedMotion && (
            <AnimatedBeam
              containerRef={containerRef}
              fromRef={probeRef}
              toRef={referenceRef}
              pathColor={TOKEN_VAR.border}
              pathOpacity={1}
              pathWidth={2}
              gradientStartColor={verdictColor}
              gradientStopColor={verdictColor}
              duration={3.2}
              repeatDelay={0.8}
            />
          )}
          <figure className="relative z-10 w-32 @3xl:w-36">
            <div ref={probeRef}>
              <FacePhoto src={probeSrc} alt={t('photo.probeAlt')} eager />
            </div>
            <figcaption className="mt-2">
              <span className="eyebrow block">{t('match.probe')}</span>
              {heldOut || !probe.filename ? (
                <span className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                  {heldOut ? t('photo.heldOutNumber', { id: probe.sample_id }) : t('match.uploadedPhoto')}
                </span>
              ) : (
                <span
                  dir="ltr"
                  className="mt-0.5 block truncate text-xs text-muted-foreground rtl:text-right"
                  title={probe.filename}
                >
                  {probe.filename}
                </span>
              )}
            </figcaption>
          </figure>
          {/* Centred on the beam: not directional, so the physical centring stays */}
          <div
            className="absolute top-[4.5rem] left-1/2 z-10 flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-muted-foreground @3xl:top-[5.1rem]"
            aria-hidden
          >
            <ArrowRight className="rtl-flip size-3" />
          </div>
          <figure className="relative z-10 w-32 @3xl:w-36">
            <div ref={referenceRef}>
              <FacePhoto
                src={headline.reference.url}
                alt={t('match.closestReferenceAlt', { name })}
                eager
                className={cn(headline.verdict === 'match' && 'border-match')}
              />
            </div>
            <figcaption className="mt-2">
              <span className="eyebrow block">{t('match.closestReference')}</span>
              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                {t('photo.photoNumber', { id: headline.reference.sample_id })}
              </span>
            </figcaption>
          </figure>
        </div>

        {/* The answer */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-4">
            <div className="min-w-0">
              <p className="eyebrow">{t('match.closestIdentity')}</p>
              <h2 className="mt-1 font-display text-[2rem] leading-[1.1] font-medium tracking-tight text-balance">
                {name}
              </h2>
              <p className="mt-1 font-mono text-xs text-muted-foreground">
                <Ltr>{headline.identity}</Ltr>
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <VerdictBadge verdict={headline.verdict} />
                {heldOut && <CorrectMark correct={headline.correct} />}
              </div>
            </div>
            <ConfidenceGauge key={`${response.id}:${headline.model}`} result={headline} />
          </div>

          <p className="mt-4 border-s-2 border-brass ps-3 text-xs text-muted-foreground">{t('match.honesty')}</p>

          <dl className="mt-4 grid gap-x-6 gap-y-3 border-t border-border pt-4 @md:grid-cols-2">
            <Fact label={t('match.trueIdentity.label')}>
              {heldOut ? (
                <>
                  {probe.ground_truth
                    ? identityName(probe.ground_truth, probe.ground_truth_display_name)
                    : (probe.ground_truth_display_name ?? t('match.trueIdentity.notReported'))}
                  <span className="block text-xs text-muted-foreground">
                    {headline.correct === null
                      ? t('match.trueIdentity.unchecked')
                      : headline.correct
                        ? t('match.trueIdentity.correct')
                        : t('match.trueIdentity.wrong')}
                  </span>
                </>
              ) : (
                <>
                  {t('match.trueIdentity.unknown')}
                  <span className="block text-xs text-muted-foreground">{t('match.trueIdentity.upload')}</span>
                </>
              )}
            </Fact>
            <Fact label={t('common:model.picker')}>
              <Ltr>{headline.model_name}</Ltr>
              <span className="block text-xs text-muted-foreground">
                {t('match.algorithmNote', {
                  accuracy: percent(headline.model_accuracy),
                  time: formatMs(headline.duration_ms),
                })}
              </span>
            </Fact>
            <Fact label={t('match.rawScore.label')}>
              <span className="inline-block first-letter:uppercase">{rawScoreText(headline)}</span>
            </Fact>
            <Fact label={t('match.agreement.label')}>{agreementText(response)}</Fact>
          </dl>
        </div>
      </div>
    </section>
  )
}
