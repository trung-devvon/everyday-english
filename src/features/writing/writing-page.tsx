import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, CheckCheck, CircleAlert, Delete, Eye, EyeOff, Keyboard, Lightbulb, PencilLine, RotateCcw, Space, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { topics } from '@/lib/topics'
import type { StudyDay } from '../lessons/study-day'
import { blank, feedback, makePrompts, modes, openSet, resumeWriting, scope, visibleText, writingKey } from './practice'
import type { Stage } from '../lessons/learning-path'
import type { ReactNode } from 'react'
import { WritingTopics } from './writing-topics'
import { LetterBoard } from './letter-board'
import type { Attempt, Mode, Prompt, Session } from './practice'

const button = 'h-11 cursor-pointer rounded-sm border-2 border-border font-bold shadow-hard-sm motion-reduce:transition-none disabled:pointer-events-auto disabled:cursor-not-allowed disabled:shadow-none'
const instructions = {
  word: 'Viết từ tiếng Anh có nghĩa là',
  phrase: 'Viết cụm từ tiếng Anh có nghĩa là',
  sentence: 'Viết câu này bằng tiếng Anh',
}

function ListenButton({ text }: { text: string }) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return
    const chooseVoice = () => setVoice(speechSynthesis.getVoices().find(item =>
      item.localService && /^en(-|$)/i.test(item.lang)))
    chooseVoice()
    speechSynthesis.addEventListener('voiceschanged', chooseVoice)
    return () => {
      speechSynthesis.removeEventListener('voiceschanged', chooseVoice)
      if (speechSynthesis.speaking) speechSynthesis.cancel()
    }
  }, [])
  if (!voice) return null
  if (failed) return <span role="status" className="text-sm">Máy chưa phát được âm thanh.</span>
  return (
    <Button variant="outline" className={button} onClick={() => {
      speechSynthesis.cancel()
      const line = new SpeechSynthesisUtterance(text)
      line.lang = voice.lang
      line.voice = voice
      line.rate = 0.9
      line.onerror = event => {
        if (event.error !== 'interrupted' && event.error !== 'canceled') setFailed(true)
      }
      speechSynthesis.speak(line)
    }}><Volume2 aria-hidden="true" />Nghe</Button>
  )
}

function Exercise({ item, record, update, advance, last }: {
  item: Prompt
  record: Attempt
  update: (changes: Partial<Attempt>) => void
  advance: () => void
  last: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const [hidden, setHidden] = useState(false)
  const { draft, hint, solved } = record
  const result = feedback(draft, item.answer)
  const { wrong, needsSpace, prefix, word, letter } = result
  const count = item.answer.trim().split(/\s+/).length
  const error = needsSpace ? 'Cần dấu cách sau từ thứ ' + word
    : result.matched === visibleText(item.answer).length ? 'Bạn đã gõ dư ở cuối'
    : (count > 1 ? 'Từ ' + word + ' sai ở ký tự ' : 'Sai từ ký tự ') + letter

  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) {
      const field = input.current
      field?.focus({ preventScroll: true })
      field?.setSelectionRange(field.value.length, field.value.length)
    }
  }, [])

  function type(value: string) {
    const state = feedback(value, item.answer)
    update({ draft: value, solved: state.solved, missed: record.missed || state.wrong })
    if (state.solved) requestAnimationFrame(() => next.current?.focus())
  }

  function fix() {
    type(prefix)
    input.current?.focus()
    requestAnimationFrame(() => input.current?.setSelectionRange(prefix.length, prefix.length))
  }

  function showHint() {
    if (hidden) setHidden(false)
    else update({ hint: hint === 0 ? 1 : 2 })
    input.current?.focus()
  }

  return (
    <div className="p-4 sm:p-7">
      {item.previousLine && (
        <p className="mb-5 w-fit rounded-sm border border-border bg-accent px-3 py-2 text-sm">
          <strong className="mr-2">A</strong><span lang="en">{item.previousLine}</span>
        </p>
      )}
      <label htmlFor={solved ? undefined : 'writing-input'} className="block">
        <span className="text-sm font-semibold text-muted-foreground">{instructions[item.kind]}</span>
        <span className="mt-1 block text-2xl leading-snug font-black tracking-tight text-pretty sm:text-3xl">
          {item.kind === 'sentence' && <span className="mr-2 inline-grid size-7 place-items-center rounded-sm border border-border bg-secondary align-middle text-sm">{item.previousLine ? 'B' : 'A'}</span>}
          {item.question}
        </span>
      </label>
      <div className="mt-5">
        <LetterBoard input={input} answer={item.answer} result={result} onType={type}
          record={hidden ? { ...record, hint: 0 } : record} />
      </div>
      <div id="writing-help" role="status" className="mt-3 text-sm">
        {solved ? (
          <>
            <p className="flex items-center gap-2 font-bold text-green-800">
              <CheckCheck className="size-5" aria-hidden="true" />
              {hint === 2 && !hidden ? 'Đã viết đúng theo mẫu!' : 'Chính xác!'}
              <span className="sr-only" lang="en">{item.answer}</span>
            </p>
            {item.note && <p className="mt-2 leading-relaxed">{item.note}</p>}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {wrong ? (
                <span className="flex items-center gap-1.5 font-bold text-red-700"><CircleAlert className="size-4" aria-hidden="true" />{error}</span>
              ) : needsSpace ? (
                <span className="flex items-center gap-2 font-semibold"><Space className="size-5" aria-hidden="true" />Nhấn phím cách để sang từ tiếp theo</span>
              ) : (
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Keyboard className="size-5" aria-hidden="true" />
                  {hint && !hidden ? hint === 1 ? 'Gợi ý chữ đầu mỗi từ' : 'Viết lại theo mẫu' :
                    draft ? count > 1 ? 'Từ ' + word + ' / ' + count : 'Đúng rồi, viết tiếp nhé!' : 'Chạm vào ô chữ để viết'}
                </span>
              )}
              <span aria-hidden="true" className="ml-auto font-semibold tabular-nums text-muted-foreground">
                {prefix.replaceAll(' ', '').length}/{visibleText(item.answer).replaceAll(' ', '').length} ký tự
              </span>
            </div>
            {!!hint && !hidden && (
              <div className={wrong || (hint === 1 && item.context) ? 'mt-3 border-l-4 border-ring bg-accent px-3 py-2' : 'sr-only'}>
                {hint === 1 && item.context && <p lang="en" className="text-base">{item.context}</p>}
                <span lang="en" className={wrong ? 'text-base font-semibold' : 'sr-only'}>
                  {hint === 2 ? item.answer : item.answer.split(' ').map(w => w[0]).join(' ')}
                </span>
              </div>
            )}
          </>
        )}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {solved ? (
          <>
            <ListenButton text={item.answer} />
            <Button ref={next} className={button + ' ml-auto'} onClick={advance}>
              {last} <ArrowRight aria-hidden="true" />
            </Button>
          </>
        ) : (
          <>
            {(hint < 2 || hidden) && (
              <Button variant="outline" className={button + ' bg-card'} onClick={showHint}>
                {hint === 0 ? <><Lightbulb aria-hidden="true" />Gợi ý</> : <><Eye aria-hidden="true" />{hidden ? 'Hiện lại' : 'Xem mẫu'}</>}
              </Button>
            )}
            {!!hint && !hidden && (
              <Button variant="ghost" className="h-11 cursor-pointer font-semibold" onClick={() => {
                setHidden(true)
                input.current?.focus()
              }}><EyeOff aria-hidden="true" />Ẩn</Button>
            )}
            {wrong && (
              <Button className={button + ' ml-auto'} onClick={fix} title="Xóa phần sai (Esc)">
                <Delete aria-hidden="true" />Xóa phần sai
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  )
}

type WritingProps = {
  data: StudyDay
  stage: Stage
  topic: string
  changeTopic: (topic: string) => void
  picker: ReactNode
  next?: Stage
  finish: () => void
  goNext: () => void
}

export default function WritingPage({ data, stage, next, finish, goNext, topic, changeTopic, picker }: WritingProps) {
  const prompts = useMemo(() => makePrompts(data), [data])
  const key = writingKey(data, topic)
  const [session, setSession] = useState(() => resumeWriting(data, prompts, topic))
  const [saveError, setSaveError] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const { attempts, current, mode, sceneId } = session
  const items = scope(prompts, mode, sceneId)
  const active = items.find(item => item.id === current)
  const scene = active?.scene ?? items[0].scene
  const { icon: Icon, label } = topics[scene.domain]
  const completed = items.filter(item => attempts[item.id]?.solved).length
  const nextScene = data.situations.find(s => prompts.some(item => item.scene === s && !attempts[item.id]?.solved))
  const summary = nextScene ? items : prompts
  const revisit = summary.filter(({ id }) => attempts[id]?.missed || attempts[id]?.hint)
  const canContinue = nextScene && completed === items.length && !revisit.length

  useEffect(() => {
    if (!nextScene) finish()
  }, [finish, nextScene])

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(session))
      setSaveError(false)
    } catch {
      setSaveError(true)
    }
  }, [key, session])

  function begin(nextMode: Mode, id: string, records = attempts) {
    setSession(openSet(prompts, nextMode, id, records))
    requestAnimationFrame(() => {
      const target = panel.current?.querySelector<HTMLElement>('#writing-input, h2[tabindex]')
      target?.focus({ preventScroll: true })
      if (panel.current && (panel.current.getBoundingClientRect().top < 0 ||
        panel.current.getBoundingClientRect().bottom > window.innerHeight)) {
        panel.current.scrollIntoView({ block: 'start' })
      }
    })
  }

  function repeat(selection: Prompt[]) {
    const records = { ...attempts }
    for (const item of selection) delete records[item.id]
    begin(nextScene ? mode : 'scene', selection[0].scene.id, records)
  }

  function changeMode(id: Mode) {
    if (mode !== id) begin(id, id === 'scene' ? sceneId : data.situations[0].id)
  }

  function update(changes: Partial<Attempt>) {
    if (!current) return
    setSession(previous => ({
      ...previous,
      attempts: { ...previous.attempts, [current]: { ...blank, ...previous.attempts[current], ...changes } },
    }))
  }

  return (
    <main className="mx-auto max-w-6xl px-4 pt-4 pb-12 sm:px-8 sm:pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 sm:mb-5 md:gap-4">
        <div className="flex w-full items-center justify-between gap-2 md:w-auto md:gap-4">
          <h1 className="flex items-center gap-2 text-xl font-black tracking-tight min-[380px]:text-2xl lg:text-3xl">
            <PencilLine className="hidden size-6 min-[360px]:block" aria-hidden="true" />Từ ý đến lời
          </h1>
          {picker}
        </div>
        <div role="group" aria-label="Chọn cách luyện viết" className="hidden items-center gap-1 rounded-sm border-2 border-border bg-card p-1 shadow-hard-sm md:flex">
          {(Object.keys(modes) as Mode[]).map(id => (
            <Button key={id} variant="ghost" aria-pressed={mode === id} onClick={() => changeMode(id)}
              className="h-8 cursor-pointer rounded-sm border-2 border-transparent px-2 font-bold transition-colors aria-pressed:border-border aria-pressed:bg-primary lg:px-3">
              {modes[id]}
            </Button>
          ))}
        </div>
        <WritingTopics topic={topic} changeTopic={changeTopic} mode={mode} changeMode={changeMode} />
      </div>
      {saveError && <p role="alert" className="mb-4 text-sm">Trình duyệt chưa lưu được tiến độ. Bạn vẫn có thể viết tiếp ở trang này.</p>}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section ref={panel} aria-label="Bài luyện viết" className="min-w-0 scroll-mt-3 rounded-sm border-2 border-border bg-card shadow-hard">
          <div className="border-b-2 border-border bg-primary p-4 sm:px-7 sm:py-5">
            <div className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-sm border-2 border-border bg-card shadow-hard-sm"><Icon aria-hidden="true" /></span>
              <div className="mr-auto">
                <p className="text-xs font-semibold">{active || mode === 'scene' ? label + ' · ' + scene.level : 'Chặng ' + stage.number}</p>
                <h2 className="text-lg leading-tight font-black sm:text-xl">{active || mode === 'scene' ? scene.title_vi : modes[mode]}</h2>
              </div>
              <strong className="text-sm tabular-nums">{completed}/{items.length}</strong>
            </div>
            <div role="progressbar" aria-label="Số lượt đã hoàn thành" aria-valuenow={completed} aria-valuemin={0} aria-valuemax={items.length} className="mt-4 flex gap-1.5">
              {items.map(item => <span key={item.id} className={'h-2.5 flex-1 rounded-xs border border-border ' + (attempts[item.id]?.solved ? 'bg-foreground' : current === item.id ? 'bg-secondary' : 'bg-card')} />)}
            </div>
          </div>
          {active ? (
            <Exercise key={active.id} item={active} record={attempts[active.id] ?? blank} update={update}
              advance={() => canContinue ? begin('scene', nextScene.id) : begin(mode, sceneId)}
              last={canContinue ? 'Tình huống tiếp theo' : completed === items.length ? 'Xem kết quả' : 'Tiếp theo'} />
          ) : (
            <div className="p-5 sm:p-7">
              <h2 tabIndex={-1} className="text-2xl font-black">{nextScene ? 'Xong một bài rồi!' : next ? 'Bạn đã hoàn thành chặng ' + stage.number + '!' : 'Bạn đã hoàn thành toàn bộ lộ trình!'}</h2>
              <p className="mt-2">Bạn tự viết đúng ngay lần đầu ở {summary.length - revisit.length}/{summary.length} lượt.</p>
              {!nextScene && next && <p className="mt-4 font-bold">Tiếp theo · {next.title}</p>}
              {revisit.length > 0 && <p className="mt-1 text-sm text-muted-foreground">Ôn lại những chỗ đã xem gợi ý hoặc cần sửa để nhớ lâu hơn.</p>}
              <div className="mt-6 flex flex-wrap gap-3">
                {!nextScene && next && <Button className={button} onClick={goNext}>Học chặng tiếp theo <ArrowRight /></Button>}
                {revisit.length > 0 && <Button className={button} onClick={() => repeat(revisit)}><RotateCcw />Ôn lại {revisit.length} lượt</Button>}
                {nextScene && <Button className={button} variant="secondary" onClick={() => begin('scene', nextScene.id)}>Tình huống tiếp theo <ArrowRight /></Button>}
                <Button className={button} variant="outline" onClick={() => repeat(summary)}>{nextScene ? 'Luyện lại cả bài' : 'Luyện lại cả chặng'}</Button>
              </div>
            </div>
          )}
        </section>
        <aside aria-labelledby="scene-heading" className="min-w-0">
          <h2 id="scene-heading" className="mb-3 text-lg font-black">Tình huống trong chặng</h2>
          <ol className="space-y-2.5">
            {data.situations.map((s, index) => {
              const group = prompts.filter(item => item.scene === s && (mode === 'scene' || item.kind === mode))
              const count = group.filter(item => attempts[item.id]?.solved).length
              const done = count === group.length
              return (
                <li key={s.id}>
                  <button type="button" aria-current={sceneId === s.id && (mode === 'scene' || !!active) ? 'step' : undefined}
                    disabled={mode !== 'scene' && done}
                    onClick={() => begin(mode, s.id)}
                    className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-sm border-2 border-border bg-card px-3 py-2 text-left text-sm font-bold enabled:hover:bg-accent disabled:cursor-not-allowed disabled:bg-muted aria-[current=step]:bg-secondary aria-[current=step]:shadow-hard-sm">
                    <span className="grid size-7 shrink-0 place-items-center rounded-sm border border-border bg-card">{done ? <Check className="size-4" aria-label="Đã xong" /> : index + 1}</span>
                    {s.title_vi}
                    <span className="ml-auto text-xs tabular-nums">{count}/{group.length}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </aside>
      </div>
    </main>
  )
}
