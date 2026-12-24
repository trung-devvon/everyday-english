import { z } from 'zod/mini'
import type { Question } from '../practice/questions'

export const kinds = { word: 'Từ vựng', phrase: 'Cụm từ', sentence: 'Câu' }
export type Kind = keyof typeof kinds
export const collections = {
  daily: 'Hằng ngày',
  office: 'Công sở',
  technology: 'Công nghệ',
  travel: 'Du lịch',
  interview: 'Phỏng vấn',
  communication: 'Giao tiếp',
}
export type Collection = keyof typeof collections
export type CollectionFilter = Collection | 'all' | 'unfiled'
export const collectionIds = Object.keys(collections) as Collection[]
export const kindIds = Object.keys(kinds) as Kind[]
export const collectionLabels = { ...collections, all: 'Tất cả bộ từ', unfiled: 'Chưa xếp bộ' }

const courseCollections: Record<string, Collection> = {
  daily: 'daily', company: 'office', client: 'communication', travel: 'travel', it_interview: 'interview',
}

export function collectionsFor(domain?: string): Collection[] {
  return domain && Object.hasOwn(courseCollections, domain) ? [courseCollections[domain]] : []
}

// Cards saved before collections were introduced have no memberships yet.
const memberships = z.pipe(z.optional(z.array(z.enum(collectionIds))), z.transform(ids => [...new Set(ids ?? [])]))
const short = z.string().check(z.trim(), z.maxLength(300))
const fields = {
  label: z.string().check(z.trim(), z.minLength(1), z.maxLength(300), z.regex(/[\p{L}\p{N}]/u)),
  kind: z.enum(['word', 'phrase', 'sentence']),
  collections: memberships,
  meaning: z.string().check(z.trim(), z.maxLength(1500)),
  example: short,
  ipa: short,
  pos: short,
  note: z.string().check(z.trim(), z.maxLength(600)),
  source: short,
}
export const cardSchema = z.object(fields)
export type CardInput = z.infer<typeof cardSchema>
export type Seed = Partial<CardInput> & { label: string }

export const savedSchema = z.object({
  ...fields,
  id: z.number().check(z.int(), z.positive()),
  updated: z.number(),
  studyRevision: z.optional(z.number()),
  review: z.optional(z.object({ dueAt: z.number(), interval: z.number().check(z.nonnegative()) })),
})
export type PersonalCard = z.infer<typeof savedSchema>

export function cleanLabel(label: string) {
  return label.normalize('NFC').trim().replace(/\s+/g, ' ')
}

export function identity(label: string) {
  return cleanLabel(label).toLowerCase().replace(/[’‘]/g, "'")
}

export function inferKind(text: string): Kind {
  const label = cleanLabel(text)
  if (/^(?:[a-z]\.){2,}$/i.test(label)) return 'word'
  if (/[.!?]["'”’]?$/.test(label)) return 'sentence'
  return label.includes(' ') ? 'phrase' : 'word'
}

export function cardDefaults(seed: Seed): CardInput {
  return {
    kind: inferKind(seed.label), meaning: '', example: '', ipa: '', pos: '', source: '', note: '',
    ...seed, label: cleanLabel(seed.label), collections: seed.collections ?? [],
  }
}

export function inCollection(card: Pick<CardInput, 'collections'>, id: CollectionFilter) {
  if (id === 'all') return true
  return id === 'unfiled' ? !card.collections.length : card.collections.includes(id)
}

export function countCollections(cards: PersonalCard[]) {
  const counts = { all: cards.length, unfiled: 0, ...Object.fromEntries(collectionIds.map(id => [id, 0])) } as Record<CollectionFilter, number>
  for (const card of cards) {
    if (!card.collections.length) counts.unfiled++
    for (const id of card.collections) counts[id]++
  }
  return counts
}

export function studyFilter(collection: CollectionFilter, kind: Kind | '') {
  // Preserve the old draft keys for users practicing across the entire notebook.
  return (collection === 'all' ? '' : collection + ':') + (kind || 'all')
}

export function practiceQuestions(cards: PersonalCard[], listening: boolean): Question[] {
  return cards.filter(card => listening || card.meaning).map(card => ({
    id: card.id + '-' + (card.studyRevision ?? card.updated),
    kind: listening ? 'dictation' : 'cloze',
    title: kinds[card.kind] + ' · Sổ tay cá nhân',
    prompt: listening ? 'Nghe và viết lại bằng tiếng Anh' : card.meaning,
    answer: card.label,
    hint: listening ? card.meaning : card.label.split(' ').map(word => word[0]).join(' · '),
    note: [card.example, card.note].filter(Boolean).join(' · '),
    example: { id: String(card.id), en: card.label, vi: card.meaning, domain: 'personal' },
  }))
}
