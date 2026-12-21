import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { initialPlayback, pauseAfter, playback } from '../src/features/audio/playback.ts'

const modes = JSON.parse(readFileSync(new URL('../data/study_modes.json', import.meta.url), 'utf8')).modes
const { playlist, pause_ms } = modes.find(mode => mode.id === 'lazy')
const send = (state, action, englishOnly = false) => playback(state, action, 2, playlist, englishOnly)
const tick = (state, englishOnly = false) => send(state, { type: 'advance', revision: state.revision }, englishOnly)

test('repeat runs the complete sequence on one sentence until switched off, including at the end', () => {
  let state = send(initialPlayback(0), { type: 'loop' })
  for (let pass = 1; pass < 4; pass++) {
    for (let step = 0; step < playlist.length; step++) {
      assert.equal(state.position, 0)
      assert.equal(state.step, step)
      assert.equal(state.cycle, pass)
      state = tick(state)
    }
  }
  state = send(state, { type: 'move', by: 1 })
  assert.equal(state.cycle, 1)
  assert.equal(state.looping, true)
  for (const phase of playlist) state = tick(state)
  assert.equal(state.position, 1)
  assert.equal(state.status, 'playing')
  state = send(state, { type: 'loop' })
  for (const phase of playlist) state = tick(state)
  assert.equal(state.status, 'ended')
  assert.equal(send(state, { type: 'toggle' }).position, 0)
  assert.equal(send(state, { type: 'loop' }).position, 1)
})

test('manual jumps and replays ignore stale callbacks and respect pause and bounds', () => {
  const first = initialPlayback(0)
  assert.equal(send(first, { type: 'move', by: -1 }), first)
  const replay = send(first, { type: 'playStep', step: 0 })
  assert.notEqual(replay.revision, first.revision)
  const jumped = send(replay, { type: 'move', by: 1 })
  assert.equal(send(jumped, { type: 'advance', revision: replay.revision }), jumped)
  assert.equal(send(jumped, { type: 'move', by: 1 }), jumped)
  const paused = send(jumped, { type: 'toggle' })
  assert.equal(tick(paused), paused)
  assert.equal(send(paused, { type: 'move', by: -1 }).status, 'paused')
  assert.equal(send(paused, { type: 'playStep', step: 1 }).status, 'playing')
})

test('English-only playback skips translations but allows a manual translation', () => {
  let state = initialPlayback(0)
  const heard = []
  while (!state.position && heard.length <= playlist.length) {
    heard.push(playlist[state.step].lang)
    state = tick(state, true)
  }
  assert.deepEqual(heard, playlist.filter(phase => phase.lang === 'en').map(phase => phase.lang))
  assert.equal(state.position, 1)
  const translation = playlist.findIndex(phase => phase.lang === 'vi')
  assert.equal(send(state, { type: 'playStep', step: translation }, true).step, translation)
})

test('shadowing follows pronunciation time, with safe bounds and a subtitle fallback', () => {
  assert.equal(pauseAfter(true, 5000, '', false, pause_ms), pause_ms)
  assert.ok(pauseAfter(true, 5000, '', true, pause_ms) > 5000)
  assert.equal(pauseAfter(true, 120000, '', true, pause_ms), 18000)
  assert.ok(pauseAfter(false, 0, '', true, pause_ms) >= 2500)
})
