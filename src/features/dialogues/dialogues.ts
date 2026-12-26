import { z } from 'zod/mini'

export const characters = {
  Trung: { gender: 'Nam', pronoun: 'anh' },
  Mio: { gender: 'Nữ', pronoun: 'em' },
  Huy: { gender: 'Nam', pronoun: 'anh' },
  Nam: { gender: 'Nam', pronoun: 'em' },
  An: { gender: 'Nữ', pronoun: 'chị' },
  Linh: { gender: 'Nữ', pronoun: 'em' },
} as const
export type Speaker = keyof typeof characters
const speaker = z.enum(Object.keys(characters) as Speaker[])
const level = z.enum(['easy', 'medium', 'hard'])
const domain = z.enum(['daily', 'company', 'travel', 'client', 'it_interview'])
const filters = z.object({ level, domain: z.optional(domain) })
export type Filters = z.infer<typeof filters>

const text = z.string().check(z.trim(), z.minLength(1), z.maxLength(300))
const english = text.check(z.regex(/[a-z]/i))
const turn = z.object({
  speaker,
  en: english,
  vi: text,
})
const dialogue = z.object({
  id: z.string().check(z.regex(/^[a-z0-9-]+$/)),
  domain,
  level,
  title: text,
  titleEn: english,
  turns: z.array(turn).check(z.minLength(8), z.maxLength(12), z.refine(lines =>
    lines.length >= 2 &&
    (characters[lines[0].speaker].pronoun === 'em') !== (characters[lines[1].speaker].pronoun === 'em') &&
    lines.every((line, i) => line.speaker === lines[i % 2].speaker))),
})
const library = z.array(dialogue).check(z.refine(items => new Set(items.map(d => d.id)).size === items.length))

export function parseDialogues(value: unknown, expectedLevel?: Filters['level']) {
  const data = library.parse(value)
  if (expectedLevel && data.some(item => item.level !== expectedLevel)) throw new Error('Unexpected dialogue level')
  return data.map(item => ({
    ...item,
    roles: [item.turns[0].speaker, item.turns[1].speaker],
  }))
}

export type Dialogue = ReturnType<typeof parseDialogues>[number]
export const storageKey = 'everyday-english:dialogues:v1'
export const filterKey = storageKey + ':filters'

export function readFilters(): Filters {
  try {
    return filters.parse(JSON.parse(localStorage.getItem(filterKey) ?? 'null'))
  } catch {
    return { level: 'easy' }
  }
}

const run = z.object({
  sent: z.array(text),
  waiting: z.optional(z.boolean()),
  completed: z.optional(z.boolean()),
  draft: z.string().check(z.maxLength(300)),
  hint: z.literal([0, 1, 2]),
})
export type Run = z.infer<typeof run>
export const fresh: Run = { sent: [], draft: '', hint: 0 }

export function typingDelay(message: string) {
  return 1000 + Math.min(500, message.trim().length * 8)
}

// A saved draft (including older saves without a waiting flag) already saw the incoming message.
export function incomingLine(history: Dialogue['turns'], role: string, saved?: Run) {
  const last = history.at(-1)
  return last && last.speaker !== role && (!saved || saved.waiting) ? last : undefined
}

const stored = z.object({ id: z.string(), role: z.string(), runs: z.record(z.string(), z.unknown()) })
export type Progress = { id: string; role: Speaker; runs: Record<string, Run> }

export function roleKey(item: Dialogue, role: string) {
  return item.id + ':' + role
}

// Stop immediately before the next line the learner must type. This also
// reveals the partner's closing line when the learner started the dialogue.
export function sceneFor(item: Dialogue, role: string, sent: number) {
  const lines = item.turns.filter(t => t.speaker === role)
  const current = lines[sent]
  const history = current ? item.turns.slice(0, item.turns.indexOf(current)) : item.turns
  return { current, history, total: lines.length }
}

export function roleComplete(item: Dialogue, role: Speaker, record?: Run) {
  return !!record && (record.completed || (!record.waiting && !sceneFor(item, role, record.sent.length).current))
}

export function restartRole(item: Dialogue, role: Speaker, runs: Progress['runs']): Progress {
  const key = roleKey(item, role)
  const next = {
    ...fresh,
    waiting: item.turns[0].speaker !== role,
    completed: roleComplete(item, role, runs[key]),
  }
  return { id: item.id, role, runs: { ...runs, [key]: next } }
}

export function restore(items: Dialogue[], value: unknown, topic?: Dialogue['domain']): Progress {
  const saved = stored.safeParse(value).data
  const choices = topic ? items.filter(item => item.domain === topic) : items
  const selected = choices.find(item => item.id === saved?.id) ?? choices[0] ?? items[0]
  const role = selected.roles.find(name => name === saved?.role) ?? selected.roles[1]
  const runs: Progress['runs'] = {}
  if (saved) {
    for (const item of items) {
      for (const speaker of item.roles) {
        const key = roleKey(item, speaker)
        const record = run.safeParse(saved.runs[key]).data
        if (!record) continue
        const lines = item.turns.filter(t => t.speaker === speaker)
        if (record.sent.every((line, i) => line === lines[i]?.en)) runs[key] = record
      }
    }
  }
  return { id: selected.id, role, runs }
}

export function progressKey(level: Filters['level']) {
  // The original six dialogues and their drafts belong to the easy pack.
  return level === 'easy' ? storageKey : storageKey + ':' + level
}

export function resume(items: Dialogue[], filters: Filters) {
  try {
    return restore(items, JSON.parse(localStorage.getItem(progressKey(filters.level)) ?? 'null'), filters.domain)
  } catch {
    return restore(items, null, filters.domain)
  }
}
