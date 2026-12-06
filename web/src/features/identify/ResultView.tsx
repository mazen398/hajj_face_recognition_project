import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BlurFade } from '@/components/ui/blur-fade'
import type { ModelId } from '@/lib/types'
import { CandidateList, NeighborGrid, ProbeDetails } from './CandidateSections'
import { MatchPanel } from './MatchPanel'
import { ModelComparison } from './ModelComparison'
import { ResultPipeline } from './Pipeline'
import { Section } from './parts'
import { ServiceRecord } from './ServiceRecord'
import type { SessionEntry } from './useIdentify'

/** Everything shown for one recognition response. Mount with key={response.id}. */
export function ResultView({ entry }: { entry: SessionEntry }) {
  const { t } = useTranslation('identify')
  const { response, probeSrc } = entry
  const headline = response.results.find((item) => item.model === response.best_model) ?? response.results[0]
  const [shownModel, setShownModel] = useState<ModelId | null>(null)

  if (!headline) {
    return (
      <Section eyebrow={t('result.emptyEyebrow')} title={t('result.emptyTitle')}>
        <p className="text-sm text-muted-foreground">{t('result.emptyBody')}</p>
      </Section>
    )
  }

  const shown = response.results.find((item) => item.model === shownModel) ?? headline
  const several = response.results.length > 1

  return (
    <div className="space-y-5">
      <BlurFade duration={0.35} offset={8} blur="4px">
        <MatchPanel response={response} headline={headline} probeSrc={probeSrc} />
      </BlurFade>

      {several && <ModelComparison response={response} shownModel={shown.model} onShow={setShownModel} />}

      <div className="grid gap-5 @4xl:grid-cols-2">
        <CandidateList result={shown} />
        <NeighborGrid result={shown} />
      </div>

      <ServiceRecord result={headline} />

      <ProbeDetails response={response} />
      <ResultPipeline response={response} result={shown} />
    </div>
  )
}
