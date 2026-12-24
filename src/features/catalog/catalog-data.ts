import { queryOptions } from '@tanstack/react-query'
import MiniSearch from 'minisearch'
import { z } from 'zod/mini'
import { filterIndex, normalizeSearch, prepareSearchIndex, rankResults } from './search-index'

const entrySchema = z.object({
  id: z.string(),
  label: z.string(),
  meaning: z.string(),
  kind: z.enum(['word', 'phrase']),
  domains: z.array(z.string()),
  level: z.nullish(z.string()),
  search: z.string(),
  shard: z.string(),
})
const cardSchema = z.object({
  ipa: z.nullish(z.string()),
  usage_context: z.nullish(z.string()),
  usage_note_vi: z.nullish(z.string()),
  common_mistake: z.nullish(z.string()),
  examples: z.array(z.object({
    id: z.string(),
    domain: z.nullish(z.string()),
    en: z.string(),
    vi: z.string(),
  })),
})

export type CatalogEntry = z.infer<typeof entrySchema>
type Filters = { query: string; kind: string; level: string; domain: string }

async function fetchCatalog(file: string, signal: AbortSignal): Promise<unknown> {
  const url = new URL(import.meta.env.BASE_URL + 'catalog/' + file, window.location.origin)
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('Catalog HTTP ' + response.status)
  return response.json()
}

export const catalogIndex = queryOptions({
  queryKey: ['catalog', 'index'],
  queryFn: async ({ signal }) => {
    const index = z.array(entrySchema).parse(await fetchCatalog('index.json', signal))
    return {
      entries: prepareSearchIndex(index),
      levels: [...new Set(index.flatMap(item => item.level ? [item.level] : []))].sort(),
    }
  },
  staleTime: 5 * 60_000,
  retry: 1,
})

export function catalogDetail(entry: CatalogEntry | null) {
  return queryOptions({
    queryKey: ['catalog', 'shard', entry?.shard],
    enabled: Boolean(entry),
    queryFn: async ({ signal }) => {
      if (!entry) throw new Error('Missing catalog entry')
      return z.record(z.string(), cardSchema).parse(await fetchCatalog(entry.shard, signal))
    },
    staleTime: Infinity,
    retry: 1,
  })
}

type SearchEntry = ReturnType<typeof prepareSearchIndex<CatalogEntry>>[number]
const typoIndexes = new WeakMap<SearchEntry[], MiniSearch<SearchEntry>>()

export function searchCatalog(entries: SearchEntry[], filters: Filters) {
  const matches = rankResults(entries, filters)
  if (matches.length || normalizeSearch(filters.query).length < 3) {
    return { matches, approximate: false }
  }

  const eligible = new Map<string, SearchEntry>(
    filterIndex(entries, { ...filters, query: '' }).map(entry => [entry.id, entry]),
  )
  if (!eligible.size) return { matches, approximate: false }
  let index = typoIndexes.get(entries)
  if (!index) {
    index = new MiniSearch({
      fields: ['labelSearch', 'meaningSearch'],
      processTerm: normalizeSearch,
    })
    index.addAll(entries)
    typoIndexes.set(entries, index)
  }
  const suggestions = index.search(filters.query, {
    fuzzy: 0.25,
    combineWith: 'AND',
    boost: { labelSearch: 2 },
  }).flatMap(({ id }) => {
    const entry = eligible.get(id)
    return entry ? [entry] : []
  })
  return { matches: suggestions, approximate: suggestions.length > 0 }
}
