import { z } from 'zod/mini'

const text = z.string().check(z.minLength(1))
const example = z.looseObject({
  id: text, en: text, vi: text, domain: text,
  cloze_en: z.optional(text),
  cloze_answer: z.optional(text),
})
const quiz = z.object({
  target: z.enum(['meaning_vi', 'cloze_answer']),
  example_id: z.optional(text),
  distractors: z.array(text).check(z.length(3)),
  hint: z.optional(text),
})
const entry = {
  id: text,
  meaning_vi: text,
  examples: z.array(example),
  ipa: z.nullish(z.string()),
  quiz: z.optional(quiz),
}

const situation = z.looseObject({
  id: text,
  title_vi: text,
  domain: z.enum(['daily', 'company', 'client', 'it_interview', 'travel']),
  level: text,
  transfer_example_id: z.optional(text),
  entries: z.array(z.looseObject({ ...entry, word: text, usage_note_vi: z.optional(z.string()) })).check(z.minLength(1)),
  phrase: z.looseObject({ ...entry, phrase: text, common_mistake: z.optional(z.string()) }),
  turns: z.array(example).check(z.minLength(1)),
})

const studyDay = z.object({
  week: z.number(),
  day: z.number(),
  goal: z.string(),
  situations: z.array(situation),
})

export type StudyDay = z.infer<typeof studyDay>

export function parseStudyDay(value: unknown, week: number, day: number): StudyDay {
  const parsed = studyDay.parse(value)
  if (parsed.week !== week || parsed.day !== day) throw new Error('Unexpected study day')
  return parsed
}
