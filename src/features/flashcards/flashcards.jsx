import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, RotateCw, Square, Turtle, Volume2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useFlashcardProgress } from './progress-store'
import { useSpeech } from '@/features/audio/speech'
import { DictionaryButton } from '@/features/dictionary/dictionary'
import { playEffect } from '@/features/audio/effects'
import { BookmarkButton } from '@/features/notebook/bookmark'
import { applyRating, dayMs, getReviewQueue, reviewIntervals } from './review-schedule'

const controlClass = 'cursor-pointer rounded-sm border-2 border-border font-bold shadow-hard-sm motion-reduce:transition-none disabled:pointer-events-auto disabled:cursor-not-allowed disabled:shadow-none'

const reviewDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' })
const number = new Intl.NumberFormat('vi-VN')
const ratings = [
  { value: 'again', label: 'Không nhớ', color: 'bg-red-100 hover:bg-red-200 dark:bg-red-100 dark:hover:bg-red-200', dot: 'bg-red-600' },
  { value: 'hard', label: 'Hơi khó', color: 'bg-orange-100 hover:bg-orange-200 dark:bg-orange-100 dark:hover:bg-orange-200', dot: 'bg-orange-600' },
  { value: 'good', label: 'Đã nhớ', color: 'bg-green-100 hover:bg-green-200 dark:bg-green-100 dark:hover:bg-green-200', dot: 'bg-green-700' },
  { value: 'easy', label: 'Quá dễ', color: 'bg-blue-100 hover:bg-blue-200 dark:bg-blue-100 dark:hover:bg-blue-200', dot: 'bg-blue-600' },
]

function intervalLabel(days) {
  if (!days) return 'Trong lượt này'
  if (days < 1) return 'Sau 12 giờ'
  return `Sau ${number.format(days)} ngày`
}

function makeDeck(situations) {
  const deck = new Map()
  for (const { domain, entries, phrase } of situations) {
    for (const card of [...entries, phrase]) {
      if (deck.has(card.id)) continue
      const example = card.examples.find(item => item.domain === domain) ?? card.examples[0]
      deck.set(card.id, { card, example })
    }
  }
  return [...deck.values()]
}

const slowKey = 'everyday-english:flashcard-slow'
const audioClass = `${controlClass} h-11 gap-1 px-1.5 text-xs transition-colors has-[>svg]:px-1.5 min-[400px]:text-sm sm:gap-2 sm:has-[>svg]:px-4`

export function FlashcardAudio({ card, example }) {
  const { speak, stop, playing, supported, failed } = useSpeech()
  const [target, setTarget] = useState('term')
  const [slow, setSlow] = useState(() => {
    try { return localStorage.getItem(slowKey) === 'true' } catch { return false }
  })

  if (!supported) return <p className="mt-3 text-sm">Trình duyệt này chưa hỗ trợ đọc văn bản.</p>

  function play(part, slowly = slow) {
    setTarget(part)
    speak(part === 'term' ? card.word ?? card.phrase : example.en, 'en', slowly ? 0.65 : 0.9)
  }

  function toggleSlow() {
    setSlow(!slow)
    if (playing) play(target, !slow)
    try { localStorage.setItem(slowKey, String(!slow)) } catch { /* Storage may be disabled. */ }
  }

  function listenButton(part, label) {
    const active = playing && target === part
    const Icon = active ? Square : Volume2
    return (
      <Button type="button" variant={active ? 'default' : part === 'sentence' ? 'secondary' : 'outline'}
        className={`${audioClass} grow sm:grow-0`}
        onClick={active ? stop : () => play(part)}>
        <Icon aria-hidden="true" className="hidden min-[360px]:block" fill={active ? 'currentColor' : 'none'} />
        {active ? 'Dừng' : 'Nghe'} {label}
      </Button>
    )
  }

  return (
    <>
      <div role="group" aria-label="Nghe tiếng Anh" className="mt-3 flex flex-wrap items-center gap-1.5 sm:gap-2">
        {listenButton('term', card.word ? 'từ' : card.kind === 'sentence' ? 'câu' : 'cụm từ')}
        {example && listenButton('sentence', 'câu')}
        <Button type="button" variant="outline" aria-pressed={slow} onClick={toggleSlow}
          className={`${audioClass} ml-auto aria-pressed:bg-primary`}>
          <Turtle aria-hidden="true" className="hidden sm:block" /> Đọc chậm
        </Button>
      </div>
      {failed && <p role="status" className="mt-2 text-sm">Chưa phát được âm thanh. Hãy thử lại hoặc chọn giọng tiếng Anh khác.</p>}
    </>
  )
}

export function RatingButtons({ intervals, rateCard, busy = false }) {
  return (
    <div className="mt-4">
      <p className="mb-2 text-sm font-semibold">Bạn nhớ thẻ này đến đâu?</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ratings.map(option => (
          <Button key={option.value} type="button" variant="outline" disabled={busy} className={`${controlClass} ${option.color} h-auto min-h-16 flex-col gap-0.5 whitespace-normal px-2 py-2`} onClick={() => rateCard(option.value)}>
            <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${option.dot}`} />{option.label}</span>
            <span className="text-xs font-normal">{intervalLabel(intervals[option.value])}</span>
          </Button>
        ))}
      </div>
    </div>
  )
}

function FlashcardDeck({ deck, kind, storageKey, progress, now, setNow, queue, onReviewed }) {
  const updateProgress = useFlashcardProgress(state => state.update)
  const [showAnswer, setShowAnswer] = useState(false)
  const [mode, setMode] = useState('smart')
  const [session, setSession] = useState(() => getReviewQueue(deck, progress, now).session)
  const [completed, setCompleted] = useState(0)
  const [feedback, setFeedback] = useState('')
  const flipButton = useRef(null)
  const summaryHeading = useRef(null)
  const activeId = mode === 'smart' ? session[0] : (progress.positions?.[kind] ?? progress.currentId)
  const position = Math.max(0, deck.findIndex(({ card }) => card.id === activeId))
  const { card, example } = deck[position]
  const rememberedCount = deck.filter(({ card }) => progress.rememberedIds.includes(card.id)).length
  const intervals = reviewIntervals(progress.reviews?.[card.id]?.interval ?? 0)

  function beginSession() {
    const time = Date.now()
    setNow(time)
    setSession(getReviewQueue(deck, progress, time).session)
    setCompleted(0)
    setShowAnswer(false)
    setFeedback('')
    setMode('smart')
  }

  function rateCard(rating) {
    const id = card.id
    if (rating !== 'again') onReviewed?.(id)
    const time = Date.now()
    updateProgress(storageKey, previous => {
      const updated = applyRating(previous, id, rating, time)
      if (mode === 'smart') return updated
      const next = deck[Math.min(position + 1, deck.length - 1)]
      return { ...updated, positions: { ...updated.positions, [kind]: next.card.id } }
    })
    setNow(time)
    if (mode === 'smart') {
      setSession(current => rating === 'again' ? [...current.slice(1), id] : current.slice(1))
      if (rating !== 'again') setCompleted(count => count + 1)
    }
    setShowAnswer(false)
    setFeedback(rating === 'again'
      ? (mode === 'smart' ? 'Thẻ sẽ quay lại trong lượt này.' : 'Thẻ đã được đưa vào lịch ôn.')
      : `Đã lưu lịch ôn lúc ${reviewDate.format(time + intervals[rating] * dayMs)}.`)
    requestAnimationFrame(() => (flipButton.current ?? summaryHeading.current)?.focus({ preventScroll: true }))
  }

  function moveCard(offset) {
    const next = position + offset
    setShowAnswer(false)
    updateProgress(storageKey, previous => ({ ...previous, positions: { ...previous.positions, [kind]: deck[next].card.id } }))
    if (next === 0 || next === deck.length - 1) flipButton.current?.focus()
  }

  return (
    <>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Chế độ ôn tập">
        <Button type="button" variant="outline" aria-pressed={mode === 'smart'} className={`${controlClass} aria-pressed:bg-primary`} onClick={() => { if (mode !== 'smart') beginSession() }}>Theo lịch</Button>
        <Button type="button" variant="outline" aria-pressed={mode === 'browse'} className={`${controlClass} aria-pressed:bg-secondary`} onClick={() => { setMode('browse'); setShowAnswer(false); setFeedback('') }}>Duyệt bộ thẻ</Button>
      </div>
      {mode === 'smart' && <span className="text-sm font-semibold" aria-live="polite">{completed} thẻ đã xếp lịch trong lượt này</span>}
    </div>
    {mode === 'smart' && session.length === 0 ? (
      <div className="rounded-sm border-2 border-border bg-primary p-6 shadow-hard-sm">
        <h3 ref={summaryHeading} tabIndex={-1} className="text-xl font-black">{queue.count ? 'Sẵn sàng cho lượt tiếp theo' : 'Bạn đã theo kịp lịch ôn'}</h3>
        <p className="mt-2 text-sm">{queue.count ? `Còn ${queue.count} thẻ sẵn sàng để ôn.` : Number.isFinite(queue.nextDueAt) ? `Thẻ tiếp theo đến hạn lúc ${reviewDate.format(queue.nextDueAt)}.` : 'Bạn có thể mở bộ thẻ để ôn thêm.'}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {queue.count > 0 && <Button type="button" className={controlClass} onClick={beginSession}>Bắt đầu lượt tiếp</Button>}
          <Button type="button" variant="outline" className={controlClass} onClick={() => { setMode('browse'); setShowAnswer(false); setFeedback('') }}>Ôn thêm</Button>
        </div>
      </div>
    ) : (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-5">
      <Card className="min-w-0 gap-0 rounded-sm border-2 border-border bg-card py-0 shadow-hard-sm">
        <CardContent className="p-3 sm:p-4">
          <div className="flex items-center justify-between gap-3 pb-3">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="rounded-sm border-border bg-card">{card.word ? 'Từ vựng' : 'Cụm từ'}</Badge>
              <BookmarkButton id={card.id} label={card.word ?? card.phrase} />
            </div>
            <span className="text-sm font-bold tabular-nums" aria-live="polite">{mode === 'smart' ? `Còn ${session.length} thẻ trong lượt` : `Thẻ ${position + 1} / ${deck.length}`}</span>
          </div>
          <button ref={flipButton} type="button" aria-expanded={showAnswer} aria-label={showAnswer ? 'Lật về mặt từ tiếng Anh' : 'Lật thẻ xem nghĩa và ví dụ'}
            onClick={() => { playEffect('flip'); setShowAnswer(value => !value) }}
            className="block w-full cursor-pointer rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring" style={{ perspective: '1200px' }}>
            <span className="grid min-h-64 w-full [transform-style:preserve-3d] motion-safe:[transition:transform_450ms_ease]" style={{ transform: showAnswer ? 'rotateY(180deg)' : 'rotateY(0deg)' }}>
              <span aria-hidden={showAnswer} className="col-start-1 row-start-1 flex min-h-64 flex-col justify-between gap-6 rounded-sm border-2 border-border bg-primary p-5 shadow-hard-sm [backface-visibility:hidden] sm:p-7">
                <span className="text-xs font-bold">Tiếng Anh</span>
                <span>
                  <span lang="en" className="block text-3xl leading-tight font-black wrap-break-word sm:text-5xl">{card.word ?? card.phrase}</span>
                  {card.ipa && <span className="mt-2 block text-sm text-muted-foreground">{card.ipa}</span>}
                </span>
                <span className="flex items-center gap-2 text-sm font-bold"><RotateCw className="size-4" aria-hidden="true" /> Lật thẻ xem nghĩa</span>
              </span>
              <span aria-hidden={!showAnswer} className="col-start-1 row-start-1 flex min-h-64 flex-col justify-between gap-5 rounded-sm border-2 border-border bg-secondary p-5 shadow-hard-sm [backface-visibility:hidden] [transform:rotateY(180deg)] sm:p-7">
                <span className="text-xs font-bold">Nghĩa và ví dụ</span>
                <span className="block">
                  <span className="block text-2xl font-black wrap-break-word sm:text-3xl">{card.meaning_vi}</span>
                  {example && <span className="mt-4 block border-t border-border/40 pt-3 text-sm leading-relaxed">
                    <span lang="en" className="block font-semibold">{example.en}</span>
                    <span className="mt-1 block text-muted-foreground">{example.vi}</span>
                  </span>}
                </span>
                <span className="flex items-center gap-2 text-sm font-bold"><RotateCw className="size-4" aria-hidden="true" /> Lật lại</span>
              </span>
            </span>
          </button>
          <p className="sr-only" aria-live="polite">{showAnswer ? `Nghĩa: ${card.meaning_vi}. ${example?.en ?? ''} ${example?.vi ?? ''}` : card.word ?? card.phrase}</p>
          <FlashcardAudio key={`${mode}:${card.id}`} card={card} example={example} />
          {showAnswer && <DictionaryButton term={card.word ?? card.phrase} meaning={card.meaning_vi}
            domain={example?.domain} kind={card.word ? 'word' : 'phrase'} />}
          <RatingButtons intervals={intervals} rateCard={rateCard} />
          {mode === 'browse' && <div className="mt-4 flex items-center justify-between gap-3">
            <Button type="button" variant="outline" className={controlClass} disabled={position === 0} onClick={() => moveCard(-1)}>
              <ArrowLeft aria-hidden="true" /> Thẻ trước
            </Button>
            <Button type="button" variant="outline" className={controlClass} disabled={position === deck.length - 1} onClick={() => moveCard(1)}>
              Thẻ sau <ArrowRight aria-hidden="true" />
            </Button>
          </div>}
        </CardContent>
      </Card>

      <Card className="gap-0 rounded-sm border-2 border-border bg-secondary py-0 shadow-hard-sm">
        <CardContent className="p-4 sm:p-5">
          <h3 className="text-sm font-bold">Tiến độ ôn tập</h3>
          <p className="mt-2 text-sm" aria-live="polite">
            <strong className="mr-1 text-xl tabular-nums">{rememberedCount}/{deck.length}</strong> thẻ đã nhớ
          </p>
          <progress aria-label="Số thẻ đã nhớ" max={deck.length} value={rememberedCount} className="mt-2 block h-3 w-full appearance-none overflow-hidden rounded-sm border border-border bg-card [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-card [&::-webkit-progress-value]:bg-primary" />
          {Number.isFinite(queue.nextDueAt) && <p className="mt-4 border-t border-border/40 pt-3 text-sm">Lịch ôn gần nhất <strong className="block">{reviewDate.format(queue.nextDueAt)}</strong></p>}
        </CardContent>
      </Card>
    </div>
    )}
    <p role="status" className="mt-3 text-sm text-muted-foreground">{feedback}</p>
    </>
  )
}

export function Flashcards({ week, day, situations, initialKind = 'word', scheduledOnly = false, onReviewed }) {
  const [kind, setKind] = useState(initialKind)
  const [now, setNow] = useState(Date.now)
  const storageKey = `everyday-english:flashcards:${week}:${day}`
  const progress = useFlashcardProgress(state => state.decks[storageKey])
  const deck = makeDeck(situations).filter(({ card }) => !scheduledOnly || progress?.reviews?.[card.id])
  const groups = {
    word: deck.filter(({ card }) => card.word),
    phrase: deck.filter(({ card }) => !card.word),
  }
  const loadProgress = useFlashcardProgress(state => state.load)
  const queues = progress && {
    word: getReviewQueue(groups.word, progress, now),
    phrase: getReviewQueue(groups.phrase, progress, now),
  }
  const nextDueAt = queues ? Math.min(queues.word.nextDueAt, queues.phrase.nextDueAt) : Infinity

  useEffect(() => {
    void loadProgress(storageKey)
  }, [loadProgress, storageKey])

  useEffect(() => {
    if (!Number.isFinite(nextDueAt)) return
    const timer = setTimeout(() => setNow(Date.now()), Math.min(2_147_483_647, Math.max(0, nextDueAt - Date.now())))
    return () => clearTimeout(timer)
  }, [now, nextDueAt])

  if (!deck.length && progress) return <p role="status" className="mt-4">Không còn thẻ đến hạn trong chặng này.</p>

  return (
    <section id="flashcards" aria-labelledby="flashcard-heading" tabIndex={-1} className="mt-8 scroll-mt-4">
      <h2 id="flashcard-heading" className="text-xl font-bold tracking-tight sm:text-2xl">Ôn thẻ</h2>
      <div role="group" aria-label="Bộ thẻ" className="mt-3 mb-5 grid max-w-md grid-cols-2 gap-2 rounded-sm border-2 border-border bg-muted p-1.5">
        {[['word', 'Từ vựng'], ['phrase', 'Cụm từ']].filter(([id]) => !scheduledOnly || groups[id].length).map(([id, label]) => (
          <Button key={id} type="button" variant="ghost" aria-pressed={kind === id} className="h-auto min-h-12 cursor-pointer flex-col gap-0.5 rounded-sm border-2 border-transparent font-bold aria-pressed:border-border aria-pressed:bg-primary" onClick={() => setKind(id)}>
            <span>{label}</span>
            {queues && <span className="text-xs font-medium text-muted-foreground">{queues[id].count} thẻ sẵn sàng</span>}
          </Button>
        ))}
      </div>
      {progress ? groups[kind].length ? <FlashcardDeck key={kind} deck={groups[kind]} kind={kind} storageKey={storageKey} progress={progress} now={now} setNow={setNow} queue={queues[kind]} onReviewed={onReviewed} /> : (
        <p className="rounded-sm border-2 border-border bg-card p-4">Chặng này chưa có thẻ trong bộ đã chọn.</p>
      ) : (
        <p role="status" className="min-h-52 rounded-sm border-2 border-border bg-card p-4">Đang mở tiến độ ôn tập…</p>
      )}
    </section>
  )
}
