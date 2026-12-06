import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { DatasetPicker, ModelPicker } from '@/components/shared/DatasetModelPicker'
import { PageBody, PageHeader } from '@/components/shared/PageHeader'
import { ProcessingState } from '@/features/identify/Pipeline'
import { ProbePanel } from '@/features/identify/ProbePanel'
import { ReferenceSetExplainer } from '@/features/identify/ReferenceSetExplainer'
import { ResultView } from '@/features/identify/ResultView'
import { SessionHistory } from '@/features/identify/SessionHistory'
import { useIdentify } from '@/features/identify/useIdentify'

export default function IdentifyPage() {
  const { t } = useTranslation('identify')
  const state = useIdentify()
  const resultRef = useRef<HTMLDivElement>(null)
  const activeId = state.active?.response.id ?? null

  // When the layout is stacked the result sits below the probe panel: bring it into view when a run starts or ends.
  useEffect(() => {
    const element = resultRef.current
    if (!element || (!state.isPending && !activeId)) return
    if (element.getBoundingClientRect().top < window.innerHeight * 0.6) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    element.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
  }, [state.isPending, activeId])

  return (
    <>
      <PageHeader
        eyebrow={t('common:nav.recognition')}
        title={t('page.title')}
        description={t('page.description')}
        actions={
          <>
            <DatasetPicker />
            <ModelPicker allowAll />
          </>
        }
      />
      <PageBody>
        <div className="grid items-start gap-5 xl:grid-cols-[23rem_minmax(0,1fr)] 2xl:grid-cols-[25rem_minmax(0,1fr)]">
          <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-1">
            <ProbePanel state={state} />
            <SessionHistory
              entries={state.history}
              activeId={activeId}
              disabled={state.isPending}
              onOpen={state.openEntry}
            />
          </div>

          <div ref={resultRef} className="@container min-w-0 scroll-mt-4">
            {state.isPending ? (
              <ProcessingState summary={state.summary} model={state.model} />
            ) : state.active ? (
              <ResultView key={state.active.response.id} entry={state.active} />
            ) : (
              <ReferenceSetExplainer
                summary={state.summary}
                loading={state.datasetsLoading}
                listError={state.datasetsError}
                model={state.model}
              />
            )}
          </div>
        </div>
      </PageBody>
    </>
  )
}
