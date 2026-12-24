import assert from 'node:assert/strict'
import test from 'node:test'
import { feedback, typingCue } from '../src/features/writing/practice.ts'
import { makeClip } from '../src/features/audio/tones.ts'

function sound(from, to, inputType) {
  return typingCue(feedback(from, 'go home'), feedback(to, 'go home'), inputType)
}

test('one key sound per correct edit and just one reward for the final letter', () => {
  assert.equal(sound('', 'G'), 'key')
  assert.equal(sound('g', 'go', 'insertFromComposition'), 'key')
  assert.equal(sound('go', 'go '), undefined)
  assert.equal(sound('go ', 'go  '), undefined)
  assert.equal(sound('go hom', 'go home'), 'success')
  assert.equal(sound('go homx', 'go home', 'insertReplacementText'), 'success')
  assert.equal(sound('go home', 'go home!'), undefined)
})

test('one warning per mistake, silent deletion, hints, paste and duplicate input', () => {
  assert.equal(sound('g', 'gx'), 'wrong')
  assert.equal(sound('gx', 'gxx'), undefined)
  assert.equal(sound('gx', 'g', 'deleteContentBackward'), undefined)
  assert.equal(sound('gx', 'go'), 'key')
  assert.equal(sound('g', 'g'), undefined)
  assert.equal(sound('', 'go home', 'insertFromPaste'), undefined)
  assert.equal(sound('go', 'go h', 'historyRedo'), undefined)
  assert.equal(sound('go h', 'go ', 'deleteByCut'), undefined)
})

test('offline effects are short mono clips with soft edges and headroom', () => {
  const context = {
    createBuffer(channels, frames, rate) {
      assert.equal(channels, 1)
      const samples = new Float32Array(frames)
      return { duration: frames / rate, getChannelData: () => samples }
    },
  }
  for (const cue of ['flip', 'key', 'success', 'wrong', 'message']) {
    const buffer = makeClip(context, cue)
    const samples = buffer.getChannelData(0)
    assert.ok(buffer.duration > 0 && buffer.duration <= 0.35)
    assert.ok(samples[0] === 0 && samples.at(-1) === 0)
    assert.ok(samples.some(s => Math.abs(s) > 0.02))
    assert.ok(samples.every(s => Number.isFinite(s) && Math.abs(s) < 0.5))
  }
})
