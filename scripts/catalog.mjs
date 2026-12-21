import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { normalizeSearch } from '../src/features/catalog/search-index.js'

export const catalogSources = ['vocabulary', 'collocations']
  .map(name => new URL(`../data/${name}.json`, import.meta.url))

const shardSize = 50

export function buildCatalog() {
  const [words, phrases] = catalogSources.map(url => JSON.parse(readFileSync(url, 'utf8')))
  const index = []
  const files = new Map()
  for (const [kind, cards] of [
    ['word', words.groups.flatMap(group => group.words)],
    ['phrase', phrases.groups.flatMap(group => group.collocations)],
  ]) {
    for (let offset = 0; offset < cards.length; offset += shardSize) {
      const group = cards.slice(offset, offset + shardSize)
      const json = JSON.stringify(Object.fromEntries(group.map(card => [card.id, card])))
      const hash = createHash('sha256').update(json).digest('hex').slice(0, 16)
      const shard = `detail-${kind}-${offset / shardSize}-${hash}.json`
      files.set(shard, json)
      for (const card of group) {
        const label = card.word ?? card.phrase
        const meaning = card.meaning_vi
        index.push({
          id: card.id,
          label,
          meaning,
          kind,
          domains: card.domains,
          level: card.level,
          search: normalizeSearch(`${label} ${meaning}`).replace(/[^\p{L}\p{N}]+/gu, ' '),
          shard,
        })
      }
    }
  }
  files.set('index.json', JSON.stringify(index))
  return { index, files }
}
