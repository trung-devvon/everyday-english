import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, Check, ChevronLeft, Delete, Eye, EyeOff, Lightbulb, RotateCcw, Volume2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ListenButton, useSpeech, VoicePicker } from '@/features/audio/speech'
import { playEffect } from '@/features/audio/effects'
import { useLocalProgress } from '@/lib/local-progress'
import { LetterBoard } from '@/features/writing/letter-board'
import { blank, feedback } from '@/features/writing/practice'
import { advanceRound, restoreRound, retryRound, startRound } from './questions'
import type { Question, Round } from './questions'

const action = 'h-10 cursor-pointer rounded-sm border-2 border-border font-bold shadow-hard-sm disabled:pointer-events-auto disabled:cursor-not-allowed'

function TypingHelp({ item, showHint, onHelp, fix }: {
  item: Question
  showHint: boolean
  onHelp: (hint: boolean) => void
  fix?: () => void
}) {
  const [revealed, setRevealed] = useState(false)
  const message = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (revealed || showHint) message.current?.scrollIntoView({ block: 'nearest' })
  }, [revealed, showHint])
  useEffect(() => {
    if (!revealed) return
    const timer = window.setTimeout(() => setRevealed(false), 2000)
    return () => window.clearTimeout(timer)
  }, [revealed])

  return (
    <div className="relative mt-3">
      <div className="flex flex-wrap gap-2.5">
        {item.hint && (
          <Button className={action + ' px-2.5 aria-pressed:bg-secondary'} variant="outline" aria-pressed={showHint}
            onClick={() => onHelp(!showHint)}>
            {showHint ? <><EyeOff />Ẩn gợi ý</> : <><Lightbulb />Gợi ý</>}
          </Button>
        )}
        <Button className={action + ' px-2.5'} variant="outline" disabled={revealed}
          title="Hiện đáp án trong 2 giây" onClick={() => {
            setRevealed(true)
            onHelp(showHint)
          }}>
          <Eye />Xem đáp án
        </Button>
        {fix && <Button className={action} onClick={fix}><Delete />Xóa phần sai</Button>}
      </div>
      <div role="status" aria-atomic="true">
        {revealed ? (
          <div ref={message} className="pointer-events-none absolute inset-x-0 bottom-full z-20 mb-3 scroll-m-2 rounded-sm border-2 border-border bg-primary px-3 py-2.5 shadow-hard-sm">
            <p lang="en" className="text-lg leading-snug font-bold">{item.answer}</p>
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 origin-left bg-foreground motion-safe:animate-[echo-time_2s_linear_forwards]" />
          </div>
        ) : showHint && item.hint ? <div ref={message} className="mt-3 scroll-m-2 rounded-sm bg-accent p-3 text-sm font-semibold">{item.hint}</div> : null}
      </div>
    </div>
  )
}

function read(questions: Question[], key: string) {
  try { return restoreRound(questions, JSON.parse(localStorage.getItem(key) ?? 'null')) }
  catch { return startRound(questions) }
}

function DictationAudio({ item }: { item: Question }) {
  const { speak, stop, supported, failed } = useSpeech()
  useEffect(() => {
    speak(item.answer)
    return stop
  }, [speak, stop, item.answer])
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      {supported && <>
        <VoicePicker />
        <Button className={action} variant="secondary" onClick={() => speak(item.answer)}><Volume2 />Nghe lại</Button>
        <Button className={action} variant="outline" onClick={() => speak(item.answer, 'en', 0.65)}>Nghe chậm</Button>
      </>}
      {(!supported || failed) && <p role="status" className="w-full bg-accent p-3 text-sm">
        Chưa phát được giọng tiếng Anh. Bạn có thể viết theo nghĩa tiếng Việt.
        <strong className="mt-1 block">{item.hint}</strong>
      </p>}
    </div>
  )
}

function AnswerFeedback({ item, correct }: { item: Question; correct: boolean }) {
  return (
    <div className="mt-5 border-l-4 border-ring bg-accent p-4" role="status">
      <p className="font-black">{correct ? 'Chính xác!' : 'Đáp án đúng là “' + item.answer + '”'}</p>
      {item.example && <>
        <p className="mt-1 font-bold" lang="en">{item.example.en}</p>
        <p className="mt-1 text-sm">{item.example.vi}</p>
      </>}
      {item.note && <p className="mt-2 text-sm">{item.note}</p>}
    </div>
  )
}

type RoundProps = {
  questions: Question[]
  storageKey: string
  matchSelection?: boolean
  onNextScene?: () => void
  onReturnToAudio?: () => void
  fromPlan?: boolean
  onComplete?: () => void
}

export default function PracticeRound({ questions, storageKey, matchSelection, onNextScene, onReturnToAudio, fromPlan, onComplete }: RoundProps) {
  const [round, setRound] = useState(() => {
    const saved = read(questions, storageKey)
    if (matchSelection && !saved.retry && saved.queue.length !== questions.length) return startRound(questions)
    if (fromPlan && saved.position === saved.queue.length) {
      return saved.revisit.length ? retryRound(questions, saved.revisit) : startRound(questions)
    }
    if (onReturnToAudio && questions[0] && feedback(saved.draft, questions[0].answer).solved) return startRound(questions)
    return saved
  })
  const [wrongWord, setWrongWord] = useState<number | null>(null)
  // Keep playback tied to a live answer, never to a restored draft or score.
  const [submission, setSubmission] = useState<{ item: Question; correct: boolean } | null>(null)
  const area = useRef<HTMLDivElement>(null)
  const summary = useRef<HTMLHeadingElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const { position, queue, options, draft, picked, revisit, hint } = round
  const item = questions.find(q => q.id === queue[position])
  const order = item?.kind === 'order'
  const typing = item?.kind === 'dictation' || item?.kind === 'cloze'
  const result = feedback(draft, item?.answer ?? '')
  const words = order ? item.answer.trim().split(/\s+/) : []
  const answered = typing ? result.solved : order ? picked.length === words.length : !!draft
  const correct = !item?.choices || draft === item.answer

  const saveError = useLocalProgress(storageKey, round, typing && !answered)

  // Older versions could save a submitted challenge on the final question.
  // Show its score without replaying it or crediting a new practice session.
  useLayoutEffect(() => {
    if (item && item.kind !== 'dictation' && answered && position + 1 === queue.length) {
      setRound(advanceRound(questions, round))
    }
  }, [item, answered, position, queue.length, questions, round])

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (summary.current) {
        summary.current.focus()
      } else if (answered && next.current) {
        next.current.focus()
      } else {
        const root = area.current
        const field = input.current && window.matchMedia('(pointer: fine)').matches ? input.current : null
        const target = field ?? root?.querySelector<HTMLElement>('button:not(:disabled)') ?? root
        target?.focus({ preventScroll: true })
        root?.scrollIntoView({ block: 'nearest' })
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [item?.id, answered])

  function update(change: Partial<Round>, assisted = false) {
    setRound(current => ({
      ...current, ...change,
      revisit: assisted && item && !current.revisit.includes(item.id) ? [...current.revisit, item.id] : current.revisit,
    }))
  }

  function submit(change: Partial<Round>, wrong = false) {
    if (!item) return
    update(change, wrong)
    setSubmission({ item, correct: !wrong })
    if (position + 1 === queue.length) {
      setRound(current => advanceRound(questions, current))
      onComplete?.()
    }
  }

  function reset(ids?: string[]) {
    setSubmission(null)
    setWrongWord(null)
    setRound(ids ? retryRound(questions, ids) : startRound(questions))
  }

  if (!questions.length) return <p role="status" className="p-6">Chưa có câu phù hợp. Thử một tình huống khác nhé.</p>
  if (!item) return (
    <div ref={area} className="p-5 sm:p-7">
      <h3 ref={summary} tabIndex={-1} className="text-2xl font-black">{revisit.length ? 'Hoàn thành lượt luyện' : 'Trọn vẹn cả lượt!'}</h3>
      <p className="mt-2">Bạn tự làm đúng ngay {queue.length - revisit.length}/{queue.length} câu.</p>
      {submission && <>
        <AnswerFeedback {...submission} />
        {submission.item.example && <div className="mt-3"><ListenButton autoPlay text={submission.item.example.en} /></div>}
      </>}
      {revisit.length > 0 && <p className="mt-2 text-sm">Ôn riêng các câu đã sửa hoặc xem gợi ý để thử lại từ trí nhớ.</p>}
      <div className="mt-5 flex flex-wrap gap-3">
        {revisit.length > 0 && <Button className={action} onClick={() => reset(revisit)}><RotateCcw />Ôn lại {revisit.length} câu</Button>}
        {onNextScene && <Button className={action} variant="secondary" onClick={onNextScene}>Tình huống tiếp theo <ArrowRight /></Button>}
        <Button className={action} variant="outline" onClick={() => reset()}>Làm lại từ đầu</Button>
      </div>
      {saveError && <p role="alert" className="mt-3 text-sm">Trình duyệt chưa lưu được kết quả.</p>}
    </div>
  )

  function pick(index: number) {
    if (!item || answered) return
    if (order) {
      if (options[index] !== words[picked.length]) {
        if (wrongWord !== index) playEffect('wrong')
        setWrongWord(index)
        update({}, true)
        return
      }
      setWrongWord(null)
      const selection = [...picked, index]
      if (selection.length === words.length) {
        playEffect('success')
        submit({ picked: selection, hint: 0 })
        return
      }
      playEffect('key')
      update({ picked: selection, hint: 0 })
      requestAnimationFrame(() => {
        if (!next.current) area.current?.querySelector<HTMLButtonElement>('[data-token]:enabled')?.focus({ preventScroll: true })
      })
    } else {
      const wrong = options[index] !== item.answer
      playEffect(wrong ? 'wrong' : 'success')
      submit({ draft: options[index] }, wrong)
    }
  }

  return (
    <div className="p-4 sm:p-6" ref={area} onKeyDown={event => {
      if (item.choices && !answered && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey && /^[1-4]$/.test(event.key)) {
        event.preventDefault()
        pick(Number(event.key) - 1)
      }
    }}>
      <div className="mb-4 flex items-center justify-between gap-2 text-sm font-semibold">
        {onReturnToAudio && !answered && (
          <button type="button" className="flex min-h-9 shrink-0 cursor-pointer items-center gap-1 text-sm font-bold hover:underline"
            onClick={onReturnToAudio}><ChevronLeft className="size-4" />Quay lại nghe</button>
        )}
        <span>{item.title}</span>
        {!onReturnToAudio && <span className="shrink-0 tabular-nums">{position + 1} / {queue.length}</span>}
      </div>
      <div aria-hidden="true" className="mb-5 flex gap-1.5" hidden={!!onReturnToAudio}>
        {queue.map((id, i) => <span className={'h-2 flex-1 rounded-xs border border-border ' +
          (i < position || (i === position && answered) ? revisit.includes(id) ? 'bg-primary' : 'bg-foreground' : i === position ? 'bg-secondary' : 'bg-card')} key={id} />)}
      </div>
      {order && item.hint && <p className="mb-3 border-l-4 border-ring bg-accent p-3 text-sm" lang="en">{item.hint}</p>}
      <h3 id="practice-question" lang={item.choices || item.kind === 'cloze' ? 'en' : 'vi'}
        className="text-2xl leading-snug font-black tracking-tight text-pretty">{item.prompt}</h3>
      {item.kind === 'phrase' && <p className="mt-2 text-sm text-muted-foreground">{item.example?.vi}</p>}
      {item.choices && (
        <div role="group" aria-labelledby="practice-question" className="mt-5 grid gap-2.5 sm:grid-cols-2">
          {options.map((option, index) => {
            const right = answered && option === item.answer
            const wrong = answered && !right && option === draft
            return (
              <button key={option} disabled={answered} onClick={() => pick(index)}
                className={'flex min-h-14 cursor-pointer items-center gap-3 rounded-sm border-2 border-border px-3 py-2 text-left font-bold enabled:shadow-hard-sm enabled:hover:bg-accent disabled:cursor-not-allowed ' +
                  (right ? 'bg-green-100 text-green-900' : wrong ? 'bg-red-100 text-red-900' : 'bg-card')}>
                <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-sm border border-border bg-card text-sm">
                  {right ? <Check className="size-4" /> : wrong ? <X className="size-4" /> : index + 1}
                </span>
                <span lang={item.kind === 'meaning' ? 'vi' : 'en'}>{option}</span>
              </button>
            )
          })}
        </div>
      )}
      {order && !answered && (
        <div className="mt-4">
          <div lang="en" className="flex min-h-16 flex-wrap items-center gap-x-2 gap-y-1 border-y-2 border-border bg-accent p-3 text-lg font-bold" aria-live="polite">
            {picked.length ? picked.map(i => options[i]).join(' ') : <span className="text-sm font-normal" lang="vi">Chạm vào các từ theo thứ tự.</span>}
          </div>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {options.map((word, i) => <Button key={i} data-token lang="en" variant="outline" disabled={picked.includes(i)}
              className={action + ' px-3 ' + (wrongWord === i ? 'bg-red-100 text-red-800' : 'bg-card')}
              onClick={() => pick(i)}>{word}</Button>)}
          </div>
          {wrongWord !== null && <p role="status" className="mt-3 text-sm font-semibold text-red-700">Từ này chưa khớp ở vị trí {picked.length + 1}. Thử từ khác nhé.</p>}
        </div>
      )}
      {typing && !answered && (
        <div className="mt-4">
          {item.kind === 'dictation' && <DictationAudio item={item} />}
          <label htmlFor="writing-input" className="sr-only">{item.prompt}</label>
          <div className="mt-3">
            <LetterBoard answer={item.answer} input={input} record={{ ...blank, draft }} result={result}
              onType={(value, state) => {
                if (item.kind === 'cloze' && state.solved) submit({ draft: value })
                else update({ draft: value }, state.wrong)
              }} />
          </div>
          <p role="status" id="writing-help" className="mt-2 text-sm font-semibold">
            {result.wrong ? 'Sửa từ ký tự thứ ' + (result.matched + 1) + '. Nhấn Tab để chọn phần sai.' : result.needsSpace ? 'Nhấn phím cách hoặc Tab để viết tiếp.' : ''}
          </p>
          <TypingHelp key={item.id} item={item} showHint={hint === 1}
            onHelp={show => {
              update({ hint: show ? 1 : 0 }, true)
              input.current?.focus({ preventScroll: true })
            }}
            fix={result.wrong ? () => {
              update({ draft: result.prefix })
              input.current?.focus()
            } : undefined} />
        </div>
      )}
      {!answered && !typing && (order || item.hint) && (
        <>
          {hint > 0 && <p className="mt-4 rounded-sm bg-accent p-3 text-sm font-semibold">
            {order ? 'Từ tiếp theo là “' + words[picked.length] + '”' : item.hint}
          </p>}
          <div className="mt-4 flex flex-wrap gap-3">
            {item.hint && !hint && <Button className={action} variant="outline" onClick={() => update({ hint: 1 }, true)}>
              <Lightbulb />Gợi ý
            </Button>}
          </div>
        </>
      )}
      {answered && (
        <>
          <AnswerFeedback item={item} correct={correct} />
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            {item.example && <ListenButton autoPlay={submission?.item.id === item.id} text={item.example.en} />}
            <Button ref={next} className={action + ' ml-auto'} onClick={() => {
              if (onReturnToAudio) return onReturnToAudio()
              setSubmission(null)
              setWrongWord(null)
              if (position + 1 === queue.length) onComplete?.()
              setRound(advanceRound(questions, round))
            }}>{onReturnToAudio ? 'Quay lại nghe' : position === queue.length - 1 ? 'Xem kết quả' : 'Tiếp theo'} <ArrowRight /></Button>
          </div>
        </>
      )}
      {saveError && <p role="alert" className="mt-3 text-sm">Trình duyệt chưa lưu được tiến độ.</p>}
    </div>
  )
}
