import { dictionaryApi } from '../dictionary/api.js'

export type Language = 'en' | 'vi'

// Leave headroom for Translate's short utterances, and keep words together.
export function speechChunks(text: string) {
  let rest = text.normalize('NFC').trim().replace(/\s+/g, ' ')
  const chunks: string[] = []
  while (rest.length > 180) {
    const space = rest.lastIndexOf(' ', 180)
    const end = space > 0 ? space : /[\uD800-\uDBFF]/.test(rest[179]) ? 179 : 180
    chunks.push(rest.slice(0, end))
    rest = rest.slice(end).trimStart()
  }
  if (rest) chunks.push(rest)
  return chunks
}

export function googleUrl(word: string, lang: Language) {
  // MinhQND proxies Google Translate, which blocks direct cross-site audio in Chrome.
  return dictionaryApi + 'tts?' + new URLSearchParams({ word, lang })
}

// The endpoint supports cross-origin media playback but not reading a Blob via fetch.
// Keep the element (including its pending download) across routes and playback speeds.
type Clip = { audio: HTMLAudioElement } | { retryAt: number }
const clips = new Map<string, Clip>()
const maxClips = 32
const starts: number[] = []
const burst = 4
const windowMs = 2000
let current: (() => void) | null = null

function remember(url: string, clip: Clip) {
  clips.delete(url)
  clips.set(url, clip)
  if (clips.size <= maxClips) return
  const oldest = clips.keys().next().value!
  const evicted = clips.get(oldest)!
  clips.delete(oldest)
  if ('audio' in evicted) unload(evicted.audio)
}

function unload(audio: HTMLAudioElement) {
  audio.removeAttribute('src')
  audio.load()
}

export function googleSpeaking() {
  return current !== null
}

export function playGoogle(text: string, lang: Language, rate: number, done: (remaining: string) => void) {
  current?.()
  const chunks = speechChunks(text)
  let playing: HTMLAudioElement | null = null
  let timer: number
  let index = 0

  function detach() {
    clearTimeout(timer)
    if (!playing) return
    playing.onended = playing.onerror = playing.onplaying = null
    playing.pause()
    playing = null
  }

  function stop() {
    if (current !== stop) return
    current = null
    detach()
  }

  function finish() {
    if (current !== stop) return
    stop()
    done(chunks.slice(index).join(' '))
  }

  function next() {
    if (current !== stop) return
    if (index >= chunks.length) return finish()
    const part = chunks[index]
    const url = googleUrl(part, lang)
    const clip = clips.get(url)
    const now = Date.now()
    // Deliver failures asynchronously, after the caller has registered its stop handler.
    if (clip && 'retryAt' in clip && now < clip.retryAt) return queueMicrotask(finish)
    let audio: HTMLAudioElement
    if (clip && 'audio' in clip && !clip.audio.error) {
      audio = clip.audio
      if (audio.currentTime > 0) audio.currentTime = 0
    } else {
      if (navigator.onLine === false) return queueMicrotask(finish)
      // Only the latest selection waits. Cancelling it also cancels the pending start.
      while (starts.length && starts[0] + windowMs <= now) starts.shift()
      if (starts.length >= burst) {
        timer = window.setTimeout(next, starts[0] + windowMs - now)
        return
      }
      starts.push(now)
      audio = new Audio()
      audio.src = url
    }
    remember(url, { audio })
    playing = audio
    audio.playbackRate = rate
    const step = index
    const active = () => current === stop && step === index
    function fail() {
      if (!active()) return
      detach()
      unload(audio)
      remember(url, { retryAt: Date.now() + 30_000 })
      finish()
    }
    timer = window.setTimeout(fail, 6500)
    audio.onplaying = () => {
      if (!active()) return
      clearTimeout(timer)
      timer = window.setTimeout(fail, Math.max(12000, part.length * 180 / rate))
    }
    audio.onended = () => {
      if (!active()) return
      detach()
      index++
      next()
    }
    audio.onerror = fail
    void audio.play().catch(error => {
      if (!active()) return
      // Autoplay restrictions are per interaction and do not invalidate a clip.
      if (error?.name === 'NotAllowedError') finish()
      else fail()
    })
  }

  current = stop
  next()
  return stop
}
