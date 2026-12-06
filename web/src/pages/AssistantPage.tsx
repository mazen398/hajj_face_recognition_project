import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ListTree, RotateCcw } from 'lucide-react'
import { isRtl } from '@/i18n'
import { PageBody, PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Composer } from '@/features/assistant/components/Composer'
import { DataInReach } from '@/features/assistant/components/DataInReach'
import { SuggestionPanel } from '@/features/assistant/components/SuggestionPanel'
import { Transcript } from '@/features/assistant/components/Transcript'
import { useAssistant } from '@/features/assistant/use-assistant'

export default function AssistantPage() {
  const { t } = useTranslation('assistant')
  const { messages, pending, ask, reset } = useAssistant()
  const [sheetOpen, setSheetOpen] = useState(false)
  const started = messages.length > 0

  const askFromSheet = (question: string) => {
    setSheetOpen(false)
    void ask(question)
  }

  return (
    <>
      <PageHeader
        eyebrow={t('common:nav.operations')}
        title={t('common:nav.assistant')}
        description={t('page.notice')}
        actions={
          <>
            {started && (
              <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" size="sm" className="xl:hidden">
                    <ListTree aria-hidden />
                    {t('page.questionsButton')}
                  </Button>
                </SheetTrigger>
                <SheetContent side={isRtl() ? 'left' : 'right'} className="w-[22rem] gap-0 overflow-y-auto sm:max-w-sm">
                  <SheetHeader>
                    <SheetTitle className="font-display text-lg font-medium">{t('page.sheetTitle')}</SheetTitle>
                    <SheetDescription>{t('page.sheetDescription')}</SheetDescription>
                  </SheetHeader>
                  <div className="px-4 pb-6">
                    <SuggestionPanel layout="side" disabled={pending} onAsk={askFromSheet} />
                  </div>
                </SheetContent>
              </Sheet>
            )}
            <Button variant="outline" size="sm" onClick={reset} disabled={!started}>
              <RotateCcw aria-hidden />
              {t('page.newConversation')}
            </Button>
          </>
        }
      />
      <PageBody className="pb-0">
        <div className="grid gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,1fr)_19rem]">
          <section aria-label={t('page.conversationLabel')} className="flex min-h-[calc(100svh-11.5rem)] min-w-0 flex-col">
            {started ? (
              <Transcript messages={messages} pending={pending} onAsk={ask} />
            ) : (
              <div>
                <h2 className="font-display text-2xl font-medium tracking-tight">{t('page.startTitle')}</h2>
                <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{t('page.startBody')}</p>
                <div className="mt-7">
                  <SuggestionPanel layout="start" disabled={pending} onAsk={ask} />
                </div>
              </div>
            )}
            <div className="sticky bottom-0 mt-auto bg-background pt-8 pb-5">
              <Composer pending={pending} onAsk={ask} />
            </div>
          </section>

          <aside className="space-y-8 pb-8 xl:sticky xl:top-6 xl:max-h-[calc(100svh-3rem)] xl:self-start xl:overflow-y-auto xl:[scrollbar-width:thin]">
            <DataInReach />
            {started && (
              <div className="hidden xl:block">
                <SuggestionPanel layout="side" disabled={pending} onAsk={ask} />
              </div>
            )}
          </aside>
        </div>
      </PageBody>
    </>
  )
}
