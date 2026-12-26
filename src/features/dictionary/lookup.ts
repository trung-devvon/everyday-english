import { z } from 'zod/mini'
import { dictionaryApi } from './api.js'

const text = z.string().check(z.trim(), z.minLength(1))
const meaning = z.object({
  definition: text,
  definition_lang: z.string(),
  example: z.nullish(z.string()),
  pos: z.nullish(z.string()),
  sub_pos: z.nullish(z.string()),
  source: z.nullish(z.string()),
})
const entry = z.object({
  lang_code: text,
  meanings: z.array(meaning),
  pronunciations: z.nullish(z.array(z.object({ ipa: text, region: z.nullish(z.string()) }))),
  relations: z.nullish(z.array(z.object({ related_word: text, relation_type: text }))),
})
const response = z.discriminatedUnion('exists', [
  z.object({ exists: z.literal(false) }),
  z.object({ exists: z.literal(true), word: text, results: z.array(entry) }),
])

export function normalizeWord(word: string) {
  return word.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function parseLookup(value: unknown, word: string) {
  const data = response.parse(value)
  if (!data.exists) return null
  if (normalizeWord(data.word) !== normalizeWord(word)) throw new Error('Unexpected dictionary word')
  const result = data.results.find(item => item.lang_code === 'en')
  if (!result?.meanings.length) return null
  const groups = new Map<string, z.infer<typeof meaning>[]>()
  for (const item of result.meanings) {
    const label = item.pos?.trim() || 'Nghĩa khác'
    const group = groups.get(label) ?? []
    group.push(item)
    groups.set(label, group)
  }
  return { groups, pronunciations: result.pronunciations ?? [], relations: result.relations ?? [] }
}

export async function lookup(word: string, signal: AbortSignal) {
  const params = new URLSearchParams({ word, lang: 'en' })
  const res = await fetch(dictionaryApi + 'lookup?' + params, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error('Dictionary unavailable')
  return parseLookup(await res.json(), word)
}

export async function suggest(prefix: string, signal: AbortSignal) {
  const res = await fetch(dictionaryApi + 'suggest?' + new URLSearchParams({ q: prefix }), {
    signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]),
  })
  if (!res.ok) throw new Error('Suggestions unavailable')
  return z.object({ suggestions: z.array(text) }).parse(await res.json()).suggestions.slice(0, 5)
}
