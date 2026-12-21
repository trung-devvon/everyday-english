import { parseArgs } from 'node:util'
import { buildCatalog } from './catalog.mjs'
import { filterIndex } from '../src/features/catalog/search-index.js'

try {
  const { values } = parseArgs({
    options: {
      stats: { type: 'boolean' },
      query: { type: 'string' },
      id: { type: 'string' },
      domain: { type: 'string' },
      kind: { type: 'string' },
      level: { type: 'string' },
      limit: { type: 'string', default: '5' },
    },
  })
  const limit = Number(values.limit)
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
    throw new Error('--limit phải là số nguyên từ 1 đến 20')
  }
  const { index, files } = buildCatalog()
  if (values.stats) {
    console.log(JSON.stringify({
      words: index.filter(item => item.kind === 'word').length,
      phrases: index.filter(item => item.kind === 'phrase').length,
      indexBytes: Buffer.byteLength(files.get('index.json')),
      detailFiles: files.size - 1,
      largestDetailBytes: Math.max(...[...files].filter(([name]) => name !== 'index.json').map(([, body]) => Buffer.byteLength(body))),
    }))
  } else if (values.id) {
    const entry = index.find(item => item.id === values.id)
    if (!entry) throw new Error('Không tìm thấy ID')
    console.log(JSON.stringify(JSON.parse(files.get(entry.shard))[entry.id]))
  } else {
    const matches = filterIndex(index, values)
    const results = matches.slice(0, limit).map(({ search, shard, ...entry }) => entry)
    console.log(JSON.stringify({ total: matches.length, results }))
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
