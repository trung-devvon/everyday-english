import test from 'node:test'
import assert from 'node:assert/strict'
import { cardGoal, findRetry, localDate, record, restorePlan } from '../src/features/today/plan.ts'
import { applyRating, dayMs, getDailyReviewSession, getReviewQueue } from '../src/features/flashcards/review-schedule.js'
import { retryCount, retryRound, startRound, restoreRound } from '../src/features/practice/questions.ts'

test('today rolls over at local midnight, including year changes', () => {
  const late = localDate(new Date(2026, 11, 31, 23, 59))
  const next = localDate(new Date(2027, 0, 1, 0, 0))
  assert.equal(late, '2026-12-31')
  assert.equal(next, '2027-1-1')
  let plan = restorePlan(null, late)
  plan = record(plan, { kind: 'lesson', number: 4 })
  plan = record(plan, { kind: 'practice' })
  assert.deepEqual(restorePlan(JSON.parse(JSON.stringify(plan)), late), plan)
  assert.deepEqual(restorePlan(plan, next), { date: next, lesson: null, practice: false, cards: [] })
})

test('daily goals count distinct cards and ignore malformed saved progress', () => {
  const empty = restorePlan({}, 'today')
  assert.deepEqual(restorePlan({ ...empty, practice: 'yes' }, 'today'), empty)
  assert.deepEqual(restorePlan({ ...empty, cards: ['a', 'a'] }, 'today').cards, ['a'])
  let plan = record(empty, { kind: 'card', id: 'a' })
  assert.equal(record(plan, { kind: 'card', id: 'a' }).cards.length, 1)
  for (let n = 1; n <= 10; n++) plan = record(plan, { kind: 'card', id: String(n) })
  assert.equal(plan.cards.length, cardGoal)
  assert.equal(record(record(plan, { kind: 'lesson', number: 4 }), { kind: 'lesson', number: 5 }).lesson, 4)
})

test('daily flashcards fill the goal beyond the single due card and resume from saved progress', () => {
  const now = dayMs
  const deck = ['new-word', 'new-phrase', 'future-word', 'due-phrase', 'legacy-word', 'new-word-2']
    .map(id => ({ card: { id } }))
  let progress = {
    rememberedIds: ['legacy-word'],
    reviews: { 'due-phrase': { interval: 1, dueAt: now }, 'future-word': { interval: 4, dueAt: now + dayMs } },
  }
  let plan = restorePlan(null, 'today')
  assert.deepEqual(getReviewQueue(deck.filter(({ card }) => progress.reviews[card.id]), progress, now).session, ['due-phrase'])

  const session = getDailyReviewSession(deck, progress, now, plan.cards, cardGoal)
  assert.deepEqual(session, ['due-phrase', 'new-word', 'new-phrase', 'new-word-2', 'future-word'])

  progress = applyRating(progress, session[0], 'good', now)
  plan = record(plan, { kind: 'card', id: session[0] })
  const saved = restorePlan(JSON.parse(JSON.stringify(plan)), 'today')
  assert.equal(saved.cards.length, 1)
  assert.deepEqual(getDailyReviewSession(deck, progress, now, saved.cards, cardGoal), session.slice(1))

  for (const id of session.slice(1)) plan = record(plan, { kind: 'card', id })
  assert.equal(plan.cards.length, cardGoal)
  assert.deepEqual(getDailyReviewSession(deck, progress, now, plan.cards, cardGoal), [])
})

test('review targets a finished round or unfinished retry without discarding normal drafts', () => {
  const questions = [{ id: 'a', kind: 'cloze' }, { id: 'b', kind: 'cloze' }]
  const regular = startRound(questions, ['a', 'b'], 1, ['a'])
  assert.equal(retryCount(regular), 0)
  assert.equal(retryCount({ revisit: ['x'] }), 0)
  const completed = startRound(questions, ['a', 'b'], 2, ['b'])
  assert.equal(retryCount(completed), 1)
  const retry = restoreRound(questions, retryRound(questions, completed.revisit))
  assert.deepEqual(retry.queue, ['b'])
  assert.equal(retryCount(retry), 1)
  const stage = { id: '1-1', scenes: ['one', 'two'] }
  assert.equal(findRetry([stage], () => 0), null)
  assert.deepEqual(findRetry([stage], id => id === 'two' ? retryCount(retry) : 0),
    { stage, index: 1, size: 1, kind: 'challenge' })
  assert.equal(findRetry([stage], id => id === 'dictation:1-1' ? 2 : 0).kind, 'dictation')
})
