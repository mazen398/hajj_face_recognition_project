// Data hooks and sorting for the reference gallery.
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/hooks/use-platform'
import { t } from '@/i18n'
import { api, ApiError } from '@/lib/api'
import { datasetLabel, stageLabel } from '@/lib/format'
import type { DatasetId, IdentityItem, ModelId } from '@/lib/types'

export const MODEL_ORDER: ModelId[] = ['pca_knn', 'pca_lda_knn', 'lbph']

/** Short labels for the tiny bars on a card (algorithm acronyms, the same in every language) */
export const MODEL_SHORT: Record<ModelId, string> = {
  pca_knn: 'PCA',
  pca_lda_knn: 'LDA',
  lbph: 'LBPH',
}

/** Cards revealed per step */
export const PAGE_SIZE = 48
/** Identities requested per API call */
const FETCH_LIMIT = 200

export type SortKey = 'name' | 'photos' | 'hardest' | 'easiest'

/** Read at render time, so the labels follow the current language. */
export const SORT_LABELS: Record<SortKey, string> = {
  get name() {
    return t('gallery:toolbar.sortOptions.name')
  },
  get photos() {
    return t('gallery:toolbar.sortOptions.photos')
  },
  get hardest() {
    return t('gallery:toolbar.sortOptions.hardest')
  },
  get easiest() {
    return t('gallery:toolbar.sortOptions.easiest')
  },
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * The API searches the English display name and the identity id only. An
 * operator typing in Arabic writes "الشخص 07" (or with Arabic-Indic digits):
 * the Arabic word is dropped so the number still finds the subject, and the
 * word on its own searches for the English "Subject".
 */
export function toApiSearch(search: string): string {
  const query = search
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .trim()
  const arabicWord = t('common:identity.subject', { lng: 'ar', number: '' }).trim()
  const bare = arabicWord.replace(/^ال/, '')
  if (!bare) return query
  const match = new RegExp(`^(?:ال)?${escapeRegExp(bare)}(?:\\s+(.*))?$`).exec(query)
  if (!match) return query
  const rest = (match[1] ?? '').trim()
  return rest || t('common:identity.subject', { lng: 'en', number: '' }).trim()
}

/**
 * Error text for the operator. The API answers in English: what can be
 * recognised from the status is rebuilt in the current language, anything
 * else falls back to the server's own message.
 */
export function errorMessage(error: Error, dataset?: DatasetId): string {
  if (error instanceof ApiError) {
    if (error.status === 0) return t('common:errors.unreachable')
    if (error.status === 503) {
      const preparing = /^(.*) is still being prepared: (.*)$/.exec(error.message)
      if (preparing) {
        return t('gallery:errors.preparing', {
          dataset: dataset ? datasetLabel(dataset) : preparing[1],
          stage: stageLabel(preparing[2]),
        })
      }
    }
  }
  return error.message
}

export function useDebounced<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

/**
 * Every identity that matches the search. The API pages its answer; all pages
 * are collected here so that sorting applies to the whole result, not to
 * whichever part happens to be loaded.
 */
export function useIdentityList(dataset: DatasetId, search: string, enabled: boolean) {
  return useQuery({
    queryKey: ['gallery', 'identities', dataset, search],
    queryFn: async () => {
      const items: IdentityItem[] = []
      let total = 0
      for (let guard = 0; guard < 50; guard += 1) {
        const page = await api.identities(dataset, { search, offset: items.length, limit: FETCH_LIMIT })
        total = page.total
        items.push(...page.items)
        if (page.items.length === 0 || items.length >= total) break
      }
      return { total, items }
    },
    enabled,
    // Keep the previous answer on screen while a new search loads, but never
    // show one reference set's identities under the other set.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === dataset ? previous : undefined,
    staleTime: 60_000,
  })
}

export function useIdentityDetail(dataset: DatasetId, identity: string | null) {
  return useQuery({
    queryKey: queryKeys.identity(dataset, identity ?? ''),
    queryFn: () => api.identity(dataset, identity as string),
    enabled: identity !== null,
    staleTime: Infinity,
  })
}

const byName = (a: IdentityItem, b: IdentityItem) =>
  a.display_name.localeCompare(b.display_name, 'en', { numeric: true })

const meanAccuracy = (item: IdentityItem) => {
  const values = MODEL_ORDER.map((id) => item.accuracy[id]).filter((v): v is number => v !== null && v !== undefined)
  return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0
}

export function sortIdentities(items: IdentityItem[], sort: SortKey, bestModel: ModelId): IdentityItem[] {
  const sorted = [...items]
  if (sort === 'name') return sorted.sort(byName)
  if (sort === 'photos') return sorted.sort((a, b) => b.image_count - a.image_count || byName(a, b))
  const direction = sort === 'hardest' ? 1 : -1
  return sorted.sort((a, b) => {
    const left = a.accuracy[bestModel]
    const right = b.accuracy[bestModel]
    // Identities with no held-out photos have no measured accuracy: always last.
    if (left == null && right == null) return byName(a, b)
    if (left == null) return 1
    if (right == null) return -1
    return direction * (left - right) || direction * (meanAccuracy(a) - meanAccuracy(b)) || byName(a, b)
  })
}
