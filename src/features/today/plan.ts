import { z } from 'zod/mini'
import type { Stage } from '../lessons/learning-path'

export const cardGoal = 5
const plan = z.object({
  date: z.string(),
  lesson: z.nullable(z.number().check(z.int(), z.positive())),
  cards: z.array(z.string().check(z.minLength(1))).check(z.maxLength(cardGoal)),
  practice: z.boolean(),
})
export type Plan = z.infer<typeof plan>
export type Activity = { kind: 'lesson'; number: number } | { kind: 'card'; id: string } | { kind: 'practice' }

export function localDate(now: Date) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-')
}

export function restorePlan(value: unknown, date: string): Plan {
  const saved = plan.safeParse(value)
  if (!saved.success || saved.data.date !== date) return { date, lesson: null, cards: [], practice: false }
  return { ...saved.data, cards: [...new Set(saved.data.cards)] }
}

export function record(plan: Plan, activity: Activity): Plan {
  switch (activity.kind) {
    case 'lesson': return { ...plan, lesson: plan.lesson ?? activity.number }
    case 'practice': return { ...plan, practice: true }
    case 'card':
      if (plan.cards.length >= cardGoal || plan.cards.includes(activity.id)) return plan
      return { ...plan, cards: [...plan.cards, activity.id] }
  }
}

export function findRetry(stages: Stage[], count: (key: string) => number) {
  for (const stage of stages) {
    for (const [index, scene] of (stage.scenes ?? []).entries()) {
      const size = count(scene)
      if (size) return { stage, index, size, kind: 'challenge' as const }
    }
    const size = count('dictation:' + stage.id)
    if (size) return { stage, index: 0, size, kind: 'dictation' as const }
  }
  return null
}
