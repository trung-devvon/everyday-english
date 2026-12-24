import assert from 'node:assert/strict'
import test from 'node:test'
import { buildStudyDays } from './lesson-data.mjs'
import { parseStudyDay } from '../src/features/lessons/study-day.ts'
import { advanceRound, challenge, dictation, retryRound, startRound, restoreRound } from '../src/features/practice/questions.ts'

const days = buildStudyDays().flatMap(week => week.days)
  .map(day => parseStudyDay(day, day.week, day.day))
const questions = challenge(days[0].situations[0])

test('every five-question round uses the exact quiz, dialogue and transfer example for that scene', () => {
  for (const scene of days.flatMap(day => day.situations)) {
    const round = challenge(scene)
    assert.deepEqual(round.map(q => q.kind), ['meaning', 'meaning', 'phrase', 'order', 'cloze'])
    assert.equal(new Set(round.map(q => q.id)).size, round.length)
    for (const [index, card] of [...scene.entries, scene.phrase].entries()) {
      const item = round[index]
      assert.deepEqual(item.choices.slice(1), card.quiz.distractors)
      assert.equal(new Set(item.choices).size, 4)
      if (card.word) assert.equal(item.answer, card.meaning_vi)
      else assert.equal(item.example.id, card.quiz.example_id)
    }
    for (const item of [round[2], round[4]]) {
      assert.equal(item.prompt.replace('___', item.answer), item.example.en)
    }
    assert.equal(round[4].example.id, scene.transfer_example_id)
    assert.equal(round[3].answer, scene.turns.at(-1).en)
    const words = startRound(round, [round[3].id]).options
    assert.deepEqual(words.sort(), round[3].answer.split(/\s+/).sort())
  }
})

test('dictation preserves all turns and does not expose the answer in the prompt', () => {
  for (const day of days) {
    const items = dictation(day)
    assert.deepEqual(items.map(item => item.answer), day.situations.flatMap(scene => scene.turns.map(turn => turn.en)))
    assert.ok(items.every(item => !item.prompt.includes(item.answer) && item.hint === item.example.vi))
  }
})

test('resume keeps shuffled choices, incorrect responses, drafts, retries and completed rounds', () => {
  const first = startRound(questions)
  first.draft = first.options.find(option => option !== questions[0].answer)
  first.revisit.push(questions[0].id)
  assert.deepEqual(restoreRound(questions, first), first)
  const retry = startRound(questions, first.revisit)
  assert.equal(retry.queue.length, 1)
  assert.deepEqual(retry.revisit, [])
  const last = startRound(questions, [questions.at(-1).id])
  last.draft = questions.at(-1).answer.slice(0, 2)
  assert.deepEqual(restoreRound(questions, last), last)
  const done = startRound(questions, first.queue, first.queue.length, first.revisit)
  assert.deepEqual(restoreRound(questions, done), done)
})

test('the last answer saves a completed score and preserves mistakes on a one-question retry', () => {
  const id = questions[0].id
  const retry = retryRound(questions, [id])
  const wrong = retry.options.find(option => option !== questions[0].answer)
  const done = advanceRound(questions, { ...retry, draft: wrong, revisit: [id] })
  assert.equal(done.position, done.queue.length)
  assert.deepEqual(done.revisit, [id])
  assert.equal(done.retry, true)
  assert.deepEqual(restoreRound(questions, done), done)
  const last = startRound(questions, undefined, questions.length - 1)
  const perfect = advanceRound(questions, { ...last, draft: questions.at(-1).answer })
  assert.equal(perfect.position, questions.length)
  assert.deepEqual(perfect.revisit, [])
  assert.deepEqual(restoreRound(questions, perfect), perfect)
})

test('invalid local progress safely starts a new round', () => {
  const run = startRound(questions)
  for (const broken of [null, {}, { ...run, position: -1 }, { ...run, queue: [] }, { ...run, options: [] }, { ...run, picked: [99] }]) {
    const next = restoreRound(questions, broken)
    assert.equal(next.position, 0)
    assert.equal(next.options.length, 4)
    assert.deepEqual(next.picked, [])
  }
})

test('legacy full-answer hints are cleared without losing a dictation draft or review flag', () => {
  for (const tasks of [dictation(days[0]), [dictation(days[0])[1]], [questions.at(-1)]]) {
    const saved = startRound(tasks)
    saved.draft = tasks[0].answer.slice(0, 3)
    saved.revisit = [tasks[0].id]
    saved.hint = 2
    assert.deepEqual(restoreRound(tasks, saved), { ...saved, hint: 0 })
    saved.hint = 1
    assert.deepEqual(restoreRound(tasks, saved), saved)
  }
})

test('ordering keeps repeated tokens distinct and rejects a false completion', () => {
  const task = days.flatMap(day => day.situations).map(scene => challenge(scene)[3]).find(item => {
    const words = item.answer.split(/\s+/)
    return words.length > new Set(words).size
  })
  const run = startRound([task])
  for (const word of task.answer.split(/\s+/)) {
    run.picked.push(run.options.findIndex((option, index) => option === word && !run.picked.includes(index)))
  }
  assert.deepEqual(restoreRound([task], run), run)
  run.picked[0] = run.picked[1]
  assert.deepEqual(restoreRound([task], run).picked, [])
})
