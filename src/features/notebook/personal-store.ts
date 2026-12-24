import { useEffect, useState } from 'react'
import Dexie, { liveQuery, type Table } from 'dexie'
import { cardSchema, cleanLabel, identity, savedSchema, type CardInput, type Collection, type PersonalCard } from './personal'

// Personal material has its own lifetime and never enters the course progress tables.
const db = new Dexie('everyday-english-personal')
db.version(1).stores({ cards: '++id,&identity' })
type Row = Omit<PersonalCard, 'id'> & { id?: number; identity: string }
const cards: Table<Row, number> = db.table('cards')

export function usePersonalCards(label?: string) {
  const key = label === undefined ? undefined : identity(label)
  const [state, setState] = useState<{ key?: string; data?: PersonalCard[]; error?: boolean }>({})
  useEffect(() => {
    const unavailable = () => setState({ key, error: true })
    // Some private browsing policies hide IndexedDB before liveQuery can subscribe.
    try {
      if (!window.indexedDB) return unavailable()
    } catch {
      return unavailable()
    }
    const timer = window.setTimeout(unavailable, 8000)
    const subscription = liveQuery(async () => {
      const rows = key === undefined ? await cards.reverse().toArray() : await cards.where('identity').equals(key).toArray()
      return rows.map(row => savedSchema.parse(row))
    }).subscribe({
      next: data => { clearTimeout(timer); setState({ key, data }) },
      error: () => { clearTimeout(timer); unavailable() },
    })
    return () => { clearTimeout(timer); subscription.unsubscribe() }
  }, [key])
  return state.key === key ? state : {}
}

export async function saveCard(input: CardInput, original?: PersonalCard) {
  const card = cardSchema.parse({ ...input, label: cleanLabel(input.label) })
  const key = identity(card.label)
  return db.transaction('rw', cards, async () => {
    const existing = await cards.get({ identity: key })
    if (existing && existing.id !== original?.id) return 'duplicate'
    const previous = original && await cards.get(original.id)
    if (original && previous?.updated !== original.updated) return 'changed'
    const updated = Math.max(Date.now(), (previous?.updated ?? 0) + 1)
    const samePrompt = previous && previous.label === card.label && previous.meaning === card.meaning && previous.kind === card.kind
    await cards.put({
      ...card, identity: key, updated,
      ...(samePrompt && { studyRevision: previous.studyRevision ?? previous.updated }),
      ...(original && { id: original.id }),
      ...(previous?.identity === key && { review: previous.review }),
    })
    return 'saved'
  })
}

export async function addToCollections(ids: number[], selected: Collection[]) {
  if (!selected.length || !ids.length) return
  await db.transaction('rw', cards, async () => {
    // Read the latest versions inside the transaction to retain edits and ratings from other tabs.
    const rows = await cards.bulkGet(ids)
    const updates: Row[] = []
    for (const row of rows) {
      if (!row) continue
      const card = savedSchema.parse(row)
      if (selected.every(id => card.collections.includes(id))) continue
      updates.push({
        ...row, collections: [...new Set([...card.collections, ...selected])],
        studyRevision: card.studyRevision ?? card.updated,
        updated: Math.max(Date.now(), card.updated + 1),
      })
    }
    if (updates.length) await cards.bulkPut(updates)
  })
}

export async function removeCard(card: PersonalCard) {
  await db.transaction('rw', cards, async () => {
    if ((await cards.get(card.id))?.updated !== card.updated) throw new Error('Changed card')
    await cards.delete(card.id)
  })
}

export async function saveReview(card: PersonalCard, review: NonNullable<PersonalCard['review']>) {
  await db.transaction('rw', cards, async () => {
    if ((await cards.get(card.id))?.updated !== card.updated) throw new Error('Changed card')
    await cards.update(card.id, { review })
  })
}
