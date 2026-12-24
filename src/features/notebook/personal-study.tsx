import { lazy, Suspense, useRef, useState } from 'react'
import { Dialog } from 'radix-ui'
import { Headphones, Layers, PenLine, RotateCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { playEffect } from '@/features/audio/effects'
import { FlashcardAudio, RatingButtons } from '@/features/flashcards/flashcards'
import { dayMs, reviewIntervals } from '@/features/flashcards/review-schedule'
import { practiceQuestions, type PersonalCard } from './personal'
import { KindBadge } from './collections'
import { saveReview } from './personal-store'

const PracticeRound = lazy(() => import('@/features/practice/practice-round'))
const action = 'h-10 cursor-pointer rounded-sm border-2 border-border font-bold shadow-hard-sm hover:bg-secondary'
const modes = [
  { id: 'cards', label: 'Ôn thẻ', Icon: Layers },
  { id: 'write', label: 'Luyện viết', Icon: PenLine },
  { id: 'listen', label: 'Nghe & viết', Icon: Headphones },
] as const
type Mode = typeof modes[number]['id']
type Props = { cards: PersonalCard[]; filter: string; title: string }

export function PersonalStudy({ cards, filter, title }: Props) {
  const [mode, setMode] = useState<Mode>('cards')
  const writable = cards.filter(card => card.meaning).length
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button className={action} onClick={() => setMode('cards')}><Layers />Ôn riêng ({cards.length})</Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/45" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-[61] flex max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-2xl -translate-1/2 flex-col overflow-hidden rounded-sm border-2 border-border bg-card shadow-hard"
          onEscapeKeyDown={e => {
            if (document.activeElement?.matches('#writing-input[aria-invalid=true]')) e.preventDefault()
          }}>
          <div className="flex items-center gap-2 border-b-2 border-border bg-secondary px-4 py-3">
            <div className="grow">
              <Dialog.Title className="text-lg font-black">{title}</Dialog.Title>
              <Dialog.Description className="text-sm">{cards.length} thẻ đã chọn · {cards.filter(card => !card.review || card.review.dueAt <= Date.now()).length} thẻ sẵn sàng</Dialog.Description>
            </div>
            <Dialog.Close aria-label="Đóng ôn tập" className={action + ' grid size-9 place-items-center bg-card'}><X className="size-5" /></Dialog.Close>
          </div>
          <div className="grid grid-cols-3 gap-1.5 border-b border-border p-2" role="group" aria-label="Cách ôn sổ tay">
            {modes.map(({ id, label, Icon }) => <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}
              className="flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-sm border-2 border-transparent text-xs font-bold hover:bg-accent aria-pressed:border-border aria-pressed:bg-primary sm:text-sm">
              <Icon aria-hidden="true" className="hidden size-4 sm:inline" />{label}
            </button>)}
          </div>
          <div key={mode} data-practice-scroll className="min-h-0 overflow-y-auto overscroll-contain">
            {mode === 'cards' ? <PersonalDeck cards={cards} /> : <>
              {mode === 'write' && writable < cards.length && <p role="status" className="mx-4 mt-4 bg-accent p-3 text-sm">
                Còn {cards.length - writable} thẻ chưa có nghĩa. Thêm nghĩa để luyện viết hoặc chọn Nghe &amp; viết.
              </p>}
              {(mode === 'listen' || writable > 0) && <Suspense fallback={<p className="p-4" role="status">Đang mở bài luyện…</p>}>
                <PracticeRound fromPlan matchSelection
                  questions={practiceQuestions(cards, mode === 'listen')}
                  storageKey={'everyday-english:personal:v1:' + mode + ':' + filter} />
              </Suspense>}
            </>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' })

function PersonalDeck({ cards }: { cards: PersonalCard[] }) {
  const now = Date.now()
  const due = cards.filter(item => !item.review || item.review.dueAt <= now)
    .sort((a, b) => (a.review?.dueAt ?? Infinity) - (b.review?.dueAt ?? Infinity))
  const [queue, setQueue] = useState(() => due.slice(0, 5).map(item => item.id))
  const [back, setBack] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const flip = useRef<HTMLButtonElement>(null)
  const summary = useRef<HTMLHeadingElement>(null)
  const card = cards.find(item => item.id === queue[0])
  const intervals = reviewIntervals(card?.review?.interval)
  const nextDue = cards.reduce((next, item) => Math.min(next, item.review?.dueAt ?? Infinity), Infinity)

  function begin(items: PersonalCard[]) {
    setQueue(items.map(item => item.id))
    setBack(false)
    setMessage('')
    setError(false)
    requestAnimationFrame(() => flip.current?.focus())
  }

  async function rate(rating: keyof typeof intervals) {
    if (!card || busy) return
    setBusy(true)
    setError(false)
    const interval = intervals[rating]
    const dueAt = Date.now() + interval * dayMs
    try {
      await saveReview(card, { interval, dueAt })
      setMessage(rating === 'again' ? 'Thẻ sẽ quay lại trong lượt này.' : 'Ôn lại lúc ' + date.format(dueAt) + '.')
      setBack(false)
      setQueue(current => rating === 'again' ? [...current.slice(1), card.id] : current.slice(1))
      requestAnimationFrame(() => (flip.current ?? summary.current)?.focus())
    } catch { setError(true) }
    setBusy(false)
  }

  if (!card) return <div className="space-y-3 p-5">
    <h3 tabIndex={-1} ref={summary} className="text-xl font-black">{due.length ? 'Đã xong lượt này' : 'Bạn đã ôn hết thẻ đến hạn'}</h3>
    {!due.length && Number.isFinite(nextDue) && <p className="text-sm">Lần ôn tiếp theo vào {date.format(nextDue)}.</p>}
    <div className="flex flex-wrap gap-3">
      {!!due.length && <Button className={action} onClick={() => begin(due.slice(0, 5))}>Lượt tiếp theo</Button>}
      <Button className={action} variant="outline" onClick={() => begin(cards)}>Ôn tất cả</Button>
    </div>
  </div>

  return <div className="p-4 sm:p-6">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
      <span><KindBadge kind={card.kind} />{card.pos && ' · ' + card.pos}</span>
      <span aria-live="polite">Còn {queue.length} thẻ trong lượt</span>
      {cards.length > queue.length && <button type="button" disabled={busy} className="cursor-pointer text-ring underline disabled:cursor-not-allowed" onClick={() => begin(cards)}>Ôn tất cả</button>}
    </div>
    <button type="button" ref={flip} aria-expanded={back} onClick={() => { playEffect('flip'); setBack(!back) }}
      className={'flex min-h-40 w-full cursor-pointer flex-col justify-between gap-3 rounded-sm border-2 border-border p-3 text-left wrap-anywhere shadow-hard-sm sm:min-h-52 sm:p-4 ' + (back ? 'bg-secondary' : 'bg-primary')}>
      <span className="text-sm font-bold">{back ? 'Nghĩa và ghi chú' : 'Tiếng Anh'}</span>
      <span className="block">
        <strong lang={back ? 'vi' : 'en'} className={back || card.label.length > 40 ? 'text-xl' : 'text-2xl sm:text-3xl'}>{back ? card.meaning || 'Chưa thêm nghĩa' : card.label}</strong>
        {!back && card.ipa && <span className="mt-1 block text-sm">{card.ipa}</span>}
        {back && card.example && <span className="mt-3 block font-semibold" lang="en">{card.example}</span>}
        {back && card.note && <span className="mt-2 block whitespace-pre-wrap text-sm">{card.note}</span>}
      </span>
      <span className="flex items-center gap-2 text-sm font-bold"><RotateCw className="size-4" />{back ? 'Lật lại' : 'Lật thẻ xem nghĩa'}</span>
    </button>
    <FlashcardAudio key={card.id} card={{ kind: card.kind, word: card.kind === 'word' ? card.label : null, phrase: card.label }}
      example={card.example ? { en: card.example } : null} />
    <RatingButtons intervals={intervals} rateCard={rate} busy={busy} />
    {error ? <p role="alert" className="mt-3 text-sm">Chưa lưu được lịch ôn. Hãy mở lại sổ tay và thử lại.</p> :
      <p role="status" className="mt-3 text-sm text-muted-foreground">{message}</p>}
  </div>
}
