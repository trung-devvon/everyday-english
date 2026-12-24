import { z } from 'zod/mini'
import type { StudyDay } from '../lessons/study-day'

type Scene = StudyDay['situations'][number]
type Line = Scene['turns'][number]

export type Question = {
  id: string
  kind: 'meaning' | 'phrase' | 'cloze' | 'order' | 'dictation'
  title: string
  prompt: string
  answer: string
  choices?: string[]
  example?: Line
  note?: string
  hint?: string
}

export function challenge(scene: Scene): Question[] {
  const questions: Question[] = []
  const addChoice = (question: Question, distractors: string[]) => {
    const choices = [question.answer, ...distractors]
    if (new Set(choices.map(value => value.toLowerCase().trim())).size === 4) {
      questions.push({ ...question, choices })
    }
  }
  for (const card of scene.entries) {
    if (card.quiz?.target !== 'meaning_vi') continue
    addChoice({
      id: card.id, title: 'Chọn nghĩa phù hợp', kind: 'meaning',
      prompt: card.word, answer: card.meaning_vi, note: card.usage_note_vi,
      example: card.examples.find(ex => ex.domain === scene.domain) ?? card.examples[0],
    }, card.quiz.distractors)
  }

  const { quiz, common_mistake } = scene.phrase
  const phrase = scene.phrase.examples.find(ex => ex.id === quiz?.example_id)
  if (quiz?.target === 'cloze_answer' && phrase?.cloze_en && phrase.cloze_answer) {
    addChoice({
      id: phrase.id, kind: 'phrase', title: 'Chọn từ còn thiếu',
      prompt: phrase.cloze_en, answer: phrase.cloze_answer,
      example: phrase, note: common_mistake, hint: quiz.hint,
    }, quiz.distractors)
  }

  const line = scene.turns.at(-1)
  if (line && line.en.trim().includes(' ')) {
    questions.push({
      id: line.id, kind: 'order', title: 'Xếp lời đáp', prompt: line.vi,
      answer: line.en, example: line, hint: scene.turns.at(-2)?.en,
    })
  }

  const transfer = scene.entries.flatMap(card => card.examples).find(ex => ex.id === scene.transfer_example_id)
  if (transfer?.cloze_en && transfer.cloze_answer) {
    questions.push({
      id: transfer.id, kind: 'cloze', title: 'Điền từ trong ngữ cảnh mới',
      prompt: transfer.cloze_en, answer: transfer.cloze_answer, example: transfer, hint: transfer.vi,
    })
  }
  return questions
}

export function dictation(day: StudyDay): Question[] {
  return day.situations.flatMap(scene => scene.turns.map(line => ({
    id: line.id, kind: 'dictation' as const, title: scene.title_vi,
    prompt: 'Nghe và viết lại câu', answer: line.en, example: line, hint: line.vi,
  })))
}

export function shuffle(values: string[]) {
  const items = [...values]
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const swap = items[i]
    items[i] = items[j]
    items[j] = swap
  }
  return items
}

const roundSchema = z.object({
  retry: z.optional(z.boolean()),
  queue: z.array(z.string()),
  position: z.number().check(z.int(), z.minimum(0)),
  revisit: z.array(z.string()),
  draft: z.string().check(z.maxLength(300)),
  // Older saved rounds used 2 to keep the full answer visible.
  hint: z.pipe(z.literal([0, 1, 2]), z.transform(level => level === 1 ? 1 as const : 0 as const)),
  picked: z.array(z.number().check(z.int(), z.minimum(0))),
  options: z.array(z.string()),
})

export type Round = z.infer<typeof roundSchema>

export function retryCount(value: unknown) {
  const parsed = roundSchema.safeParse(value)
  if (!parsed.success) return 0
  const { queue, position, revisit, retry } = parsed.data
  if (position === queue.length) return revisit.filter(id => queue.includes(id)).length
  return retry && position < queue.length ? queue.length - position : 0
}

export function retryRound(questions: Question[], ids: string[]) {
  return { ...startRound(questions, ids), retry: true }
}

function optionsFor(item: Question) {
  return item.kind === 'order' ? item.answer.trim().split(/\s+/) : item.choices ?? []
}

export function startRound(questions: Question[], queue = questions.map(item => item.id), position = 0, revisit: string[] = []): Round {
  const item = questions.find(q => q.id === queue[position])
  const words = item ? optionsFor(item) : []
  const options = shuffle(words)
  if (item?.kind === 'order' && options.join(' ') === words.join(' ')) options.push(options.shift()!)
  return { queue, position, revisit, options, draft: '', hint: 0, picked: [] }
}

export function advanceRound(questions: Question[], round: Round): Round {
  const next = startRound(questions, round.queue, round.position + 1, round.revisit)
  return round.retry ? { ...next, retry: true } : next
}

export function restoreRound(questions: Question[], value: unknown): Round {
  const parsed = roundSchema.safeParse(value)
  if (parsed.success) {
    const { queue, position, picked, revisit, options, draft } = parsed.data
    const task = questions.find(item => item.id === queue[position])
    const expected = task ? optionsFor(task) : []
    if (queue.length && position <= queue.length && new Set(queue).size === queue.length &&
      queue.every(id => questions.some(item => item.id === id)) &&
      revisit.every(id => queue.includes(id)) && new Set(revisit).size === revisit.length &&
      JSON.stringify([...options].sort()) === JSON.stringify([...expected].sort()) &&
      (!task?.choices || draft === '' || task.choices.includes(draft)) &&
      new Set(picked).size === picked.length && picked.every((index, i) =>
        task?.kind === 'order' && index < options.length && options[index] === expected[i])) return parsed.data
  }
  return startRound(questions)
}
