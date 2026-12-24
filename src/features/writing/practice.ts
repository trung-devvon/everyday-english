import { z } from 'zod/mini'
import type { StudyDay } from '../lessons/study-day'

export const modes = {
  scene: 'Tình huống',
  word: 'Từ vựng',
  phrase: 'Cụm từ',
  sentence: 'Hội thoại',
}
export type Mode = keyof typeof modes
type Scene = StudyDay['situations'][number]
export type Prompt = {
  id: string
  scene: Scene
  kind: Exclude<Mode, 'scene'>
  question: string
  answer: string
  note?: string
  context?: string
  previousLine?: string
}

function contextFor(examples: Scene['turns'], answer: string, domain: string) {
  const matches = examples.filter(example => example.cloze_en?.includes('___')
    && example.cloze_answer && normalize(example.cloze_answer) === normalize(answer)
    && !normalize(example.cloze_en).includes(normalize(answer)))
  return (matches.find(example => example.domain === domain) ?? matches[0])?.cloze_en
}

export function makePrompts(day: StudyDay): Prompt[] {
  return day.situations.flatMap(scene => [
    ...scene.entries.map(entry => ({
      id: entry.id, scene, kind: 'word' as const,
      question: entry.meaning_vi, answer: entry.word, note: entry.usage_note_vi,
      context: contextFor(entry.examples, entry.word, scene.domain),
    })),
    {
      id: scene.phrase.id, scene, kind: 'phrase' as const,
      question: scene.phrase.meaning_vi, answer: scene.phrase.phrase, note: scene.phrase.common_mistake,
      context: contextFor(scene.phrase.examples, scene.phrase.phrase, scene.domain),
    },
    ...scene.turns.map((line, index) => ({
      id: line.id, scene, kind: 'sentence' as const,
      question: line.vi, answer: line.en, previousLine: scene.turns[index - 1]?.en,
    })),
  ])
}

// Keep the last space while typing so the cursor can move to the next word.
export function visibleText(value: string) {
  return value.normalize('NFC').replace(/[.,!?;:]+(?=\s|$)/g, '').trimStart().replace(/\s+/g, ' ')
}

function fold(value: string) {
  return value.toLowerCase().replace(/[’‘]/g, "'")
}

export function normalize(value: string) {
  return fold(visibleText(value)).trimEnd()
}

export function feedback(draft: string, answer: string) {
  const typed = visibleText(draft)
  const input = fold(typed)
  const target = normalize(answer)
  let matched = 0
  while (matched < target.length && input[matched] === target[matched]) matched++
  const solved = matched === target.length && input.trimEnd() === target
  const wrong = !solved && matched < input.length
  const prefix = typed.slice(0, matched)
  const word = prefix.split(' ').length
  const letter = matched - prefix.lastIndexOf(' ')
  const needsSpace = target[matched] === ' '
  return { typed, prefix, matched, solved, wrong, word, letter, needsSpace }
}

type Feedback = ReturnType<typeof feedback>

// Native selection offsets include punctuation, repeated spaces and combining marks.
export function draftOffset(value: string, cell: number) {
  let offset = value.length
  while (offset > 0 && visibleText(value.slice(0, offset)).length > cell) offset--
  return offset
}

export function tabEdit(draft: string, result: Feedback, start: number | null, end: number | null) {
  // A selection or a caret inside the draft always leaves the field on Tab.
  if (result.solved || start !== end || end !== draft.length) return
  if (result.wrong) return { selectFrom: draftOffset(draft, result.matched) }
  if (result.needsSpace && draft.length < 300) return { value: draft + ' ' }
}

export function typingCue(before: Feedback, after: Feedback, inputType = 'insertText') {
  if (!/^insert(Text|CompositionText|FromComposition|ReplacementText)$/.test(inputType)) return
  if (before.solved || before.typed === after.typed || after.typed.length < before.typed.length) return
  if (after.solved) return 'success'
  if (after.wrong) return before.wrong ? undefined : 'wrong'
  if (after.matched > before.matched && !after.typed.endsWith(' ')) return 'key'
}

const attempt = z.object({
  draft: z.string().check(z.maxLength(300)),
  hint: z.literal([0, 1, 2]),
  missed: z.boolean(),
  solved: z.boolean(),
})
export type Attempt = z.infer<typeof attempt>
export const blank: Attempt = { draft: '', hint: 0, missed: false, solved: false }

const session = z.object({
  mode: z.enum(['scene', 'word', 'phrase', 'sentence']),
  sceneId: z.string(),
  current: z.nullable(z.string()),
  attempts: z.record(z.string(), attempt),
})
export type Session = z.infer<typeof session>

export function writingKey({ week, day }: Pick<StudyDay, 'week' | 'day'>, topic = 'mixed') {
  const scope = topic === 'mixed' ? '' : topic + ':'
  return `everyday-english:writing:v1:${scope}${week}:${day}`
}

export function solvedIds(value: unknown) {
  const saved = session.safeParse(value)
  return saved.success ? Object.keys(saved.data.attempts).filter(id => saved.data.attempts[id].solved) : []
}

export function savedCount(value: unknown) {
  return solvedIds(value).length
}

export function resume(prompts: Prompt[], value: unknown): Session {
  const saved = restore(prompts, value)
  const { mode, sceneId, attempts, current } = saved
  if (current && !attempts[current]?.solved) return saved
  const remaining = openSet(prompts, mode, sceneId, attempts)
  if (remaining.current) return remaining
  const next = prompts.find(item => !attempts[item.id]?.solved)
  return next ? openSet(prompts, 'scene', next.scene.id, attempts) : remaining
}

export function resumeWriting(day: StudyDay, prompts: Prompt[], topic = 'mixed') {
  try {
    return resume(prompts, JSON.parse(localStorage.getItem(writingKey(day, topic)) ?? 'null'))
  } catch {
    return resume(prompts, null)
  }
}

export function scope(prompts: Prompt[], mode: Mode, sceneId: string) {
  return prompts.filter(item => mode === 'scene' ? item.scene.id === sceneId : item.kind === mode)
}

// A prompt has the same progress in a short scene and in a whole-day drill.
export function openSet(prompts: Prompt[], mode: Mode, sceneId: string, attempts: Session['attempts']): Session {
  const remaining = scope(prompts, mode, sceneId).filter(item => !attempts[item.id]?.solved)
  const next = remaining.find(item => item.scene.id === sceneId) ?? remaining[0]
  return { mode, sceneId: next?.scene.id ?? sceneId, current: next?.id ?? null, attempts }
}

export function restore(prompts: Prompt[], value: unknown): Session {
  const saved = session.safeParse(value)
  if (saved.success) {
    const { attempts, mode, sceneId, current } = saved.data
    const items = scope(prompts, mode, sceneId)
    const valid = prompts.every(item => {
      const record = attempts[item.id]
      if (!record) return true
      const result = feedback(record.draft, item.answer)
      if (record.solved && !result.solved) return false
      record.solved = result.solved
      record.missed ||= result.wrong
      return true
    })
    if (valid && items.length && (current === null
      ? items.every(item => attempts[item.id]?.solved)
      : items.some(item => item.id === current && item.scene.id === sceneId))) return saved.data
  }
  return openSet(prompts, 'scene', prompts[0].scene.id, {})
}
