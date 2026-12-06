import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { ArrowUp, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

interface ComposerProps {
  pending: boolean
  onAsk: (question: string) => void
}

/** Question box. Enter sends, Shift+Enter starts a new line. Disabled while an answer is being prepared. */
export function Composer({ pending, onAsk }: ComposerProps) {
  const { t } = useTranslation('assistant')
  const [draft, setDraft] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const refocus = useRef(false)

  // The field is disabled while answering, which drops focus: give it back afterwards
  useEffect(() => {
    if (!pending && refocus.current) {
      refocus.current = false
      field.current?.focus()
    }
  }, [pending])

  const send = () => {
    const question = draft.trim()
    if (!question || pending) return
    refocus.current = true
    setDraft('')
    onAsk(question)
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    send()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      send()
    }
  }

  return (
    <form onSubmit={onSubmit} className="rounded-md border border-input bg-card focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/20">
      <label htmlFor="assistant-question" className="sr-only">
        {t('composer.label')}
      </label>
      <Textarea
        id="assistant-question"
        ref={field}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        disabled={pending}
        rows={1}
        maxLength={400}
        dir="auto"
        placeholder={t('composer.placeholder')}
        className="max-h-40 min-h-11 resize-none border-0 bg-transparent px-3.5 pt-3 pb-1 shadow-none focus-visible:border-0 focus-visible:ring-0 md:text-[0.9375rem]"
      />
      <div className="flex items-center justify-between gap-3 px-3.5 pt-1 pb-2.5">
        <p className="font-mono text-[0.6875rem] text-muted-foreground">
          <Trans
            t={t}
            i18nKey="composer.hint"
            components={[<kbd key="kbd" className="font-mono" dir="ltr" />, <span key="dot" aria-hidden />]}
          />
        </p>
        <Button type="submit" size="sm" disabled={pending || draft.trim().length === 0} className="h-7 rounded-sm px-2.5 text-xs">
          {pending ? <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden /> : <ArrowUp className="size-3.5" aria-hidden />}
          {pending ? t('composer.answering') : t('composer.ask')}
        </Button>
      </div>
    </form>
  )
}
