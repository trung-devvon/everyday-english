import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fresh, incomingLine, parseDialogues, restore, roleKey, sceneFor, typingDelay } from '../src/features/dialogues/dialogues.ts'
import { feedback } from '../src/features/writing/practice.ts'

const raw = JSON.parse(readFileSync(new URL('../data/role_dialogues.json', import.meta.url), 'utf8'))
const items = parseDialogues(raw)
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

test('every role gets a short, fixed script and sees the complete ending', () => {
  assert.ok(items.length >= 2)
  for (const item of items) {
    for (const role of item.roles) {
      const mine = item.turns.filter(t => t.speaker === role)
      assert.ok(mine.length >= 2 && mine.length <= 3)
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
  for (const turns of [[], first.turns.slice(0, 1), [first.turns[0], first.turns[0]]]) {
    assert.throws(() => parseDialogues([{ ...first, turns }]))
  }
  for (const invalid of [{ speaker: 'Sam' }, { en: ' ' }, { en: 'x'.repeat(301) }, { vi: null }]) {
    const turns = structuredClone(first.turns)
    Object.assign(turns[2], invalid)
    assert.throws(() => parseDialogues([{ ...first, turns }]))
  }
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
