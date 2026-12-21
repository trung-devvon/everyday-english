/** @param {string} value */
export function normalizeSearch(value) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').trim()
}

function searchTerms(value) {
  return normalizeSearch(value).match(/[\p{L}\p{N}]+/gu) ?? []
}

/**
 * @template {{ kind: string, domains: string[], level?: string | null, search: string }} Entry
 * @param {Entry[]} entries
 * @param {{ query?: string, kind?: string, domain?: string, level?: string }} [filters]
 */
export function filterIndex(entries, { query = '', kind, domain, level } = {}) {
  const terms = searchTerms(query)
  return entries.filter(entry => {
    if (kind && entry.kind !== kind) return false
    if (domain && !entry.domains.includes(domain)) return false
    if (level && entry.level !== level) return false
    return terms.every(term => ` ${entry.search}`.includes(` ${term}`))
  })
}

/**
 * @template {{ label: string, meaning: string }} Entry
 * @param {Entry[]} entries
 */
export function prepareSearchIndex(entries) {
  return entries.map(entry => ({
    ...entry,
    labelSearch: searchTerms(entry.label).join(' '),
    meaningSearch: searchTerms(entry.meaning).join(' '),
  }))
}

/**
 * @template {{ labelSearch: string, meaningSearch: string, kind: string, domains: string[], level?: string | null, search: string }} Entry
 * @param {Entry[]} entries
 * @param {{ query: string, kind?: string, domain?: string, level?: string }} filters
 * @returns {Entry[]}
 */
export function rankResults(entries, filters) {
  const matches = filterIndex(entries, filters)
  const query = searchTerms(filters.query).join(' ')
  if (!query) return matches

  function rank({ labelSearch, meaningSearch }) {
    if (labelSearch === query) return 0
    if (meaningSearch === query) return 1
    if (labelSearch.startsWith(query)) return 2
    if (meaningSearch.startsWith(query)) return 3
    if ((' ' + labelSearch).includes(' ' + query)) return 4
    if ((' ' + meaningSearch).includes(' ' + query)) return 5
    return 6
  }

  /** @type {Entry[][]} */
  const byRank = Array.from({ length: 7 }, () => [])
  for (const entry of matches) byRank[rank(entry)].push(entry)
  return byRank.flat()
}
