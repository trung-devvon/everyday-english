import { create } from 'zustand'
import { z } from 'zod/mini'
import { makeClip } from './tones'
import { googleSpeaking } from './google-speech'
import type { Cue } from './tones'

const settingsKey = 'everyday-english:effects:v1'
const schema = z.object({
  enabled: z.boolean(),
  typing: z.boolean(),
  volume: z.number().check(z.minimum(1), z.maximum(100)),
})
type Settings = z.infer<typeof schema>

function loadSettings(): Settings {
  try {
    const saved = schema.safeParse(JSON.parse(localStorage.getItem(settingsKey) ?? 'null'))
    if (saved.success) return saved.data
  } catch { /* Optional preferences. */ }
  return { enabled: true, typing: true, volume: 45 }
}

export const useEffects = create<Settings>(() => loadSettings())

export function setEffects(change: Partial<Settings>) {
  useEffects.setState(change)
  const settings = useEffects.getState()
  if (!settings.enabled) closeEffects()
  try { localStorage.setItem(settingsKey, JSON.stringify(settings)) } catch { /* Keep in memory. */ }
}

const cooldown = { key: 65, flip: 145, wrong: 180, success: 300, message: 500 }
const clips = new Map<Cue, AudioBuffer>()
let context: AudioContext | undefined
let active: AudioBufferSourceNode | undefined
let volume: GainNode | undefined
let lastCue: Cue | undefined
let lastTime = 0
let idleTimer: number | undefined
let pending: Cue | undefined

function resetIdleTimer() {
  window.clearTimeout(idleTimer)
  idleTimer = window.setTimeout(closeEffects, 30_000)
}

export function stopEffect() {
  pending = undefined
  if (!active) return
  active.onended = null
  active.stop()
  active.disconnect()
  active = undefined
}

function closeEffects() {
  window.clearTimeout(idleTimer)
  window.removeEventListener('pagehide', closeEffects)
  document.removeEventListener('visibilitychange', closeEffects)
  stopEffect()
  clips.clear()
  volume?.disconnect()
  volume = undefined
  lastCue = undefined
  const old = context
  context = undefined
  if (old && old.state !== 'closed') void old.close().catch(() => {})
}

function canPlay(cue: Cue) {
  const settings = useEffects.getState()
  return settings.enabled && (cue !== 'key' || settings.typing) &&
    !document.hidden && !googleSpeaking() && !window.speechSynthesis?.speaking && !window.speechSynthesis?.pending
}

function play(context: AudioContext, cue: Cue) {
  if (!volume || !canPlay(cue)) return
  const now = performance.now()
  if (lastCue === cue && now - lastTime < cooldown[cue]) return
  if (cue === 'key' && active) return
  stopEffect()
  const clip = clips.get(cue) ?? makeClip(context, cue)
  clips.set(cue, clip)
  const source = context.createBufferSource()
  source.buffer = clip
  volume.gain.value = useEffects.getState().volume / 100
  source.connect(volume)
  source.onended = () => {
    source.disconnect()
    source.onended = null
    if (active === source) active = undefined
  }
  source.start()
  active = source
  lastCue = cue
  lastTime = now
  resetIdleTimer()
}

export function playEffect(cue: Cue) {
  if (!canPlay(cue) || !window.AudioContext) return
  try {
    if (!context) {
      context = new AudioContext()
      volume = context.createGain()
      volume.connect(context.destination)
      window.addEventListener('pagehide', closeEffects)
      document.addEventListener('visibilitychange', closeEffects)
    }
    if (context.state === 'running') {
      play(context, cue)
      return
    }
    // While a mobile browser unlocks audio, retain only the newest event.
    const waking = context
    const started = performance.now()
    if (pending) {
      pending = cue
      return
    }
    pending = cue
    resetIdleTimer()
    void waking.resume().then(() => {
      if (context !== waking) return
      const latest = pending
      pending = undefined
      if (latest && performance.now() - started < 160) play(waking, latest)
    }).catch(() => {
      if (context === waking) closeEffects()
    })
  } catch {
    // A blocked or unsupported audio device must not interrupt the exercise.
    closeEffects()
  }
}

import.meta.hot?.dispose(closeEffects)
