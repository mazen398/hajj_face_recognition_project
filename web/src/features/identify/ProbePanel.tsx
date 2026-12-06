import { useEffect, useId } from 'react'
import { AlertTriangle, ImagePlus, Loader2, ScanFace, Trash2, Upload } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useDropzone } from 'react-dropzone'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { BorderBeam } from '@/components/ui/border-beam'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { MODEL_LABELS } from '@/lib/format'
import { cn } from '@/lib/utils'
import { DatasetBuildStatus } from './DatasetBuildStatus'
import { FacePhoto, formatBytes, Section } from './parts'
import { SampleTray } from './SampleTray'
import type { IdentifyState, ProbeInput } from './useIdentify'

const MAX_BYTES = 15 * 1024 * 1024

function ProbePreview({ probe, scanning }: { probe: ProbeInput; scanning: boolean }) {
  const { t } = useTranslation('identify')
  const reducedMotion = useReducedMotion()
  const src = probe.kind === 'file' ? probe.previewUrl : probe.sample.url
  const alt =
    probe.kind === 'file'
      ? t('photo.uploadedAlt', { name: probe.file.name })
      : t('photo.heldOutAlt', { id: probe.sample.sample_id })
  return (
    <div className="relative w-28 shrink-0 rounded-sm">
      <FacePhoto src={src} alt={alt} eager className={cn(scanning && 'border-brass/60')} />
      {scanning && (
        <>
          <BorderBeam size={56} duration={2.4} borderWidth={2} colorFrom="var(--brass)" colorTo="var(--brass)" />
          {reducedMotion ? (
            <span className="absolute inset-x-0 bottom-0 bg-primary/85 py-0.5 text-center font-mono text-[0.625rem] tracking-wider text-primary-foreground uppercase">
              {t('probe.scanning')}
            </span>
          ) : (
            <motion.span
              aria-hidden
              className="absolute inset-x-0 h-px bg-brass"
              initial={{ top: '4%' }}
              animate={{ top: ['4%', '96%', '4%'] }}
              transition={{ duration: 1.6, ease: 'easeInOut', repeat: Infinity }}
            />
          )}
        </>
      )}
    </div>
  )
}

export function ProbePanel({ state }: { state: IdentifyState }) {
  const { t } = useTranslation('identify')
  const { probe, isPending, ready, faceDetection, autoCrop, setAutoCrop, selectFile, model } = state
  const switchId = useId()
  const busy = isPending || state.awaitingAutoRun

  const dropzone = useDropzone({
    accept: { 'image/*': [] },
    multiple: false,
    maxSize: MAX_BYTES,
    noClick: probe !== null,
    noKeyboard: probe !== null,
    disabled: isPending,
    onDropAccepted: (files) => selectFile(files[0]),
    onDropRejected: (rejections) => {
      const code = rejections[0]?.errors[0]?.code
      toast.error(t('probe.rejected.title'), {
        description:
          code === 'file-too-large'
            ? t('probe.rejected.tooLarge', { size: formatBytes(MAX_BYTES) })
            : code === 'too-many-files'
              ? t('probe.rejected.tooMany')
              : t('probe.rejected.notImage'),
      })
    },
  })

  // Paste an image from the clipboard anywhere on the page.
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (isPending) return
      const file = Array.from(event.clipboardData?.files ?? []).find((item) => item.type.startsWith('image/'))
      if (!file) return
      event.preventDefault()
      selectFile(file)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [isPending, selectFile])

  const disabledReason = !ready ? t('probe.notReady') : !probe ? t('probe.choosePhoto') : null
  const autoCropOff = faceDetection !== true || probe?.kind === 'sample'

  return (
    <Section
      eyebrow={t('probe.eyebrow')}
      title={t('probe.title')}
      aside={
        model === 'all' ? (
          <span className="font-mono">{t('counts.threeAlgorithms')}</span>
        ) : (
          <span dir="ltr" className="font-mono">
            {MODEL_LABELS[model]}
          </span>
        )
      }
      bodyClassName="space-y-4"
    >
      <div
        {...dropzone.getRootProps({
          className: cn(
            'rounded-md border border-dashed outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card',
            dropzone.isDragActive ? 'border-primary bg-primary/5' : 'border-input bg-background/60',
            !probe && !isPending && 'cursor-pointer hover:border-primary/60',
          ),
          role: probe ? 'group' : 'button',
          'aria-label': probe ? t('probe.replaceLabel') : t('probe.uploadLabel'),
        })}
      >
        <input {...dropzone.getInputProps()} />
        {probe ? (
          <div className="flex gap-3.5 p-3">
            <ProbePreview probe={probe} scanning={isPending} />
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="eyebrow">{probe.kind === 'file' ? t('probe.uploaded') : t('probe.heldOut')}</p>
              {probe.kind === 'file' ? (
                <p dir="ltr" className="mt-1 truncate text-sm font-medium rtl:text-right" title={probe.file.name}>
                  {probe.file.name}
                </p>
              ) : (
                <p className="mt-1 truncate text-sm font-medium">
                  {t('photo.photoNumber', { id: probe.sample.sample_id })}
                </p>
              )}
              <p className="mt-0.5 text-xs text-muted-foreground">
                {probe.kind === 'file'
                  ? t('probe.uploadedMeta', { size: formatBytes(probe.file.size) })
                  : t('probe.heldOutMeta')}
              </p>
              <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
                <Button type="button" variant="outline" size="xs" disabled={isPending} onClick={dropzone.open}>
                  <ImagePlus aria-hidden />
                  {t('probe.replace')}
                </Button>
                <Button type="button" variant="ghost" size="xs" disabled={isPending} onClick={state.clearProbe}>
                  <Trash2 aria-hidden />
                  {t('probe.remove')}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center px-4 py-7 text-center">
            <Upload className="size-5 text-primary" aria-hidden />
            <p className="mt-2.5 text-sm font-medium">
              {dropzone.isDragActive ? t('probe.dropActive') : t('probe.dropIdle')}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t('probe.dropHint', { size: formatBytes(MAX_BYTES) })}
            </p>
          </div>
        )}
      </div>

      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Label htmlFor={switchId} className="text-sm font-medium">
            {t('probe.autoCrop.label')}
          </Label>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {faceDetection === false
              ? t('probe.autoCrop.notInstalled')
              : faceDetection === null
                ? state.faceDetectionUnknown
                  ? t('probe.autoCrop.unknown')
                  : t('probe.autoCrop.checking')
                : probe?.kind === 'sample'
                  ? t('probe.autoCrop.uploadsOnly')
                  : t('probe.autoCrop.enabled')}
          </p>
        </div>
        <Switch
          id={switchId}
          checked={faceDetection === true && autoCrop && probe?.kind !== 'sample'}
          onCheckedChange={setAutoCrop}
          disabled={autoCropOff || isPending}
        />
      </div>

      {!ready && (
        <div className="rounded-sm border border-border bg-background/60 p-3">
          <DatasetBuildStatus summary={state.summary} loading={state.datasetsLoading} listError={state.datasetsError} />
        </div>
      )}

      <div>
        <Button type="button" className="w-full" size="lg" disabled={!probe || !ready || busy} onClick={state.run}>
          {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <ScanFace aria-hidden />}
          {isPending ? t('probe.running') : state.awaitingAutoRun ? t('probe.waiting') : t('probe.run')}
        </Button>
        {state.error ? (
          <p role="alert" className="mt-2 flex gap-2 text-xs text-no-match">
            <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />
            <span>{state.error}</span>
          </p>
        ) : (
          disabledReason && !busy && <p className="mt-2 text-xs text-muted-foreground">{disabledReason}</p>
        )}
      </div>

      <Separator />

      <SampleTray
        dataset={state.dataset}
        ready={ready}
        selectedId={probe?.kind === 'sample' ? probe.sample.sample_id : null}
        disabled={isPending}
        onSelect={state.selectSample}
      />
    </Section>
  )
}
