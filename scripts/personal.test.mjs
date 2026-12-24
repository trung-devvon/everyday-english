import assert from 'node:assert/strict'
import test from 'node:test'
import {
  cardDefaults, cardSchema, collectionsFor, countCollections, identity, inCollection, inferKind,
  practiceQuestions, savedSchema, studyFilter,
} from '../src/features/notebook/personal.ts'
import { restoreRound, startRound } from '../src/features/practice/questions.ts'
import { feedback } from '../src/features/writing/practice.ts'

function card(id, label, meaning) {
  return savedSchema.parse({ ...cardDefaults({ label, meaning }), id, updated: 1 })
}

test('personal identity ignores spacing, case and apostrophe style while keeping sentence punctuation', () => {
  assert.equal(identity('   SOFTware  engineer '), identity('Software engineer'))
  assert.equal(identity('I’m ready.'), identity("I'm ready."))
  assert.notEqual(identity('Ready?'), identity('Ready.'))
  assert.equal(inferKind('software'), 'word')
  assert.equal(inferKind('software engineer'), 'phrase')
  assert.equal(inferKind('I use this software.'), 'sentence')
  assert.equal(cardDefaults({ label: ' Are   you ready? ' }).label, 'Are you ready?')
  assert.equal(cardDefaults({ label: 'I am', kind: 'sentence' }).kind, 'sentence')
})

test('validates local records before using them in a deck', () => {
  const saved = card(1, 'software', 'Phần mềm')
  for (const label of ['   ', '???', 'a'.repeat(301)]) assert.equal(cardSchema.safeParse({ ...saved, label }).success, false)
  assert.equal(savedSchema.safeParse({ ...saved, review: { dueAt: 500, interval: -1 } }).success, false)
  assert.equal(savedSchema.safeParse({ ...saved, kind: 'bad' }).success, false)
})

test('legacy cards stay unfiled with their rating intact, and duplicate memberships count once', () => {
  const { collections, ...old } = card(1, 'software', 'phần mềm')
  const review = { interval: 4, dueAt: 12345678 }
  const restored = savedSchema.parse({ ...old, review })
  assert.deepEqual(restored.collections, [])
  assert.deepEqual(restored.review, review)
  assert.equal(inCollection(restored, 'unfiled'), true)
  const filed = savedSchema.parse({ ...old, collections: ['technology', 'office', 'technology'] })
  assert.deepEqual(filed.collections, ['technology', 'office'])
  assert.equal(inCollection(filed, 'unfiled'), false)
  assert.equal(savedSchema.safeParse({ ...old, collections: ['unknown'] }).success, false)
  assert.deepEqual(countCollections([filed, card(2, 'travel', 'đi lại')]), {
    all: 2, unfiled: 1, daily: 0, office: 1, technology: 1, travel: 0, interview: 0, communication: 0,
  })
})

test('set filtering and type filtering compose without duplicating cards across sets', () => {
  const cards = [
    { ...card(1, 'check-in', 'quầy làm thủ tục'), collections: ['travel', 'daily'] },
    { ...card(2, 'check in', 'làm thủ tục'), collections: ['travel'] },
    { ...card(3, 'Can I check in?', 'Tôi làm thủ tục được chưa?'), collections: ['travel', 'communication'] },
    { ...card(4, 'log in', 'đăng nhập'), collections: ['technology'] },
  ]
  const selected = cards.filter(c => inCollection(c, 'travel'))
  assert.deepEqual(selected.map(c => c.kind), ['word', 'phrase', 'sentence'])
  assert.deepEqual(practiceQuestions(selected.filter(c => c.kind === 'phrase'), true).map(q => q.answer), ['check in'])
  assert.equal(cards.filter(c => inCollection(c, 'all')).length, 4)
  assert.equal(inferKind("don't"), 'word')
  assert.equal(inferKind('U.S.'), 'word')
  assert.deepEqual(collectionsFor('company'), ['office'])
  assert.deepEqual(collectionsFor('it_interview'), ['interview'])
  assert.deepEqual(collectionsFor(undefined), [])
})

test('draft keys isolate sets and kinds while retaining the original all-cards keys', () => {
  assert.equal(studyFilter('all', ''), 'all')
  assert.equal(studyFilter('all', 'phrase'), 'phrase')
  assert.notEqual(studyFilter('office', 'word'), studyFilter('office', 'phrase'))
  assert.notEqual(studyFilter('office', 'word'), studyFilter('travel', 'word'))
  const before = card(1, 'book', 'sách')
  const after = { ...before, updated: 42, studyRevision: before.updated, collections: ['daily'] }
  assert.equal(practiceQuestions([before], false)[0].id, practiceQuestions([after], false)[0].id)
})

test('personal exercises use the chosen sense and work with sentence spacing, hints and missing translations', () => {
  const cards = [card(1, 'book', 'Đặt chỗ'), card(2, 'I use software.', 'Tôi dùng phần mềm.'), card(3, 'old book', '')]
  const written = practiceQuestions(cards, false)
  assert.deepEqual(written.map(q => q.prompt), ['Đặt chỗ', 'Tôi dùng phần mềm.'])
  assert.equal(feedback('i use software', written[1].answer).solved, true)
  const heard = practiceQuestions(cards, true)
  assert.equal(heard.length, 3)
  assert.equal(heard[0].hint, 'Đặt chỗ')
  assert.equal(heard[2].answer, 'old book')
  assert.ok(heard.every(q => q.kind === 'dictation' && !q.prompt.includes(q.answer)))
})

test('a restored practice draft belongs to the same cards and never survives replacing a card', () => {
  const saved = card(1, 'software', 'Phần mềm')
  const questions = practiceQuestions([saved], false)
  const draft = { ...startRound(questions), draft: 'soft' }
  assert.equal(restoreRound(questions, draft).draft, 'soft')
  const edited = practiceQuestions([{ ...saved, updated: 2, label: 'hardware' }], false)
  assert.equal(restoreRound(edited, draft).draft, '')
})
