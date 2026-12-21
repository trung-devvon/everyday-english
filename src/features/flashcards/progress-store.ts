import Dexie, { type Table } from 'dexie'
import { create } from 'zustand'
import { z } from 'zod/mini'

const progressSchema = z.object({
  currentId: z.string(),
  rememberedIds: z.array(z.string()),
  positions: z.optional(z.object({ word: z.optional(z.string()), phrase: z.optional(z.string()) })),
  reviews: z.optional(z.record(z.string(), z.object({ dueAt: z.number(), interval: z.number() }))),
})
type Progress = z.infer<typeof progressSchema>
type ProgressRow = Progress & { key: string }

const database = new Dexie('everyday-english')
database.version(1).stores({ flashcardProgress: 'key' })
const table: Table<ProgressRow, string> = database.table('flashcardProgress')
const emptyProgress: Progress = { currentId: '', rememberedIds: [] }

// Only cards that have actually been rated can interrupt the new-card order.
export async function dueDecks() {
  const decks: Record<string, Progress> = {}
  try {
    await table.each(row => {
      const saved = progressSchema.safeParse(row)
      if (saved.success) decks[row.key] = saved.data
    })
  } catch {
    // Browsers without IndexedDB use the same fallback as the deck loader.
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith('everyday-english:flashcards:')) decks[key] = readLegacy(key)
      }
    } catch { /* The current session can still be used. */ }
  }
  return decks
}

function readLegacy(key: string): Progress {
  try {
    const saved = progressSchema.safeParse(JSON.parse(localStorage.getItem(key) ?? 'null'))
    return saved.success ? saved.data : emptyProgress
  } catch {
    return emptyProgress
  }
}

async function saveProgress(key: string, progress: Progress) {
  try {
    await table.put({ key, ...progress })
  } catch {
    try {
      localStorage.setItem(key, JSON.stringify(progress))
    } catch {
      // Progress stays available in the current session.
    }
  }
}

interface ProgressStore {
  decks: Record<string, Progress | undefined>
  load: (key: string) => Promise<void>
  update: (key: string, change: (progress: Progress) => Progress) => void
}

const loading = new Set<string>()
const pendingWrites = new Map<string, Promise<void>>()

function queueSave(key: string, progress: Progress) {
  const pending = pendingWrites.get(key) ?? Promise.resolve()
  const next = pending.then(() => saveProgress(key, progress))
  pendingWrites.set(key, next)
  void next.finally(() => {
    if (pendingWrites.get(key) === next) pendingWrites.delete(key)
  })
}

export const useFlashcardProgress = create<ProgressStore>((set, get) => ({
  decks: {},
  async load(key) {
    if (get().decks[key] || loading.has(key)) return
    loading.add(key)
    try {
      const row = await table.get(key)
      const saved = progressSchema.safeParse(row)
      const progress = saved.success ? saved.data : readLegacy(key)
      set(state => ({ decks: { ...state.decks, [key]: progress } }))
      if (!saved.success && progress !== emptyProgress) queueSave(key, progress)
    } catch {
      set(state => ({ decks: { ...state.decks, [key]: readLegacy(key) } }))
    } finally {
      loading.delete(key)
    }
  },
  update(key, change) {
    const current = get().decks[key]
    if (!current) return
    const progress = change(current)
    set(state => ({ decks: { ...state.decks, [key]: progress } }))
    queueSave(key, progress)
  },
}))
