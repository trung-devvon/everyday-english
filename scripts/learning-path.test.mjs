import assert from 'node:assert/strict'
import test from 'node:test'
import { buildStudyDays, writingPacks } from './lesson-data.mjs'
import { buildPath, complete, nextStage, resolvePath } from '../src/features/lessons/learning-path.ts'
import { blank, makePrompts, openSet, resume, savedCount, writingKey } from '../src/features/writing/practice.ts'
import { parseStudyDay } from '../src/features/lessons/study-day.ts'

const weeks = buildStudyDays()
const stages = buildPath(weeks.map(({ week, days }) => ({
  week,
  days: days.map(day => ({ day: day.day, count: day.situations.length, exercises: makePrompts(day).length })),
})))
const prompts = makePrompts(weeks[0].days[0])
const first = stages[0]

test('topic packs cover the original curriculum once, in order, with independent drafts', () => {
  const all = weeks.flatMap(week => week.days).flatMap(day => day.situations)
  const packs = writingPacks(weeks)
  const keys = new Set(stages.map(stage => writingKey(stage)))
  assert.deepEqual(Object.keys(packs).sort(), [...new Set(all.map(scene => scene.domain))].sort())
  for (const [topic, days] of Object.entries(packs)) {
    const expected = all.filter(scene => scene.domain === topic)
    assert.deepEqual(days.flatMap(day => day.situations.map(s => s.id)), expected.map(s => s.id))
    for (const [i, day] of days.entries()) {
      const key = writingKey(day, topic)
      assert.equal(keys.has(key), false)
      keys.add(key)
      const parsed = parseStudyDay(day, day.week, day.day)
      const source = expected.slice(i * 5, i * 5 + 5)
      const answers = item => [item.id, item.answer, item.question, item.context]
      assert.deepEqual(makePrompts(parsed).map(answers), makePrompts({ situations: source }).map(answers))
    }
  }
})

test('the automatic path skips review dates and visits every lesson once', () => {
  assert.equal(stages.length, weeks.flatMap(w => w.days).filter(d => d.situations.length > 0).length)
  let path = resolvePath(stages, null, null, () => 0)
  for (const stage of stages) {
    assert.equal(path.active, stage.id)
    path = complete(stages, path, stage)
    assert.equal(complete(stages, path, stage), path)
  }
  assert.equal(path.finished.length, stages.length)
  assert.equal(nextStage(stages, stages.at(-1), path.finished), undefined)
})

test('old writing progress and review dates migrate to the next playable stage', () => {
  const saved = openSet(prompts, 'scene', prompts[0].scene.id, Object.fromEntries(
    prompts.map(item => [item.id, { ...blank, solved: true, draft: item.answer }]),
  ))
  const path = resolvePath(stages, {}, first, stage => stage === first ? savedCount(saved) : 0)
  assert.deepEqual(path, { active: stages[1].id, finished: [first.id] })
  const empty = weeks.flatMap(w => w.days).find(day => day.situations.length === 0)
  const next = resolvePath(stages, null, empty, () => 0)
  assert.equal(next.active, stages.find(stage => stage.week > empty.week || (stage.week === empty.week && stage.day > empty.day)).id)
})

test('manual jumps skip finished stages, then wrap to the first gap', () => {
  const saved = { active: stages.at(-1).id, finished: [first.id, first.id, 'unknown'] }
  const path = resolvePath(stages, saved, null, () => assert.fail('unexpected migration'))
  assert.deepEqual(path.finished, [first.id])
  assert.equal(complete(stages, path, stages.at(-1)).active, stages[1].id)
})

test('resuming keeps an unfinished draft but never asks for the same solved prompt again', () => {
  const firstScene = prompts[0].scene
  const attempts = {}
  for (const item of prompts.filter(item => item.scene === firstScene)) {
    const saved = openSet(prompts, 'scene', firstScene.id, attempts)
    attempts[item.id] = { ...blank, draft: item.answer.slice(0, 1) }
    assert.deepEqual(resume(prompts, saved), saved)
    attempts[item.id] = { ...blank, draft: item.answer, solved: true }
    assert.notEqual(resume(prompts, saved).current, item.id)
  }
  const finished = openSet(prompts, 'scene', firstScene.id, attempts)
  assert.equal(finished.current, null)
  assert.equal(resume(prompts, finished).sceneId, prompts.find(item => item.scene !== firstScene).scene.id)
})
