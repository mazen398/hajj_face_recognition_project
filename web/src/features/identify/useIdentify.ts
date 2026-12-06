// State for the Identify page: the chosen probe, the recognition request, the
// session history and the ?sample=&dataset= deep link from the gallery page.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useReducedMotion } from 'motion/react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { queryKeys, useDatasets } from '@/hooks/use-platform'
import { t } from '@/i18n'
import { api } from '@/lib/api'
import { usePlatform } from '@/lib/platform-context'
import type { DatasetId, ImageRef, ModelChoice, RecognitionResponse } from '@/lib/types'
import { apiErrorMessage } from './parts'

export type ProbeInput =
  | { kind: 'file'; file: File; previewUrl: string }
  | { kind: 'sample'; sample: ImageRef; dataset: DatasetId }

export interface SessionEntry {
  response: RecognitionResponse
  /** Image to show for the probe (held-out photo URL or the uploaded file's object URL) */
  probeSrc: string
  /** The input that produced this result, restored to the probe panel when the entry is reopened */
  probe: ProbeInput
}

interface RunInput {
  probe: ProbeInput
  dataset: DatasetId
  model: ModelChoice
  autoCrop: boolean
}

const HISTORY_LIMIT = 8
/** Shortest time the scanning state stays on screen, so the steps can be read. Skipped with reduced motion. */
const MIN_SCAN_MS = 900

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export function useIdentify() {
  const { dataset, setDataset, model } = usePlatform()
  const datasets = useDatasets()
  const summary = datasets.data?.find((item) => item.id === dataset)
  const health = useQuery({ queryKey: ['health'], queryFn: api.health, staleTime: 60_000 })
  const queryClient = useQueryClient()
  const reducedMotion = useReducedMotion()
  const [searchParams, setSearchParams] = useSearchParams()

  const [probeState, setProbeState] = useState<ProbeInput | null>(null)
  const [autoCrop, setAutoCrop] = useState(true)
  const [history, setHistory] = useState<SessionEntry[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [pendingAuto, setPendingAuto] = useState<{ sampleId: number; dataset: DatasetId } | null>(null)
  const objectUrls = useRef<string[]>([])

  // A held-out sample belongs to one dataset, and a result is only shown for the dataset it was run on,
  // so switching the reference set clears both (and a deep-linked run that was waiting for the other set).
  const [seenDataset, setSeenDataset] = useState(dataset)
  if (seenDataset !== dataset) {
    setSeenDataset(dataset)
    if (probeState?.kind === 'sample' && probeState.dataset !== dataset) setProbeState(null)
    if (activeId !== null && !history.some((e) => e.response.id === activeId && e.response.dataset === dataset)) {
      setActiveId(null)
    }
    if (pendingAuto && pendingAuto.dataset !== dataset) setPendingAuto(null)
  }
  const probe = probeState && (probeState.kind === 'file' || probeState.dataset === dataset) ? probeState : null
  const active = history.find((entry) => entry.response.id === activeId && entry.response.dataset === dataset) ?? null

  const mutation = useMutation({
    mutationFn: async (input: RunInput) => {
      const request =
        input.probe.kind === 'file'
          ? api.recognizeFile(input.probe.file, input.dataset, input.model, input.autoCrop)
          : api.recognizeSample(input.probe.sample.sample_id, input.dataset, input.model)
      const [response] = await Promise.all([request, wait(reducedMotion ? 0 : MIN_SCAN_MS)])
      return response
    },
    onSuccess: (response, input) => {
      const probeSrc =
        input.probe.kind === 'file' ? input.probe.previewUrl : (response.probe.url ?? input.probe.sample.url)
      setHistory((previous) => [{ response, probeSrc, probe: input.probe }, ...previous].slice(0, HISTORY_LIMIT))
      setActiveId(response.id)
      queryClient.invalidateQueries({ queryKey: queryKeys.recognitions })
    },
    onError: (error, input) => {
      toast.error(t('identify:errors.recognitionFailed'), { description: apiErrorMessage(error, input.dataset) })
    },
  })
  const { mutate, reset } = mutation

  // Object URLs of uploads live as long as the probe, a request in flight or a history entry uses them.
  const inFlightProbe = mutation.isPending ? mutation.variables?.probe : undefined
  useEffect(() => {
    const inUse = new Set(history.map((entry) => entry.probeSrc))
    if (probeState?.kind === 'file') inUse.add(probeState.previewUrl)
    if (inFlightProbe?.kind === 'file') inUse.add(inFlightProbe.previewUrl)
    objectUrls.current = objectUrls.current.filter((url) => {
      if (inUse.has(url)) return true
      URL.revokeObjectURL(url)
      return false
    })
  }, [history, probeState, inFlightProbe])
  useEffect(
    () => () => {
      objectUrls.current.forEach((url) => URL.revokeObjectURL(url))
      objectUrls.current = []
    },
    [],
  )

  const changeProbe = useCallback(
    (next: ProbeInput | null) => {
      setProbeState(next)
      setActiveId(null)
      setPendingAuto(null)
      reset()
    },
    [reset],
  )

  const selectFile = useCallback(
    (file: File) => {
      const previewUrl = URL.createObjectURL(file)
      objectUrls.current.push(previewUrl)
      changeProbe({ kind: 'file', file, previewUrl })
    },
    [changeProbe],
  )

  const selectSample = useCallback(
    (sample: ImageRef) => changeProbe({ kind: 'sample', sample, dataset }),
    [changeProbe, dataset],
  )

  const clearProbe = useCallback(() => changeProbe(null), [changeProbe])

  const ready = summary?.status === 'ready'
  const run = useCallback(() => {
    if (!probe || !ready || mutation.isPending) return
    mutate({ probe, dataset, model, autoCrop })
  }, [probe, ready, mutation.isPending, mutate, dataset, model, autoCrop])

  const openEntry = useCallback(
    (entry: SessionEntry) => {
      setDataset(entry.response.dataset)
      setProbeState(entry.probe)
      setPendingAuto(null)
      setActiveId(entry.response.id)
      reset()
    },
    [setDataset, reset],
  )

  // Deep link from the gallery: /?sample=<id>&dataset=<dataset1|dataset2>
  useEffect(() => {
    const sampleParam = searchParams.get('sample')
    if (sampleParam === null) return
    const datasetParam = searchParams.get('dataset')
    const target: DatasetId = datasetParam === 'dataset1' || datasetParam === 'dataset2' ? datasetParam : dataset
    const sampleId = Number(sampleParam)
    if (sampleParam !== '' && Number.isInteger(sampleId) && sampleId >= 0) {
      setDataset(target)
      setProbeState({
        kind: 'sample',
        dataset: target,
        sample: {
          sample_id: sampleId,
          identity: '',
          display_name: '',
          url: `/api/datasets/${target}/images/${sampleId}`,
          split: 'held_out',
        },
      })
      setActiveId(null)
      setPendingAuto({ sampleId, dataset: target })
    }
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        next.delete('sample')
        next.delete('dataset')
        return next
      },
      { replace: true },
    )
    // Runs when the URL changes; the other values are read at that moment on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  // Run the deep-linked sample once, as soon as its reference set is ready.
  const pendingDatasetReady =
    pendingAuto !== null && datasets.data?.find((item) => item.id === pendingAuto.dataset)?.status === 'ready'
  useEffect(() => {
    if (!pendingAuto || !pendingDatasetReady) return
    if (probeState?.kind !== 'sample' || probeState.sample.sample_id !== pendingAuto.sampleId) return
    setPendingAuto(null)
    mutate({ probe: probeState, dataset: pendingAuto.dataset, model, autoCrop })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAuto, pendingDatasetReady])

  return {
    dataset,
    model,
    summary,
    datasetsLoading: datasets.isLoading,
    datasetsError: datasets.isError ? apiErrorMessage(datasets.error) : null,
    ready,
    faceDetection: health.data ? health.data.face_detection_available : null,
    /** The health check failed, so it is not known whether the server can detect faces */
    faceDetectionUnknown: health.isError,
    probe,
    selectFile,
    selectSample,
    clearProbe,
    autoCrop,
    setAutoCrop,
    run,
    isPending: mutation.isPending,
    awaitingAutoRun: pendingAuto !== null && summary?.status !== 'error' && !datasets.isError,
    // An error belongs to the reference set it was raised on.
    error:
      mutation.isError && mutation.variables?.dataset === dataset ? apiErrorMessage(mutation.error, dataset) : null,
    active,
    history,
    openEntry,
  }
}

export type IdentifyState = ReturnType<typeof useIdentify>
