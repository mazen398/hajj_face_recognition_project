// The dataset and algorithm the operator is working with, shared by every page.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { DatasetId, ModelChoice } from './types'

interface PlatformState {
  dataset: DatasetId
  setDataset: (dataset: DatasetId) => void
  /** 'all' runs the three algorithms side by side */
  model: ModelChoice
  setModel: (model: ModelChoice) => void
}

const PlatformContext = createContext<PlatformState | null>(null)
const STORAGE_KEY = 'hip.selection'

function readStored(): { dataset: DatasetId; model: ModelChoice } {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    return {
      dataset: stored.dataset === 'dataset2' ? 'dataset2' : 'dataset1',
      model: ['pca_knn', 'pca_lda_knn', 'lbph', 'all'].includes(stored.model) ? stored.model : 'all',
    }
  } catch {
    return { dataset: 'dataset1', model: 'all' }
  }
}

export function PlatformProvider({ children }: { children: ReactNode }) {
  const [selection, setSelection] = useState(readStored)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(selection))
    } catch {
      // storage is a convenience only
    }
  }, [selection])

  const value = useMemo<PlatformState>(
    () => ({
      ...selection,
      setDataset: (dataset) => setSelection((current) => ({ ...current, dataset })),
      setModel: (model) => setSelection((current) => ({ ...current, model })),
    }),
    [selection],
  )

  return <PlatformContext.Provider value={value}>{children}</PlatformContext.Provider>
}

export function usePlatform() {
  const context = useContext(PlatformContext)
  if (!context) throw new Error('usePlatform must be used inside PlatformProvider')
  return context
}
