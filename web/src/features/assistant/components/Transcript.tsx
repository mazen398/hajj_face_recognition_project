import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useReducedMotion } from 'motion/react'
import type { Message } from '../types'
import { AssistantEntry, OperatorEntry, WorkingEntry } from './TranscriptEntry'

interface TranscriptProps {
  messages: Message[]
  pending: boolean
  onAsk: (question: string) => void
}

/** The conversation as an annotated transcript. Scrolls the newest entry into view. */
export function Transcript({ messages, pending, onAsk }: TranscriptProps) {
  const { t } = useTranslation('assistant')
  const reduceMotion = useReducedMotion()
  const newest = useRef<HTMLLIElement>(null)

  useEffect(() => {
    // "nearest" shows a short entry in full and aligns a tall answer to its first line
    newest.current?.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' })
  }, [messages.length, pending, reduceMotion])

  return (
    <ol role="log" aria-label={t('transcript.conversation')} aria-live="polite" className="space-y-6">
      {messages.map((message, index) => {
        const last = index === messages.length - 1 && !pending
        return (
          <li
            key={message.id}
            ref={last ? newest : undefined}
            // Leave room for the sticky composer below and the page edge above
            className={message.role === 'operator' ? 'scroll-mt-6 scroll-mb-48 border-t border-border pt-6 first:border-t-0 first:pt-0' : 'scroll-mt-6 scroll-mb-48'}
          >
            {message.role === 'operator' ? (
              <OperatorEntry message={message} />
            ) : (
              <AssistantEntry message={message} animate={Boolean(message.fresh) && !reduceMotion} disabled={pending} onAsk={onAsk} />
            )}
          </li>
        )
      })}
      {pending && (
        <li ref={newest} className="scroll-mb-48">
          <WorkingEntry />
        </li>
      )}
    </ol>
  )
}
