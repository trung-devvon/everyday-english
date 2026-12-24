import { z } from 'zod/mini'

interface ScheduleWeek {
  week: number
  days: { day: number; goal: string; count: number; exercises: number; title?: string; scenes?: string[] }[]
}

export function buildPath(schedule: ScheduleWeek[]) {
  return schedule.flatMap(({ week, days }) => days.filter(day => day.count > 0)
    .map(day => ({ ...day, week, id: week + '-' + day.day })))
    .map((stage, index) => ({ ...stage, number: index + 1 }))
}

export type Stage = ReturnType<typeof buildPath>[number]
export const pathSchema = z.object({ active: z.string(), finished: z.array(z.string()) })
export type LearningPath = z.infer<typeof pathSchema>

export const sessionPaths = new Map<string, LearningPath>()
export const pathStorageKey = (topic?: string) => 'everyday-english:path:v2:' + (topic ? 'writing:' + topic : 'lessons')

export function nextStage(stages: Stage[], current: Stage, finished: string[]) {
  const done = new Set(finished)
  return stages.find(stage => stage.number > current.number && !done.has(stage.id))
    ?? stages.find(stage => stage.id !== current.id && !done.has(stage.id))
}

export function complete(stages: Stage[], path: LearningPath, current: Stage): LearningPath {
  if (path.finished.includes(current.id)) return path
  const finished = [...path.finished, current.id]
  const active = nextStage(stages, current, finished)?.id ?? current.id
  return { finished, active }
}

export function resolvePath(stages: Stage[], saved: unknown, legacy: unknown, previousCount: (stage: Stage) => number): LearningPath {
  const parsed = pathSchema.safeParse(saved)
  const ids = new Set(stages.map(stage => stage.id))
  if (parsed.success && ids.has(parsed.data.active)) {
    const finished = [...new Set(parsed.data.finished.filter(id => ids.has(id)))]
    const current = stages.find(stage => stage.id === parsed.data.active)!
    const next = finished.includes(current.id) && nextStage(stages, current, finished)
    return { active: next ? next.id : current.id, finished }
  }

  // Import existing writing progress once, without fetching any lesson files.
  const last = z.object({ week: z.number(), day: z.number() }).safeParse(legacy)
  const start = last.success && stages.find(stage => stage.week > last.data.week ||
    (stage.week === last.data.week && stage.day >= last.data.day))
  const counts = stages.map(stage => previousCount(stage))
  const finished = stages.filter((stage, i) => counts[i] === stage.exercises).map(stage => stage.id)
  const partial = stages.find((stage, i) => counts[i] > 0 && counts[i] < stage.exercises)
  const current = start || partial || stages[0]
  const recommended = finished.includes(current.id) ? nextStage(stages, current, finished) : current
  return { active: recommended?.id ?? current.id, finished }
}
