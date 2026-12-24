import assert from 'node:assert/strict'
import test from 'node:test'
import { buildStudyDays } from './lesson-data.mjs'
import { parseStudyDay } from '../src/features/lessons/study-day.ts'
import { blank, feedback, makePrompts, normalize, openSet, restore, savedCount, scope, solvedIds, tabEdit, visibleText } from '../src/features/writing/practice.ts'

const days = buildStudyDays().flatMap(week => week.days)
const first = days.find(day => day.situations.length)
const prompts = makePrompts(first)

test('Tab inserts only a required word gap and leaves the next Tab for navigation', () => {
  const edit = (draft, start = draft.length, end = start) => tabEdit(draft, feedback(draft, 'Hi, Sam!'), start, end)
  assert.deepEqual(edit('Hi'), { value: 'Hi ' })
  assert.deepEqual(edit('Hi,'), { value: 'Hi, ' })
  assert.equal(edit('Hi '), undefined)
  assert.equal(edit('H'), undefined)
  assert.equal(edit('Hi', 1), undefined)
  assert.equal(edit('Hi', 0, 2), undefined)
  assert.equal(edit('Hi, Sam!'), undefined)
})

test('Tab selects the wrong suffix using raw offsets, even after normalized punctuation and spaces', () => {
  const draft = '  Hi,   Sxm'
  const result = feedback(draft, 'Hi, Sam!')
  const edit = tabEdit(draft, result, draft.length, draft.length)
  assert.deepEqual(edit, { selectFrom: draft.indexOf('x') })
  assert.equal(tabEdit(draft, result, edit.selectFrom, draft.length), undefined)
  assert.deepEqual(tabEdit('x', feedback('x', 'a'), 1, 1), { selectFrom: 0 })
  assert.deepEqual(tabEdit('HiSam', feedback('HiSam', 'Hi Sam'), 5, 5), { selectFrom: 2 })
})

test('every scheduled situation uses its own words, phrase and original dialogue', () => {
  for (const day of days) {
    const parsed = parseStudyDay(day, day.week, day.day)
    const items = makePrompts(parsed)
    assert.equal(new Set(items.map(item => item.id)).size, items.length)
    for (const scene of day.situations) {
      const set = scope(items, 'scene', scene.id)
      assert.deepEqual(set.map(item => item.answer), [
        ...scene.entries.map(entry => entry.word), scene.phrase.phrase, ...scene.turns.map(line => line.en),
      ])
      for (const item of set) {
        assert.ok(item.question.trim() && normalize(item.answer))
        if (item.context) {
          const card = [...scene.entries, scene.phrase].find(entry => entry.id === item.id)
          assert.ok(card.examples.some(example => example.cloze_en === item.context
            && normalize(example.cloze_answer) === normalize(item.answer)))
        }
      }
    }
  }
})

test('recognizes capitalization, typographic apostrophes, extra spaces and optional punctuation', () => {
  for (const { answer } of prompts) {
    const variant = answer.toUpperCase().replaceAll("'", '’').replace(/[.,?!]/g, '').replaceAll(' ', '  ')
    assert.equal(normalize(' ' + variant + ' '), normalize(answer))
    assert.notEqual(normalize(answer + answer), normalize(answer))
  }
})

test('only a continuous correct prefix is green, including after a correction', () => {
  const { answer } = prompts.find(p => p.kind === 'phrase' && p.answer.split(' ')[0].length >= 3)
  const start = answer.slice(0, 3)
  const other = prompts.map(p => p.answer[0]).find(letter => !normalize(start).includes(normalize(letter)))
  const typo = other + start.slice(1)
  assert.equal(feedback(start, answer).matched, 3)
  assert.equal(feedback(typo, answer).matched, 0)
  assert.equal(feedback(typo, answer).wrong, true)
  const mixed = feedback(start[0] + other + start.slice(2), answer)
  assert.equal(mixed.matched, 1)
  assert.equal(mixed.prefix, start[0])
  assert.equal(feedback(mixed.prefix + answer.slice(1), answer).solved, true)
})

test('the space between words gets its own cursor and the next word is checked immediately', () => {
  const { answer } = prompts.find(p => p.kind === 'phrase')
  const [first, second] = answer.split(' ')
  assert.equal(feedback(first, answer).needsSpace, true)
  assert.equal(feedback(first + second, answer).wrong, true)
  assert.equal(feedback(first + ' ', answer).word, 2)
  assert.equal(feedback(first + '  ' + second[0], answer).wrong, false)
})

test('all lesson answers can be typed from left to right, with or without optional punctuation', () => {
  for (const day of days) {
    for (const { answer } of makePrompts(day)) {
      for (let i = 0; i <= answer.length; i++) {
        const partial = answer.slice(0, i)
        const state = feedback(partial, answer)
        assert.equal(state.wrong, false)
        assert.equal(state.solved, normalize(partial) === normalize(answer))
      }
      assert.equal(feedback(visibleText(answer), answer).solved, true)
    }
  }
})

test('restores a draft and shares solved prompts between modes without skipping unfinished work', () => {
  const [one, two] = prompts
  const attempts = {
    [one.id]: { ...blank, draft: one.answer, solved: true },
    [two.id]: { ...blank, draft: two.answer.slice(0, 1), hint: 1 },
  }
  const saved = openSet(prompts, 'scene', one.scene.id, attempts)
  assert.deepEqual(solvedIds(saved), [one.id])
  assert.equal(savedCount(saved), 1)
  assert.deepEqual(solvedIds({ ...saved, attempts: { [two.id]: { solved: true } } }), [])
  assert.equal(saved.current, two.id)
  assert.deepEqual(restore(prompts, JSON.parse(JSON.stringify(saved))), saved)
  assert.equal(openSet(prompts, 'word', one.scene.id, attempts).current, two.id)
  assert.equal(restore(prompts, { ...saved, current: null }).current, one.id)
  assert.equal(restore(prompts, null).current, one.id)
  for (const item of scope(prompts, 'scene', one.scene.id)) {
    attempts[item.id] = { ...blank, draft: item.answer, solved: true }
  }
  assert.equal(openSet(prompts, 'scene', one.scene.id, attempts).current, null)
  assert.equal(openSet(prompts, 'word', one.scene.id, attempts).sceneId, first.situations[1].id)
})

test('rejects malformed day data and a mismatched schedule', () => {
  assert.throws(() => parseStudyDay(first, first.week, first.day + 1))
  assert.throws(() => parseStudyDay({ ...first, situations: [{}] }, first.week, first.day))
})
