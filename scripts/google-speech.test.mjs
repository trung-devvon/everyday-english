import assert from 'node:assert/strict'
import test from 'node:test'
import { googleUrl, speechChunks } from '../src/features/audio/google-speech.ts'

test('the Google proxy receives a single encoded term in the requested language', () => {
  const text = 'Thứ Bảy & Chủ nhật?'
  const url = new URL(googleUrl(text, 'vi'))
  assert.equal(url.origin + url.pathname, 'https://dict.minhqnd.com/api/v1/tts')
  assert.deepEqual(Object.fromEntries(url.searchParams), { word: text, lang: 'vi' })
  const sentence = 'Book a room. '.repeat(30).trim()
  const parts = speechChunks(sentence)
  assert.ok(parts.length > 1 && parts.every(p => p.length <= 180))
  assert.equal(parts.join(' '), sentence)
})

async function setup(t) {
  const players = []
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 10000 })
  globalThis.window = globalThis
  globalThis.Audio = class {
    currentTime = 0
    sources = []
    set src(value) { this.sources.push(value) }
    get src() { return this.sources.at(-1) }
    constructor() { players.push(this) }
    play() { return new Promise((_, reject) => { this.reject = reject }) }
    pause() { this.paused = true }
    removeAttribute() { this.unloaded = true }
    load() {}
  }
  t.after(() => { delete globalThis.window; delete globalThis.Audio })
  // Each test represents a separate page session with its own clip cache.
  const speech = await import('../src/features/audio/google-speech.ts?' + encodeURIComponent(t.name))
  return { ...speech, players }
}

test('playback retains speed, falls back only for unread text and ignores late failures after stop', async t => {
  const { players, playGoogle, googleSpeaking } = await setup(t)
  const results = []
  const done = rest => results.push(rest)
  const sentence = 'a'.repeat(180) + ' last part'
  playGoogle(sentence, 'en', 0.65, done)
  const first = players[0]
  assert.equal(googleSpeaking(), true)
  assert.equal(first.playbackRate, 0.65)
  first.onplaying()
  first.onended()
  const second = players[1]
  assert.equal(new URL(second.src).searchParams.get('word'), 'last part')
  second.onerror()
  second.reject()
  await Promise.resolve()
  assert.deepEqual(results, ['last part'])
  assert.equal(googleSpeaking(), false)

  const stop = playGoogle('cancel', 'en', 1, done)
  stop()
  assert.ok(players[2].paused)
  playGoogle('finish', 'vi', 1, done)
  players[2].reject()
  await Promise.resolve()
  assert.equal(googleSpeaking(), true)
  players[3].onended()
  assert.deepEqual(results, ['last part', ''])
  assert.equal(googleSpeaking(), false)
})

test('rapid taps, stale promises and replay at another speed reuse the pending or loaded clip', async t => {
  const { players, playGoogle } = await setup(t)
  const results = []
  const done = remaining => results.push(remaining)
  playGoogle('available', 'en', 1, done)
  const clip = players[0]
  const stale = clip.reject
  for (let i = 0; i < 20; i++) playGoogle('  available ', 'en', 0.65, done)
  stale()
  await Promise.resolve()
  assert.equal(clip.playbackRate, 0.65)
  clip.currentTime = 1
  clip.onended()
  playGoogle('available', 'en', 1, done)
  assert.equal(clip.currentTime, 0)
  assert.equal(clip.sources.length, 1)
  assert.equal(players.length, 1)
  clip.onended()
  assert.deepEqual(results, ['', ''])
  playGoogle('available', 'vi', 1, done)
  assert.equal(players.length, 2)
  players[1].onended()
})

test('only the last selection waits for a network slot and cached clips bypass the limit', async t => {
  const { players, playGoogle } = await setup(t)
  const play = text => playGoogle(text, 'en', 1, () => {})
  for (const word of ['a', 'b', 'c', 'd', 'e', 'f']) play(word)
  assert.equal(players.length, 4)
  play('a')
  assert.equal(players.length, 4)
  assert.ok(players[0].onended)
  play('g')
  play('h')
  t.mock.timers.tick(1999)
  assert.equal(players.length, 4)
  t.mock.timers.tick(1)
  assert.equal(players.length, 5)
  assert.equal(new URL(players[4].src).searchParams.get('word'), 'h')
})

test('a failed clip falls back during the cooldown, then can be requested again', async t => {
  const { players, playGoogle } = await setup(t)
  const rest = []
  const play = () => playGoogle('book', 'en', 1, part => rest.push(part))
  play()
  players[0].onerror()
  play()
  await Promise.resolve()
  assert.deepEqual(rest, ['book', 'book'])
  assert.equal(players.length, 1)
  t.mock.timers.tick(30000)
  play()
  assert.equal(players.length, 2)
  players[1].onended()
  assert.deepEqual(rest, ['book', 'book', ''])
})

test('eviction releases old media and retains a recently replayed word', async t => {
  const { players, playGoogle } = await setup(t)
  function play(i) {
    playGoogle('word ' + i, 'en', 1, () => {})()
    t.mock.timers.tick(1000)
  }
  for (let i = 0; i < 32; i++) play(i)
  play(0)
  play(32)
  assert.equal(players.length, 33)
  assert.ok(!players[0].unloaded)
  assert.ok(players[1].unloaded)
})
