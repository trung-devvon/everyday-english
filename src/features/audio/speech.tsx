import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { create } from 'zustand'
import { Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { languages } from '../../../data/study_modes.json'

type Language = 'en' | 'vi'
type Voices = Partial<Record<Language, SpeechSynthesisVoice>>
let cancelCurrent: (() => void) | null = null
const voiceKey = 'everyday-english:english-voice'

function savedVoice() {
  try { return localStorage.getItem(voiceKey) ?? '' } catch { return '' }
}

const supported = Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance)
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
  if (!supported) return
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
        options={[{ value: '', label: 'Mặc định' }, ...english.map(voice => ({
          value: voice.voiceURI, label: voice.name.replace(/ - English.*$/i, '') + ' · ' + voice.lang,
        }))]} />
      {!english.length && <p className="w-full font-normal" role="status">{supported
        ? 'Chưa có giọng để chọn. Trình duyệt sẽ thử giọng mặc định.'
        : 'Trình duyệt này chưa hỗ trợ đọc văn bản.'}</p>}
    </div>
  )
}

export function useLocalSpeech() {
  useEffect(subscribeVoices, [])
  const available = useVoicePreference(state => state.available)
  const preferred = useVoicePreference(state => state.uri)
  const voices = useMemo(() => chooseVoices(available, preferred), [available, preferred])
  const [failed, setFailed] = useState(false)
  const active = useRef<(() => void) | null>(null)
  const stop = useCallback(() => active.current?.(), [])

  useEffect(() => stop, [stop])

  const speak = useCallback((text: string, lang: Language = 'en', rate = 0.9, ended?: (ok: boolean) => void) => {
    cancelCurrent?.()
    const voice = voices[lang]
    if (!supported || (!voice && lang === 'vi')) return false
    setFailed(false)
    function play(chosen?: SpeechSynthesisVoice) {
      const line = new SpeechSynthesisUtterance(text)
      line.lang = chosen?.lang ?? languages.speech_en
      if (chosen) line.voice = chosen
      line.rate = rate
      function release() {
        window.clearTimeout(timer)
        line.onend = line.onerror = null
        active.current = cancelCurrent = null
      }
      function cancel() {
        release()
        speechSynthesis.cancel()
      }
      function finish(ok: boolean) {
        if (active.current !== cancel) return
        release()
        setFailed(!ok)
        ended?.(ok)
      }
      // Some engines accept the request but never start or report an error.
      const timer = window.setTimeout(() => {
        if (active.current !== cancel) return
        finish(false)
        speechSynthesis.cancel()
      }, Math.max(12000, text.length * 180 / rate))
      active.current = cancelCurrent = cancel
      line.onend = () => finish(true)
      line.onerror = event => {
        if (active.current !== cancel) return
        if (chosen && lang === 'en' && (event.error === 'voice-unavailable' || event.error === 'language-unavailable')) {
          release()
          play()
        } else finish(false)
      }
      try { speechSynthesis.speak(line) } catch { finish(false) }
    }
    play(voice)
    return true
  }, [voices])

  return { speak, stop, voices, supported, failed }
}

export function ListenButton({ text, compact = false }: { text: string; compact?: boolean }) {
  const { speak, failed, supported } = useLocalSpeech()
  if (!supported) return null
  return (
    <>
      <Button type="button" variant={compact ? 'ghost' : 'outline'} aria-label={compact ? 'Nghe phát âm ' + text : 'Nghe'}
        className={compact ? 'size-9 cursor-pointer rounded-sm p-0 hover:bg-secondary' :
          'h-11 cursor-pointer rounded-sm border-2 border-border font-bold shadow-hard-sm'}
        onClick={() => speak(text)}><Volume2 aria-hidden="true" />{!compact && 'Nghe'}</Button>
      {failed && <span role="status" className="text-sm">Máy chưa phát được âm thanh.</span>}
    </>
  )
}
