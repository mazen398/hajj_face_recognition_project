import { useTranslation } from 'react-i18next'
import { MODEL_LABELS, VERDICT_BG, formatNumber, formatRaw, identityName } from '@/lib/format'
import type { ModelResult, RecognitionResponse } from '@/lib/types'
import { cn } from '@/lib/utils'
import { FacePhoto, Ltr, Section } from './parts'

/** Ranked identities for one model, best first. */
export function CandidateList({ result }: { result: ModelResult }) {
  const { t } = useTranslation('identify')
  const candidates = result.candidates.slice(0, 5)
  const voteShare = result.raw_metric === 'vote_share'
  return (
    <Section
      eyebrow={MODEL_LABELS[result.model]}
      title={t('candidates.title')}
      aside={<span>{voteShare ? t('candidates.asideVote') : t('candidates.asideDistance')}</span>}
      bodyClassName="p-0"
    >
      {candidates.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">{t('candidates.empty')}</p>
      ) : (
        <ol className="divide-y divide-border">
          {candidates.map((candidate, index) => {
            const name = identityName(candidate.identity, candidate.display_name)
            return (
              <li
                key={candidate.identity}
                className="grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5"
              >
                <span className="tabular w-4 font-mono text-xs text-muted-foreground">{index + 1}</span>
                <FacePhoto src={candidate.reference.url} alt={t('photo.referenceOf', { name })} className="w-10" />
                <div className="min-w-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className={cn('truncate text-sm', index === 0 && 'font-medium')}>{name}</p>
                    <p className="tabular shrink-0 font-mono text-[0.6875rem] text-muted-foreground">
                      {t('counts.referencePhotos', {
                        count: candidate.reference_count,
                        formatted: formatNumber(candidate.reference_count),
                      })}
                    </p>
                  </div>
                  <div
                    className="mt-1.5 h-1.5 overflow-hidden rounded-sm bg-muted"
                    role="img"
                    aria-label={t('candidates.scoreLabel', { score: (candidate.score * 100).toFixed(0) })}
                  >
                    <div
                      className={cn('h-full rounded-sm', index === 0 ? VERDICT_BG[result.verdict] : 'bg-foreground/25')}
                      style={{ width: `${Math.max(1, Math.min(1, candidate.score) * 100)}%` }}
                    />
                  </div>
                </div>
                <p className="tabular w-16 text-end font-mono text-xs">
                  <Ltr>{formatRaw(result.raw_metric, candidate.raw_value)}</Ltr>
                  <span className="block text-[0.625rem] text-muted-foreground">
                    {voteShare ? t('candidates.voteShare') : t('candidates.distance')}
                  </span>
                </p>
              </li>
            )
          })}
        </ol>
      )}
      {candidates.length === 1 && voteShare && (
        <p className="border-t border-border px-4 py-2.5 text-xs text-muted-foreground">{t('candidates.single')}</p>
      )}
    </Section>
  )
}

/** The closest reference photos regardless of identity. */
export function NeighborGrid({ result }: { result: ModelResult }) {
  const { t } = useTranslation('identify')
  const neighbors = result.neighbors.slice(0, 5)
  return (
    <Section
      eyebrow={MODEL_LABELS[result.model]}
      title={t('neighbors.title')}
      aside={<span>{t('neighbors.aside')}</span>}
    >
      {neighbors.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('neighbors.empty')}</p>
      ) : (
        <ol className="grid grid-cols-5 gap-2">
          {neighbors.map((neighbor, index) => {
            const same = neighbor.identity === result.identity
            const name = identityName(neighbor.identity, neighbor.display_name)
            return (
              <li key={`${neighbor.sample_id}-${index}`} className="min-w-0">
                <FacePhoto
                  src={neighbor.url}
                  alt={t('neighbors.alt', { id: neighbor.sample_id, name })}
                  className={cn(same && 'border-primary')}
                />
                <p className={cn('mt-1.5 truncate text-xs', same ? 'font-medium' : 'text-muted-foreground')} title={name}>
                  {name}
                </p>
                <p className="tabular font-mono text-[0.6875rem] text-muted-foreground">
                  {neighbor.distance === undefined
                    ? t('neighbors.noDistance')
                    : t('neighbors.distance', { value: neighbor.distance.toFixed(2) })}
                </p>
              </li>
            )
          })}
        </ol>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        {t('neighbors.note', { name: identityName(result.identity, result.display_name) })}
      </p>
    </Section>
  )
}

/** The 64 x 64 image the algorithms actually received. */
export function ProbeDetails({ response }: { response: RecognitionResponse }) {
  const { t } = useTranslation('identify')
  const { probe } = response
  const size =
    probe.width && probe.height
      ? t('photo.size', { width: probe.width, height: probe.height })
      : t('probeDetails.sizeNotReported')
  const detection = !probe.face_detection_available
    ? t('probeDetails.detectionUnavailable')
    : probe.face_detected
      ? t('probeDetails.faceFound')
      : t('probeDetails.noFaceFound')
  const crop = probe.cropped
    ? probe.face_box
      ? t('probeDetails.croppedBox', {
          width: probe.face_box.width,
          height: probe.face_box.height,
          x: probe.face_box.x,
          y: probe.face_box.y,
        })
      : t('probeDetails.croppedFace')
    : t('probeDetails.notCropped')
  return (
    <Section eyebrow={t('probeDetails.eyebrow')} title={t('probeDetails.title')}>
      <div className="flex gap-4">
        <FacePhoto
          src={probe.preprocessed}
          alt={t('probeDetails.alt')}
          pixelated
          eager
          className="aspect-square w-32 shrink-0"
        />
        <dl className="grid min-w-0 flex-1 content-start gap-x-4 gap-y-2.5 text-sm @lg:grid-cols-2">
          <div>
            <dt className="eyebrow">{t('probeDetails.modelInput')}</dt>
            <dd className="mt-0.5">{t('probeDetails.modelInputValue', { values: formatNumber(4096) })}</dd>
          </div>
          <div>
            <dt className="eyebrow">{t('probeDetails.originalSize')}</dt>
            <dd className="mt-0.5">{size}</dd>
          </div>
          <div>
            <dt className="eyebrow">{t('probeDetails.faceDetection')}</dt>
            <dd className="mt-0.5">{detection}</dd>
          </div>
          <div>
            <dt className="eyebrow">{t('probeDetails.crop')}</dt>
            <dd className="mt-0.5">{crop}</dd>
          </div>
        </dl>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{t('probeDetails.note')}</p>
    </Section>
  )
}
