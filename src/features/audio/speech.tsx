import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { languages } from '../../../data/study_modes.json'
import { stopEffect } from './effects'
import { playGoogle, type Language } from './google-speech'

type Voices = Partial<Record<Language, SpeechSynthesisVoice>>
let cancelCurrent: (() => void) | null = null
const voiceKey = 'everyday-english:english-voice'

function savedVoice() {
  try { return localStorage.getItem(voiceKey) ?? '' } catch { return '' }
}

const localSupported = Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance)
const supported = Boolean(window.Audio || localSupported)
const useVoicePreference = create<{ available: SpeechSynthesisVoice[]; uri: string; select: (uri: string) => void }>(set => ({
  available: [],
  uri: savedVoice(),
  select: uri => {
    set({ uri })
    try { localStorage.setItem(voiceKey, uri) } catch { /* Keep the selection in this tab. */ }
  },
}))

let subscribers = 0
function refreshVoices() {
  const local = speechSynthesis.getVoices().filter(voice => voice.localService && voice.voiceURI)
  useVoicePreference.setState({ available: [...new Map(local.map(v => [v.voiceURI, v])).values()] })
}

// A lesson can mount many pronunciation buttons, but the device has one voice list.
function subscribeVoices() {
  if (!localSupported) return
  if (++subscribers === 1) {
    speechSynthesis.addEventListener('voiceschanged', refreshVoices)
    refreshVoices()
  }
  return () => {
    if (--subscribers === 0) speechSynthesis.removeEventListener('voiceschanged', refreshVoices)
  }
}

function chooseVoices(available: SpeechSynthesisVoice[], preferred: string): Voices {
  const find = (locale: string) => available.find(v => v.lang === locale)
    ?? available.find(v => v.lang.split(/[-_]/)[0].toLowerCase() === locale.slice(0, 2))
  const english = available.filter(v => /^en([-_]|$)/i.test(v.lang))
  const selected = english.find(v => v.voiceURI === preferred) ?? english.find(v => v.default)
  return { en: selected ?? find(languages.speech_en), vi: find(languages.speech_vi) }
}

export function VoicePicker() {
  useEffect(subscribeVoices, [])
  const { available, uri, select } = useVoicePreference()
  const english = available.filter(v => /^en([-_]|$)/i.test(v.lang))
  const value = english.some(v => v.voiceURI === uri) ? uri : ''
  return (
    <div className="flex w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-2 text-sm font-bold">
      <span>Giọng tiếng Anh</span>
      <Select label="Giọng tiếng Anh" value={value} onValueChange={select} disabled={!english.length}
        className="min-w-0 flex-1 basis-52 disabled:cursor-not-allowed disabled:bg-accent disabled:shadow-none"
        options={[{ value: '', label: 'Google Dịch (mặc định)' }, ...english.map(voice => ({
          value: voice.voiceURI, label: voice.name.replace(/ - English.*$/i, '') + ' · ' + voice.lang,
        }))]} />
      {!supported && <p className="w-full font-normal" role="status">Trình duyệt này chưa hỗ trợ đọc văn bản.</p>}
    </div>
  )
}

export function useSpeech() {
  useEffect(subscribeVoices, [])
  const preferred = useVoicePreference(state => state.uri)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const active = useRef<(() => void) | null>(null)
  const last = useRef<{ text: string; lang: Language; rate: number; time: number } | null>(null)
  const stop = useCallback(() => active.current?.(), [])

  useEffect(() => stop, [stop])

  const speak = useCallback((text: string, lang: Language = 'en', rate = 0.9, ended?: (ok: boolean) => void) => {
    if (!supported || !text.trim()) return false
    const previous = last.current
    const time = performance.now()
    // Ignore accidental double taps without swallowing playlist callbacks or speed changes.
    if (!ended && active.current && previous?.text === text && previous.lang === lang &&
        previous.rate === rate && time - previous.time < 400) {
      previous.time = time
      return true
    }
    cancelCurrent?.()
    last.current = ended ? null : { text, lang, rate, time }
    stopEffect()
    setFailed(false)
    setPlaying(true)
    let halt: () => void
    function release() {
      active.current = cancelCurrent = null
      setPlaying(false)
    }
    function cancel() {
      release()
      halt()
    }
    function finish(ok: boolean) {
      if (active.current !== cancel) return
      release()
      setFailed(!ok)
      ended?.(ok)
    }
    function playLocal(remaining: string, chosen?: SpeechSynthesisVoice) {
      if (!localSupported || (!chosen && lang === 'vi')) return finish(false)
      const line = new SpeechSynthesisUtterance(remaining)
      line.lang = chosen?.lang ?? languages.speech_en
      if (chosen) line.voice = chosen
      line.rate = rate
      function cleanup() {
        window.clearTimeout(timer)
        line.onend = line.onerror = null
      }
      halt = () => {
        cleanup()
        speechSynthesis.cancel()
      }
      // Some engines accept the request but never start or report an error.
      const timer = window.setTimeout(() => {
        if (active.current !== cancel) return
        halt()
        finish(false)
      }, Math.max(12000, remaining.length * 180 / rate))
      line.onend = () => { cleanup(); finish(true) }
      line.onerror = event => {
        if (active.current !== cancel) return
        cleanup()
        if (chosen && lang === 'en' && (event.error === 'voice-unavailable' || event.error === 'language-unavailable')) {
          playLocal(remaining)
        } else finish(false)
      }
      try { speechSynthesis.speak(line) } catch { cleanup(); finish(false) }
    }
    active.current = cancelCurrent = cancel
    const voice = () => chooseVoices(useVoicePreference.getState().available, preferred)[lang]
    const selected = lang === 'en' && preferred && voice()?.voiceURI === preferred
    if (!selected && window.Audio) {
      halt = playGoogle(text, lang, rate, remaining => {
        if (active.current !== cancel) return
        if (remaining) playLocal(remaining, voice())
        else finish(true)
      })
    } else playLocal(text, voice())
    return true
  }, [preferred])

  return { speak, stop, supported, playing, failed }
}

export function ListenButton({ text, compact = false, autoPlay = false }: { text: string; compact?: boolean; autoPlay?: boolean }) {
  const { speak, stop, failed, supported } = useSpeech()
  const pending = useRef<number | undefined>(undefined)
  const readAnswer = useEffectEvent(() => {
    if (!document.hidden) speak(text)
  })
  useLayoutEffect(() => {
    if (!supported || !autoPlay) return
    // Leave room for the feedback chime. A new voice list must not restart the delay.
    pending.current = window.setTimeout(readAnswer, 350)
    function cancel() {
      window.clearTimeout(pending.current)
      stop()
    }
    document.addEventListener('visibilitychange', cancel)
    return () => {
      document.removeEventListener('visibilitychange', cancel)
      cancel()
    }
  }, [autoPlay, supported, text, stop])
  if (!supported) return null
  return (
    <>
      <Button type="button" variant={compact ? 'ghost' : 'outline'} aria-label={compact ? 'Nghe phát âm ' + text : 'Nghe'}
        className={compact ? 'size-9 cursor-pointer rounded-sm p-0 hover:bg-secondary' :
          'h-11 cursor-pointer rounded-sm border-2 border-border font-bold shadow-hard-sm'}
        onClick={() => {
          window.clearTimeout(pending.current)
          speak(text)
        }}><Volume2 aria-hidden="true" />{!compact && 'Nghe'}</Button>
      {failed && <span role="status" className="text-sm">Máy chưa phát được âm thanh.</span>}
    </>
  )
}
