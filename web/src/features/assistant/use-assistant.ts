// Conversation state for the scripted assistant. The conversation lives in
// component state and is mirrored to sessionStorage so it survives a page switch.
// Answers are stored as text in the language they were given in, so each
// language keeps its own conversation (the English one under the original key).
import { useCallback, useEffect, useRef, useState } from 'react'
import { currentLanguage, t } from '@/i18n'
import { question as suggested } from './answers/shared'
import { answerQuestion } from './intents'
import { gatherSnapshot } from './knowledge'
import type { Answer, Message } from './types'

const storageKey = () => (currentLanguage() === 'en' ? 'hip.assistant.conversation' : `hip.assistant.conversation.${currentLanguage()}`)
/** Simulated "working" delay in milliseconds, so the answer does not snap in */
const MIN_DELAY = 300
const MAX_DELAY = 700

function readStored(): Message[] {
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey()) ?? '[]')
    if (!Array.isArray(stored)) return []
    const messages = stored
      .filter(
        (message: Message) =>
          message && typeof message.id === 'string' && typeof message.text === 'string' && (message.role === 'operator' || Boolean(message.answer)),
      )
      .map((message: Message) => ({ ...message, fresh: false }))
    // A question whose answer was lost (the page was left mid-answer) is dropped rather than left hanging
    while (messages.length && messages[messages.length - 1].role === 'operator') messages.pop()
    return messages
  } catch {
    return []
  }
}

const makeId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export function useAssistant() {
  const [messages, setMessages] = useState<Message[]>(readStored)
  const [pending, setPending] = useState(false)
  // Bumped by "New conversation" so an answer still in flight is dropped
  const generation = useRef(0)

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey(), JSON.stringify(messages.map(({ fresh: _fresh, ...message }) => message)))
    } catch {
      // storage is a convenience only
    }
  }, [messages])

  // Guards against a second question arriving before the pending state has rendered
  const busy = useRef(false)

  const ask = useCallback(async (raw: string) => {
    const question = raw.trim()
    if (!question || busy.current) return
    busy.current = true
    const run = generation.current
    setPending(true)
    setMessages((current) => [...current, { id: makeId(), role: 'operator', at: new Date().toISOString(), text: question }])

    let answer: Answer
    let at = new Date().toISOString()
    try {
      const delay = MIN_DELAY + Math.random() * (MAX_DELAY - MIN_DELAY)
      const [snapshot] = await Promise.all([gatherSnapshot(), wait(delay)])
      answer = answerQuestion(question, snapshot)
      at = snapshot.takenAt
    } catch {
      answer = {
        intent: 'error',
        text: t('assistant:engine.dataUnreadable'),
        sources: [],
        followUps: [suggested('help')],
      }
    }
    if (run !== generation.current) return

    setMessages((current) => [...current, { id: makeId(), role: 'assistant', at, text: answer.text, answer, fresh: true }])
    busy.current = false
    setPending(false)
  }, [])

  const reset = useCallback(() => {
    generation.current += 1
    busy.current = false
    setPending(false)
    setMessages([])
  }, [])

  return { messages, pending, ask, reset }
}
