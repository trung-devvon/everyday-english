import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Ear, Eye, EyeOff, Pause, PenLine, Play, Repeat1, RotateCcw, SlidersHorizontal, Speech } from 'lucide-react'
import { z } from 'zod/mini'
import { Button } from '@/components/ui/button'
import type { StudyDay } from '@/features/lessons/study-day'
import { modes } from '../../../data/study_modes.json'
import { useLocalSpeech, VoicePicker } from './speech'
import { writeChanged } from '@/lib/local-progress'
import { initialPlayback, pauseAfter, playback } from './playback'
import type { Playback } from './playback'
import { dictation } from '@/features/practice/questions'
import PracticeRound from '@/features/practice/practice-round'

const guide = z.object({
  pause_ms: z.number().check(z.nonnegative()),
  playlist: z.array(z.object({
    lang: z.enum(['en', 'vi']),
    rate: z.number().check(z.positive()),
  })).check(z.minLength(1)),
}).parse(modes.find(mode => mode.id === 'lazy'))

const control = 'h-11 min-w-0 cursor-pointer rounded-sm border-2 border-border px-1 text-xs font-bold shadow-hard-sm has-[>svg]:px-1 disabled:pointer-events-auto disabled:cursor-not-allowed disabled:shadow-none sm:text-sm'
const option = 'flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-border bg-card px-1 text-xs font-bold hover:bg-accent aria-pressed:bg-secondary sm:gap-2 sm:text-sm'
const settingsKey = 'everyday-english:listen:settings:v1'
const settingsSchema = z.object({
  speed: z.literal([0.75, 1, 1.25]),
  englishOnly: z.boolean(),
  shadow: z.boolean(),
  hidden: z.boolean(),
})

function savedSettings() {
  try {
    return settingsSchema.parse(JSON.parse(localStorage.getItem(settingsKey) ?? 'null'))
  } catch {
    return { speed: 1 as const, englishOnly: false, shadow: false, hidden: false }
  }
}

type Gap = { revision: number; spoken: boolean; elapsed: number }
type Action = Parameters<typeof playback>[1]

export default function ListeningPlayer({ day }: { day: StudyDay }) {
  const lines = useMemo(() => dictation(day), [day])
  const key = 'everyday-english:listen:' + day.week + '-' + day.day
  const [settings, setSettings] = useState(savedSettings)
  const { speed, englishOnly, shadow, hidden } = settings
  const [player, send] = useReducer(
    (state: Playback, action: Action) => playback(state, action, lines.length, guide.playlist, englishOnly),
    key,
    storageKey => {
      try {
        const saved = localStorage.getItem(storageKey)
        return initialPlayback(Math.max(0, lines.findIndex(line => line.id === saved)))
      } catch { return initialPlayback(0) }
    },
  )
  const { position, step, status, looping, cycle, revision } = player
  const [gap, setGap] = useState<Gap | null>(null)
  const [writing, setWriting] = useState(false)
  const [customize, setCustomize] = useState(false)
  const [peek, setPeek] = useState<number | null>(null)
  const [saveError, setSaveError] = useState(false)
  const practice = useRef<HTMLButtonElement>(null)
  const { voices, supported, speak, stop, failed } = useLocalSpeech()
  const item = lines[position]
  const { lang, rate } = guide.playlist[step]
  const caption = item?.example?.[lang] ?? ''
  const playing = status === 'playing' && !writing
  const ended = status === 'ended'
  const silent = !supported || (lang === 'vi' && !voices.vi) || failed
  const echo = shadow && lang === 'en'
  const delay = gap?.revision === revision ? pauseAfter(gap.spoken, gap.elapsed, caption, echo, guide.pause_ms) : null

  useEffect(() => {
    if (!item) return
    try {
      writeChanged(key, ended ? '' : item.id)
      writeChanged(settingsKey, JSON.stringify(settings))
      setSaveError(false)
    } catch { setSaveError(true) }
  }, [item, key, ended, settings])

  useEffect(() => {
    if (!playing || !caption) return
    setGap(null)
    const start = performance.now()
    const done = (spoken: boolean) => setGap({ revision, spoken, elapsed: performance.now() - start })
    if (!speak(caption, lang, rate * speed, done)) done(false)
    return stop
  }, [playing, caption, lang, rate, speed, revision, speak, stop])

  useEffect(() => {
    if (!playing || delay === null) return
    const timer = window.setTimeout(() => send({ type: 'advance', revision }), delay)
    return () => window.clearTimeout(timer)
  }, [playing, delay, revision])

  useEffect(() => {
    if (writing) return
    function shortcuts(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || event.repeat) return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      if (event.target instanceof Element && event.target.closest('[role="combobox"], [role="listbox"]')) return
      event.preventDefault()
      send({ type: 'move', by: event.key === 'ArrowLeft' ? -1 : 1 })
    }
    document.addEventListener('keydown', shortcuts)
    return () => document.removeEventListener('keydown', shortcuts)
  }, [writing])

  function returnToAudio() {
    setWriting(false)
    requestAnimationFrame(() => practice.current?.focus())
  }

  if (!item) return <p role="status" className="p-5">Chưa có câu để nghe trong chặng này.</p>
  if (writing) return (
    <div>
      <PracticeRound questions={[item]} storageKey={'everyday-english:listen:write:' + item.id} onReturnToAudio={returnToAudio} />
    </div>
  )

  const message = ended ? 'Đã nghe hết chặng.' : !playing ? 'Đã tạm dừng.' : silent ? 'Chưa có âm thanh. Bạn có thể đọc phụ đề.'
    : echo && delay ? 'Đến lượt bạn đọc theo' : looping ? 'Đang lặp câu này · Lượt ' + cycle
    : echo ? 'Nghe mẫu rồi đọc theo trong khoảng nghỉ.' : englishOnly ? 'Đang nghe chỉ tiếng Anh.' : ''

  return (
    <div className="p-3.5 sm:p-6">
      <div className="flex items-center justify-between gap-3 text-sm font-bold">
        <span>{item.title}</span>
        <span className="shrink-0 tabular-nums">Câu {position + 1}/{lines.length}</span>
      </div>
      <div className="mt-3 flex gap-1" aria-hidden="true">
        {lines.map((line, i) => <span key={line.id} className={'h-1.5 flex-1 rounded-xs ' +
          (i < position || ended ? 'bg-foreground' : i === position ? 'bg-ring' : 'bg-border/15')} />)}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-1.5" role="group" aria-label="Chọn lượt nghe">
        {guide.playlist.map((phase, i) => (
          <button key={i} type="button" aria-current={i === step ? 'step' : undefined}
            onClick={() => send({ type: 'playStep', step: i })}
            className={option + ' aria-[current=step]:border-2 aria-[current=step]:bg-secondary'}>
            {phase.lang === 'vi' ? 'Nghĩa Việt' : phase.rate < 1 ? 'Nghe chậm' : 'Nghe lại'}
          </button>
        ))}
      </div>
      <div className="relative my-4 grid min-h-32 content-center border-y-2 border-border px-1 pt-5 pb-10 sm:min-h-40">
        {hidden && !silent && peek !== revision ? (
          <button type="button" className="mx-auto flex min-h-11 cursor-pointer items-center gap-2 rounded-sm px-3 text-sm font-bold hover:bg-accent"
            onClick={() => setPeek(revision)}>
            <Ear className="size-5" />Xem chữ lượt này
          </button>
        ) : (
          <p aria-live="polite" lang={lang} className="text-center text-xl leading-snug font-black text-pretty sm:text-3xl">{caption}</p>
        )}
        <p role="status" className="absolute inset-x-0 bottom-2 text-center text-xs font-semibold text-muted-foreground sm:text-sm">{message}</p>
        {playing && echo && delay && !silent && (
          <span key={revision} aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 origin-left bg-ring motion-safe:animate-[echo-time_linear_forwards]" style={{ animationDuration: delay + 'ms' }} />
        )}
      </div>
      <div className="grid grid-cols-[0.9fr_1fr_1.2fr] gap-2 min-[420px]:grid-cols-[1fr_1.1fr_1fr] sm:gap-3">
        <Button variant="outline" className={control} disabled={position === 0} aria-keyshortcuts="ArrowLeft" onClick={() => send({ type: 'move', by: -1 })}>
          <ChevronLeft aria-hidden="true" className="hidden min-[380px]:block" />Câu trước
        </Button>
        <Button className={control} onClick={() => send({ type: 'toggle' })}>
          {ended ? <><RotateCcw className="hidden min-[380px]:block" />Phát từ đầu</> : playing ? <><Pause className="hidden min-[380px]:block" />Tạm dừng</> : <><Play className="hidden min-[380px]:block" />Phát tiếp</>}
        </Button>
        <Button variant="outline" className={control} disabled={position === lines.length - 1} aria-keyshortcuts="ArrowRight" onClick={() => send({ type: 'move', by: 1 })}>
          Câu tiếp theo<ChevronRight aria-hidden="true" className="hidden min-[420px]:block" />
        </Button>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1.5 sm:mt-4 sm:gap-2" role="group" aria-label="Cách luyện nghe">
        <button type="button" className={option} aria-pressed={looping} onClick={() => send({ type: 'loop' })}>
          <Repeat1 className="size-4" aria-hidden="true" />Lặp câu
        </button>
        <button type="button" className={option} aria-pressed={shadow} onClick={() => setSettings({ ...settings, shadow: !shadow })}>
          <Speech className="size-4" aria-hidden="true" />Đọc theo
        </button>
        <button type="button" className={option} aria-pressed={hidden} onClick={() => {
          setPeek(null)
          setSettings({ ...settings, hidden: !hidden })
        }}>
          {hidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}{hidden ? 'Hiện chữ' : 'Ẩn chữ'}
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 border-t border-border/20 pt-2">
        <button type="button" aria-expanded={customize} aria-controls="listening-settings" onClick={() => setCustomize(!customize)}
          className="flex min-h-10 cursor-pointer items-center gap-1.5 text-xs font-bold hover:underline sm:text-sm">
          <SlidersHorizontal className="size-4" />Tùy chỉnh · {speed}×
        </button>
        <button type="button" ref={practice} onClick={() => setWriting(true)}
          className="flex min-h-10 cursor-pointer items-center gap-1.5 text-xs font-bold text-ring hover:underline sm:text-sm">
          <PenLine className="size-4" />Viết câu này
        </button>
      </div>
      <div hidden={!customize} id="listening-settings" className="mt-1 rounded-sm border border-border bg-accent p-3">
        <VoicePicker />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
          Tốc độ phát
          <div role="group" aria-label="Tốc độ phát" className="flex gap-1">
            {([0.75, 1, 1.25] as const).map(value => (
              <button key={value} type="button" className={option + ' min-w-14'} aria-pressed={speed === value}
                onClick={() => setSettings({ ...settings, speed: value })}>{value}×</button>
            ))}
          </div>
        </div>
        <button type="button" aria-pressed={englishOnly} onClick={() => {
          setSettings({ ...settings, englishOnly: !englishOnly })
          if (!englishOnly && lang === 'vi' && playing) send({ type: 'playStep', step: 0 })
        }}
          className="mt-2 flex min-h-9 cursor-pointer items-center gap-2 text-left text-sm font-bold">
          <span className="grid size-5 place-items-center rounded-xs border-2 border-border bg-card">
            {englishOnly && <Check className="size-4" />}
          </span>
          Chỉ phát tiếng Anh
        </button>
        <p className="mt-2 text-xs text-muted-foreground">Dùng phím ← và → để chuyển câu. Bật Đọc theo để có thêm thời gian nhắc lại sau mỗi lượt tiếng Anh.</p>
      </div>
      {saveError && <p role="alert" className="text-sm">Trình duyệt chưa lưu được vị trí hoặc tùy chỉnh nghe.</p>}
    </div>
  )
}
