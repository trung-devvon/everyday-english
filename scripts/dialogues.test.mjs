import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  characters, fresh, incomingLine, parseDialogues, progressKey, restartRole, restore, roleComplete, roleKey, sceneFor, typingDelay,
} from '../src/features/dialogues/dialogues.ts'
import { feedback } from '../src/features/writing/practice.ts'

const levels = ['easy', 'medium', 'hard']
const items = levels.flatMap(level => {
  const suffix = level === 'easy' ? '' : '_' + level
  const file = new URL('../data/role_dialogues' + suffix + '.json', import.meta.url)
  return parseDialogues(JSON.parse(readFileSync(file, 'utf8')), level)
})
const first = items[0]

test('typing takes 1 to 1.5 seconds and scales with the incoming message', () => {
  assert.ok(typingDelay('Hi!') >= 1000)
  assert.ok(typingDelay('Hi!') < typingDelay('Are you going to work today?'))
  assert.equal(typingDelay('a'.repeat(300)), 1500)
})

test('only new partner messages wait, including the closing reply', () => {
  const [a, b] = first.roles
  const opening = sceneFor(first, b, 0).history
  assert.equal(incomingLine([], a), undefined)
  assert.equal(incomingLine(opening, b), first.turns[0])
  assert.equal(incomingLine(opening, b, { ...fresh, draft: 'Y' }), undefined)
  const sent = first.turns.filter(t => t.speaker === a).map(t => t.en)
  const key = roleKey(first, a)
  const runs = { [key]: { ...fresh, sent, waiting: true } }
  const restored = restore(items, { id: first.id, role: a, runs }).runs[key]
  assert.equal(incomingLine(first.turns, a, restored), first.turns.at(-1))
  assert.equal(incomingLine(first.turns, a, { ...restored, waiting: false }), undefined)
  assert.equal(incomingLine(first.turns, b), undefined)
})

test('all levels cover every topic with distinct bilingual scenarios and consistent forms of address', () => {
  assert.equal(new Set(items.map(item => item.id)).size, items.length)
  assert.equal(new Set(levels.map(progressKey)).size, levels.length)
  for (const level of levels) {
    for (const domain of ['daily', 'company', 'travel', 'client', 'it_interview']) {
      const group = items.filter(item => item.domain === domain && item.level === level)
      assert.ok(group.length >= 3)
      assert.equal(new Set(group.map(item => item.titleEn)).size, group.length)
    }
  }
  assert.equal(characters.Trung.pronoun, 'anh')
  assert.equal(characters.Mio.pronoun, 'em')
  for (const item of items) {
    assert.notEqual(item.title, item.titleEn)
    const senior = item.roles.find(role => characters[role].pronoun !== 'em')
    const excluded = characters[senior].pronoun === 'chị' ? 'anh' : 'chị'
    for (const turn of item.turns) {
      const words = turn.vi.toLowerCase().split(/[^\p{L}]+/u)
      assert.ok(!words.includes(excluded), item.id)
      if (/\b(I|me|my|mine)\b/i.test(turn.en)) {
        assert.ok(words.includes(characters[turn.speaker].pronoun), item.id + ' / ' + turn.speaker)
      }
    }
  }
})

test('each role gets four to six messages and sees the complete ending', () => {
  for (const item of items) {
    for (const role of item.roles) {
      const mine = item.turns.filter(t => t.speaker === role)
      assert.ok(mine.length >= 4 && mine.length <= 6)
      for (const [i, line] of mine.entries()) {
        const { history, current, total } = sceneFor(item, role, i)
        assert.equal(total, mine.length)
        assert.equal(current, line)
        assert.deepEqual(history, item.turns.slice(0, item.turns.indexOf(line)))
        assert.equal(feedback(line.en, current.en).solved, true)
        assert.equal(feedback('Anything else', current.en).solved, false)
      }
      const end = sceneFor(item, role, mine.length)
      assert.equal(end.current, undefined)
      assert.deepEqual(end.history, item.turns)
    }
  }
})

test('reject ambiguous and unplayable scripts, but allow an empty library', () => {
  assert.deepEqual(parseDialogues([]), [])
  assert.throws(() => parseDialogues([first, first]))
  assert.throws(() => parseDialogues([first], 'hard'))
  for (const invalid of [{ level: 'expert' }, { titleEn: ' ' }, { domain: 'other' }]) {
    assert.throws(() => parseDialogues([{ ...first, ...invalid }]))
  }
  for (const turns of [[], first.turns.slice(0, 7), [...first.turns, ...first.turns], Array(8).fill(first.turns[0])]) {
    assert.throws(() => parseDialogues([{ ...first, turns }]))
  }
  for (const invalid of [{ speaker: 'Sam' }, { en: ' ' }, { en: 'x'.repeat(301) }, { vi: null }]) {
    const turns = structuredClone(first.turns)
    Object.assign(turns[2], invalid)
    assert.throws(() => parseDialogues([{ ...first, turns }]))
  }
})

test('switching and restarting reset the selected role, even during a reply, and keep earned credit', () => {
  const [a, b] = first.roles
  const left = roleKey(first, a)
  const right = roleKey(first, b)
  const runs = {
    [left]: { ...fresh, sent: first.turns.filter(t => t.speaker === a).map(t => t.en) },
    [right]: { sent: [first.turns[1].en], hint: 2, draft: 'abc', waiting: true },
  }
  const switched = restartRole(first, b, runs)
  assert.deepEqual(switched.runs[right], { ...fresh, waiting: true, completed: false })
  assert.equal(switched.runs[left], runs[left])
  const back = restartRole(first, a, switched.runs)
  assert.deepEqual(back.runs[left], { ...fresh, waiting: false, completed: true })
  assert.equal(sceneFor(first, a, back.runs[left].sent.length).current, first.turns[0])
  assert.equal(roleComplete(first, a, restore(items, back).runs[left]), true)
  assert.deepEqual(restartRole(first, a, back.runs), back)
})

test('resume each role independently, ignoring broken drafts and obsolete lines', () => {
  const [a, b] = first.roles
  const left = roleKey(first, a)
  const right = roleKey(first, b)
  const runs = {
    [left]: { ...fresh, draft: 'Are', hint: 1 },
    [right]: { ...fresh, sent: [first.turns[1].en], draft: 'I know' },
  }
  const saved = { id: first.id, role: a, runs }
  assert.deepEqual(restore(items, saved), saved)
  assert.equal(restore(items, null).role, b)
  assert.equal(restore(items, { ...saved, role: 'missing' }).role, b)
  for (const bad of [{ sent: ['obsolete'] }, { hint: 3 }, { draft: [] }]) {
    const broken = { ...runs, [right]: { ...runs[right], ...bad } }
    assert.deepEqual(restore(items, { ...saved, runs: broken }).runs, { [left]: runs[left] })
  }
})
