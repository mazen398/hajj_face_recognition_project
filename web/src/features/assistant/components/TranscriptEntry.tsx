import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CornerDownRight } from 'lucide-react'
import ShinyText from '@/components/ShinyText'
import { BlurFade } from '@/components/ui/blur-fade'
import { Button } from '@/components/ui/button'
import { TextAnimate } from '@/components/ui/text-animate'
import { DemoDataNote } from '@/components/shared/PageHeader'
import { dateLocale } from '@/i18n'
import { cn } from '@/lib/utils'
import type { Answer, Message, Source } from '../types'
import { AnswerBlocks } from './AnswerBlocks'

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' })

/** One row of the transcript: a margin label at the start, the content after it. */
function Row({ label, at, tone, children }: { label: string; at?: string; tone?: 'brass'; children: ReactNode }) {
  return (
    <div className="grid gap-x-5 gap-y-1.5 sm:grid-cols-[5.5rem_minmax(0,1fr)]">
      <div className="flex items-baseline gap-2 sm:block sm:pt-0.5">
        <p className={cn('eyebrow', tone === 'brass' && 'text-brass')}>{label}</p>
        {at && <p className="font-mono text-[0.6875rem] text-muted-foreground/80 tabular sm:mt-0.5">{clock(at)}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function OperatorEntry({ message }: { message: Message }) {
  const { t } = useTranslation('assistant')
  return (
    <Row label={t('transcript.operator')} at={message.at}>
      <p className="font-display text-xl leading-snug text-balance" dir="auto">
        {message.text}
      </p>
    </Row>
  )
}

/** ShinyText parses colours on a canvas, which cannot resolve var(): read the token values instead */
function token(name: string, fallback: string) {
  if (typeof document === 'undefined') return fallback
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

export function WorkingEntry() {
  const { t } = useTranslation('assistant')
  return (
    <Row label={t('transcript.assistant')}>
      <p role="status" className="text-sm">
        <ShinyText
          text={t('transcript.working')}
          color={token('--muted-foreground', 'gray')}
          shineColor={token('--foreground', 'black')}
          speed={1.6}
          className="font-mono text-xs"
        />
      </p>
    </Row>
  )
}

function SourceTag({ source }: { source: Source }) {
  const { t } = useTranslation('assistant')
  return (
    <li className="inline-flex items-center gap-1.5">
      <span>{source.label}</span>
      {source.kind === 'simulated' ? (
        <DemoDataNote>{t('transcript.simulated')}</DemoDataNote>
      ) : (
        <span className="inline-flex rounded-sm border border-match/40 px-2 py-0.5 font-mono text-[0.6875rem] uppercase tracking-wider text-match">
          {t('transcript.real')}
        </span>
      )}
    </li>
  )
}

function Sources({ sources }: { sources: Source[] }) {
  const { t } = useTranslation('assistant')
  if (sources.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
      <span className="eyebrow">{t('transcript.sources')}</span>
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {sources.map((source) => (
          <SourceTag key={source.label} source={source} />
        ))}
      </ul>
    </div>
  )
}

/** Seconds spent revealing one paragraph, by its word count */
const revealTime = (paragraph: string) => Math.min(1.1, paragraph.split(/\s+/).length * 0.022)
const WORD = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.18 } } }

function AnswerText({ answer, animate }: { answer: Answer; animate: boolean }) {
  const paragraphs = answer.text.split('\n\n')
  // Each paragraph starts when the ones before it have finished
  const delays = paragraphs.map((_, index) => paragraphs.slice(0, index).reduce((total, earlier) => total + revealTime(earlier), 0))
  return (
    <div className="max-w-[68ch] space-y-3 text-[0.9375rem] leading-relaxed">
      {paragraphs.map((paragraph, index) => {
        if (!animate) return <p key={index}>{paragraph}</p>
        const delay = delays[index]
        return (
          <TextAnimate
            key={index}
            as="p"
            by="word"
            startOnView={false}
            once
            variants={WORD}
            delay={delay}
            duration={revealTime(paragraph)}
            // The registry default (inline-block, whitespace-pre) indents a line that wraps at a space
            className="whitespace-normal"
            segmentClassName="inline whitespace-normal"
          >
            {paragraph}
          </TextAnimate>
        )
      })}
    </div>
  )
}

interface AssistantEntryProps {
  message: Message
  /** Reveal progressively: only for answers produced just now, and never under reduced motion */
  animate: boolean
  disabled: boolean
  onAsk: (question: string) => void
}

export function AssistantEntry({ message, animate, disabled, onAsk }: AssistantEntryProps) {
  const { t } = useTranslation('assistant')
  const answer = message.answer
  if (!answer) return null
  const isFallback = answer.intent === 'fallback'
  const textTime = animate ? answer.text.split('\n\n').reduce((total, paragraph) => total + revealTime(paragraph), 0) : 0

  const details = (
    <div className="space-y-5">
      {answer.blocks && answer.blocks.length > 0 && <AnswerBlocks blocks={answer.blocks} animate={animate} disabled={disabled} onAsk={onAsk} />}
      <Sources sources={answer.sources} />
      {answer.followUps.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow me-1">{t('transcript.askNext')}</span>
          {answer.followUps.map((question) => (
            <Button key={question} type="button" variant="outline" size="sm" disabled={disabled} onClick={() => onAsk(question)} className="h-7 rounded-sm bg-card px-2.5 text-xs font-normal shadow-none">
              <CornerDownRight className="rtl-flip size-3 text-muted-foreground" aria-hidden />
              {question}
            </Button>
          ))}
        </div>
      )}
    </div>
  )

  return (
    <Row label={isFallback ? t('transcript.noAnswer') : t('transcript.assistant')} at={message.at} tone={isFallback ? 'brass' : undefined}>
      <div className={cn('space-y-5 border-s-2 ps-4', isFallback ? 'border-brass/60' : 'border-primary/70')}>
        <AnswerText answer={answer} animate={animate} />
        {animate ? (
          <BlurFade delay={textTime} duration={0.35} blur="3px" offset={4}>
            {details}
          </BlurFade>
        ) : (
          details
        )}
      </div>
    </Row>
  )
}
