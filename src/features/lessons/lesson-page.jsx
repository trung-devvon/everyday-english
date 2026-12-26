import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ArrowUp, BookOpen, Check, Headphones, Layers, Link2, MessagesSquare, PenLine, Zap } from 'lucide-react'
import { Tabs } from 'radix-ui'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { PathPicker } from './path-bar'
import { buildPath, complete, nextStage, pathStorageKey, resolvePath, sessionPaths } from './learning-path'
import { writingKey, savedCount } from '@/features/writing/practice'
import { Flashcards } from '@/features/flashcards/flashcards'
import { dueDecks, useFlashcardProgress } from '@/features/flashcards/progress-store'
import { cardGoal } from '@/features/today/plan'
import { SiteHeader } from '@/app/site-header'
import { topics } from '@/lib/topics'
import study from 'virtual:first-day'
import { parseStudyDay } from './study-day'
import { ListenButton } from '@/features/audio/speech'
import { DictionaryButton } from '@/features/dictionary/dictionary'
import { BookmarkButton } from '@/features/notebook/bookmark'
import { writeChanged } from '@/lib/local-progress'
import { DailyPlan } from '@/features/today/daily-plan'
import { useDailyPlan } from '@/features/today/use-daily-plan'

const PracticeDialog = lazy(() => import('@/features/practice/practice-dialog'))
const practiceButton = 'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-sm border-2 border-border bg-card px-2.5 text-sm font-bold shadow-hard-sm hover:bg-accent'

const studyModes = [
  { id: 'words', label: 'Từ vựng', icon: BookOpen },
  { id: 'phrases', label: 'Cụm từ', icon: Link2 },
  { id: 'sentences', label: 'Câu thực tế', icon: MessagesSquare },
  { id: 'review', label: 'Ôn thẻ', icon: Layers },
]

function Entry({ card, domain, context }) {
  const example = card.examples.find(item => item.domain === domain) ?? card.examples[0]
  return (
    <div className="min-w-0 rounded-sm border border-border bg-card p-4">
      <dt className="flex flex-wrap items-center gap-x-3">
        <span lang="en" className="text-lg font-black break-words">{card.word ?? card.phrase}</span>
        {card.ipa && <span className="text-xs text-muted-foreground">{card.ipa}</span>}
        <span className="ml-auto inline-flex items-center gap-1">
          <ListenButton compact text={card.word ?? card.phrase} />
          <BookmarkButton id={card.id} label={card.word ?? card.phrase} />
        </span>
      </dt>
      <dd className="mt-1 text-sm font-semibold">{card.meaning_vi}</dd>
      <dd><DictionaryButton term={card.word ?? card.phrase} meaning={card.meaning_vi} context={context}
        domain={domain} kind={card.word ? 'word' : 'phrase'} /></dd>
      {example && (
        <dd className="border-t border-border/20 pt-2 text-sm leading-relaxed">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p lang="en">{example.en}</p>
              <p className="text-muted-foreground">{example.vi}</p>
            </div>
            <ListenButton compact text={example.en} />
          </div>
        </dd>
      )}
    </div>
  )
}

function StudySituation({ lesson, mode, launch }) {
  const { label, icon: Icon, color } = topics[lesson.domain]
  return (
    <AccordionItem value={lesson.id} className="overflow-hidden rounded-sm border-2 border-border bg-card last:border-b-2 data-[state=open]:shadow-hard-sm">
      <AccordionTrigger className="cursor-pointer items-center gap-3 rounded-none px-3.5 py-3 hover:bg-accent hover:no-underline focus-visible:ring-inset data-[state=open]:bg-accent sm:px-4 [&>svg]:m-0">
        <span className={'grid size-10 shrink-0 place-items-center rounded-sm border border-border ' + color}>
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 grow text-left">
          <span className="block text-sm font-bold sm:text-base">{lesson.title_vi}</span>
          <span className="block text-xs text-muted-foreground">{label}</span>
        </span>
        <Badge variant="outline" className="rounded-sm border-border bg-card">{lesson.level}</Badge>
      </AccordionTrigger>
      <AccordionContent className="border-t-2 border-border bg-muted px-3.5 pt-4 sm:px-4">
        {mode === 'sentences' ? (
          <ol className="space-y-2.5">
            {lesson.turns.map((turn, index) => (
              <li key={turn.id + '-' + index} className="flex gap-3 rounded-sm border border-border bg-card p-3.5">
                <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-sm border border-border bg-secondary text-xs font-black">{index % 2 === 0 ? 'A' : 'B'}</span>
                <div className="min-w-0">
                  <p lang="en" className="font-bold">{turn.en}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{turn.vi}</p>
                  <DictionaryButton sentence={turn} context={lesson.title_vi} domain={lesson.domain} />
                </div>
                <span className="ml-auto"><ListenButton compact text={turn.en} /></span>
              </li>
            ))}
          </ol>
        ) : (
          <dl className={mode === 'words' ? 'grid gap-3 sm:grid-cols-2' : 'grid gap-3'}>
            {(mode === 'words' ? lesson.entries : [lesson.phrase]).map(card => (
              <Entry key={card.id} card={card} domain={lesson.domain} context={lesson.title_vi} />
            ))}
          </dl>
        )}
        <div className="mt-3 flex justify-end">
          <button type="button" className={practiceButton} onClick={event => launch('challenge', event)}>
            <Zap className="size-4" aria-hidden="true" />Thử sức với tình huống này
          </button>
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}

function DayContent({ data, stage, next, done, finish, goNext, due, openReview, picker, today }) {
  const bookmarkKey = 'everyday-english:reading:' + stage.id
  const bookmark = useMemo(() => {
    const saved = readJSON(bookmarkKey)
    if (!studyModes.some(item => item.id === saved?.mode)) return
    if (!data.situations.some(scene => scene.id === saved.scene)) return
    return saved
  }, [bookmarkKey, data])
  const [mode, setMode] = useState(bookmark?.mode ?? 'words')
  const modesRef = useRef(null)
  const [expanded, setExpanded] = useState(bookmark?.scene ?? data.situations[0].id)
  const first = data.situations.find(scene => scene.id === expanded) ?? data.situations[0]
  const sceneIndex = data.situations.indexOf(first)
  const [activity, setActivity] = useState(null)
  const launcher = useRef(null)
  const [planned, setPlanned] = useState(null)
  const retry = planned?.retry
  const practiceDay = useStudyDay(retry?.stage ?? stage, undefined, !!retry)

  function launch(kind, event) {
    launcher.current = event.currentTarget
    setActivity(kind)
  }

  function closePractice() {
    setActivity(null)
    setPlanned(null)
    today.refreshPractice()
    requestAnimationFrame(() => {
      const target = launcher.current?.isConnected ? launcher.current : modesRef.current?.querySelector('[aria-selected="true"]')
      target?.focus()
    })
  }

  useEffect(() => {
    if (!expanded) return
    try {
      writeChanged(bookmarkKey, JSON.stringify({ mode, scene: expanded }))
    } catch { /* Reading remains available without browser storage. */ }
  }, [bookmarkKey, expanded, mode])
  const counts = {
    words: data.situations.reduce((total, lesson) => total + lesson.entries.length, 0),
    phrases: data.situations.length,
    sentences: data.situations.reduce((total, lesson) => total + lesson.turns.length, 0),
  }

  function openMode(next) {
    setMode(next)
    requestAnimationFrame(() => {
      modesRef.current?.scrollIntoView({ block: 'start' })
      modesRef.current?.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true })
    })
  }

  return (
    <>
      <a href="#study-modes" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:rounded-md focus:bg-card focus:p-2">Đến các mục học</a>
      <main className="mx-auto max-w-6xl px-4 pt-5 pb-12 sm:px-8 sm:pt-6">
        <DailyPlan today={today} stage={stage} due={due} picker={picker} scene={first} position={sceneIndex + 1} count={data.situations.length}
          openLesson={() => { setExpanded(first.id); openMode(mode === 'review' ? 'words' : mode) }}
          openCards={() => {
            if (today.plan.cards.length < cardGoal) openReview({ ...due, stage: due?.stage ?? stage, daily: true })
            else if (due) openReview(due)
            else openMode('review')
          }}
          practice={event => {
            setPlanned({ retry: today.retry })
            launch(today.retry?.kind ?? 'challenge', event)
          }} />

        <Tabs.Root id="study-modes" value={mode} onValueChange={setMode} ref={modesRef} className="mt-5 scroll-mt-4">

          <Tabs.List aria-label="Cách học" className="grid grid-cols-2 gap-2 rounded-sm border-2 border-border bg-card p-2 shadow-hard-sm sm:grid-cols-4">
            {studyModes.map(({ id, label, icon: Icon }) => (
              <Tabs.Trigger key={id} value={id} className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-sm border-2 border-transparent px-2 py-2 text-left text-sm font-bold hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring data-[state=active]:border-border data-[state=active]:bg-secondary sm:px-3">
                <Icon className="hidden size-4 shrink-0 min-[360px]:block" aria-hidden="true" />
                {label}
                {counts[id] !== undefined && <span className="ml-auto text-xs tabular-nums text-muted-foreground">{counts[id]}</span>}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          {studyModes.slice(0, 3).map(({ id, label }) => (
            <Tabs.Content key={id} value={id} className="mt-6 focus-visible:ring-2 focus-visible:ring-ring">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-black tracking-tight sm:text-2xl">{label}</h2>
                {id === 'sentences' && <div className="flex flex-wrap gap-2.5">
                  <button className={practiceButton} onClick={event => launch('listen', event)}>
                    <Headphones className="size-4" aria-hidden="true" />Nghe liên tục
                  </button>
                  <button className={practiceButton} onClick={event => launch('dictation', event)}>
                    <PenLine className="size-4" aria-hidden="true" />Nghe &amp; viết
                  </button>
                </div>}
              </div>
              <Accordion type="single" collapsible value={expanded} onValueChange={setExpanded} className="space-y-2">
                {data.situations.map(lesson => <StudySituation key={lesson.id} lesson={lesson} mode={id} launch={launch} />)}
              </Accordion>
            </Tabs.Content>
          ))}
          <Tabs.Content value="review" className="focus-visible:ring-2 focus-visible:ring-ring">
            <Flashcards week={data.week} day={data.day} situations={data.situations}
              onReviewed={id => today.track({ kind: 'card', id })} />
          </Tabs.Content>
        </Tabs.Root>
        {activity && (retry && !practiceDay.data ? (
          <div className="fixed inset-x-0 bottom-0 z-40 flex flex-wrap items-center justify-center gap-3 border-t-2 border-border bg-card p-4">
            <span role="status">{practiceDay.isError ? 'Chưa mở được bài cần ôn. Hãy kiểm tra kết nối.' : 'Đang mở bài cần ôn…'}</span>
            {practiceDay.isError && <button type="button" className={practiceButton} onClick={() => void practiceDay.refetch()}>Thử lại</button>}
            <button type="button" className={practiceButton} onClick={closePractice}>Đóng</button>
          </div>
        ) : (
          <Suspense fallback={<p role="status" className="fixed inset-x-0 bottom-0 z-40 bg-secondary p-4 text-center font-bold">Đang mở bài luyện…</p>}>
            <PracticeDialog activity={activity} day={retry ? practiceDay.data : data} sceneIndex={retry?.index ?? sceneIndex}
              fromPlan={!!planned} onComplete={() => today.track({ kind: 'practice' })}
              onScene={setExpanded} close={closePractice} />
          </Suspense>
        ))}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t-2 border-border pt-5">
          <p className="max-w-lg text-sm">{next ? <><strong>Chặng kế tiếp</strong> · {next.title}</> : 'Đây là chặng cuối trong lộ trình của bạn.'}</p>
          {(!done || next || !today.plan.lesson) && (
            <Button variant="secondary" className="h-11 cursor-pointer rounded-sm border-2 border-border font-bold shadow-hard-sm" onClick={() => {
              today.track({ kind: 'lesson', number: stage.number })
              if (!done) finish()
              if (next && (done || navigator.onLine)) goNext()
            }}>
              <Check aria-hidden="true" />{!done ? 'Hoàn thành chặng' : next ? 'Học tiếp' : 'Hoàn thành ôn lại'}{next && <ArrowRight aria-hidden="true" />}
            </Button>
          )}
          {done && !next && <strong>Đã hoàn thành lộ trình!</strong>}
        </div>
      </main>
      <footer className="border-t-2 border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8">
          <span className="text-sm font-bold">Everyday English</span>
          <Button asChild variant="outline" size="sm" className="rounded-sm border-2 shadow-hard-sm hover:bg-secondary">
            <a className="cursor-pointer" href="#page-top">Về đầu trang <ArrowUp aria-hidden="true" /></a>
          </Button>
        </div>
      </footer>
    </>
  )
}

const generalStages = buildPath(study.schedule)

function readJSON(key) {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') }
  catch { return null }
}

function loadPath(stages, key, topic) {
  const saved = sessionPaths.get(key) ?? readJSON(key)
  const previous = readJSON('everyday-english:path:v1')
  if (!topic) {
    return resolvePath(stages, saved ?? previous, readJSON('everyday-english:selected-day'), () => 0)
  }
  // The old shared path could be advanced by reading alone. Only import
  // writing completions backed by the original mixed practice attempts.
  const prior = topic === 'mixed' && stages.find(stage => stage.id === previous?.active)
  const resume = prior && readJSON(writingKey(prior)) ? prior : null
  return resolvePath(stages, saved, resume, stage => savedCount(readJSON(writingKey(stage, topic))))
}

function useStudyDay(selected, topic, enabled = true) {
  const subject = !!topic && topic !== 'mixed'
  return useQuery({
    enabled,
    queryKey: ['study-day', subject ? topic : 'mixed', selected.week, selected.day],
    initialData: () => {
      if (subject || selected.week !== study.firstDay.week || selected.day !== study.firstDay.day) return
      try {
        return parseStudyDay(study.firstDay, selected.week, selected.day)
      } catch {
        return undefined
      }
    },
    retry: 1,
    staleTime: Infinity,
    queryFn: async ({ signal }) => {
      const file = subject ? `study-days/writing-${topic}-${selected.number}.json` : `study-days/week-${selected.week}-day-${selected.day}.json`
      const response = await fetch(new URL(import.meta.env.BASE_URL + file, window.location.origin), { signal })
      if (!response.ok) throw new Error('Unable to load study day')
      const day = parseStudyDay(await response.json(), selected.week, selected.day)
      if (subject && day.situations.some(scene => scene.domain !== topic)) throw new Error('Unexpected writing topic')
      return day
    },
  })
}

function useDueReview(enabled, now) {
  const decks = useFlashcardProgress(state => state.decks)
  const { data } = useQuery({ queryKey: ['review-history'], queryFn: dueDecks, enabled })
  return useMemo(() => {
    if (!enabled) return null
    let count = 0
    let oldest = null
    for (const stage of generalStages) {
      const key = `everyday-english:flashcards:${stage.week}:${stage.day}`
      const history = decks[key] ?? data?.[key]
      for (const [id, entry] of Object.entries(history?.reviews ?? {})) {
        if (entry.dueAt > now) continue
        count++
        if (!oldest || entry.dueAt < oldest.dueAt) {
          oldest = { stage, id, dueAt: entry.dueAt }
        }
      }
    }
    return oldest && { ...oldest, count }
  }, [enabled, decks, data, now])
}

export default function LessonPage() {
  return (
    <>
      <SiteHeader current="home" />
      <StudyTrack />
    </>
  )
}

export function StudyTrack({ topic, changeTopic, stages = generalStages, content: Content = DayContent, topicMenu }) {
  const writing = Boolean(topic)
  const subject = writing && topic !== 'mixed'
  const pathKey = pathStorageKey(topic)
  const [path, setPath] = useState(() => loadPath(stages, pathKey, topic))
  const [selected, setSelected] = useState(() => stages.find(stage => stage.id === path.active))
  const [review, setReview] = useState(null)
  const previous = useRef(stages.find(stage => stage.id === path.finished.at(-1)) ?? stages[0])
  const [saveError, setSaveError] = useState(false)
  const today = useDailyPlan(generalStages, !writing)
  const due = useDueReview(!writing, today.now.getTime())
  const done = path.finished.includes(selected.id)
  const next = path.finished.length === stages.length ? undefined : selected.id !== path.active
    ? stages.find(stage => stage.id === path.active)
    : nextStage(stages, selected, path.finished)
  const finish = useCallback(() => {
    setPath(current => complete(stages, current, selected))
  }, [selected, stages])

  useEffect(() => {
    sessionPaths.set(pathKey, path)
    try {
      writeChanged(pathKey, JSON.stringify(path))
      setSaveError(false)
    } catch { setSaveError(true) }
  }, [pathKey, path])

  function choose(stage) {
    if (result.data?.situations.length && !review) previous.current = selected
    setReview(null)
    setSelected(stage)
    if (!path.finished.includes(stage.id)) setPath(current => ({ ...current, active: stage.id }))
    window.scrollTo(0, 0)
  }

  const result = useStudyDay(selected, topic)
  const data = result.data
  const picker = <PathPicker stages={stages} path={path} stage={selected} choose={choose}
    title={writing ? 'Luyện viết · ' + (subject ? topics[topic].label : 'Tổng hợp') : 'Lộ trình bài học'} />

  return (
    <>
      {saveError && <p role="alert" className="mx-auto max-w-6xl px-4 py-2 text-sm">Trình duyệt chưa lưu được lộ trình. Bạn vẫn có thể học trong phiên này.</p>}
      {data?.situations.length && review ? (
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8">
          <h1 className="text-3xl font-black">{review.daily ? 'Ôn thẻ hôm nay' : 'Thẻ đến hạn'}</h1>
          <Flashcards week={data.week} day={data.day} situations={data.situations}
            onReviewed={id => today.track({ kind: 'card', id })}
            initialKind={data.situations.some(scene => scene.phrase.id === review.id) ? 'phrase' : 'word'}
            scheduledOnly={!review.daily} dailyPlan={review.daily ? today.plan : undefined} />
          <Button variant="secondary" className="mt-4 cursor-pointer rounded-sm border-2 border-border font-bold shadow-hard-sm"
            onClick={() => choose(stages.find(stage => stage.id === path.active))}>
            Quay lại bài đang học <ArrowRight aria-hidden="true" />
          </Button>
        </main>
      ) : data?.situations.length ? (
        <Content key={selected.id} data={data} stage={selected} picker={picker} topic={topic} changeTopic={changeTopic}
          done={done} next={next} finish={finish} goNext={() => choose(next)}
          today={today} due={due} openReview={item => {
            setSelected(item.stage)
            setReview(item)
            window.scrollTo(0, 0)
          }} />
      ) : (
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
          <div className="mb-5 flex flex-wrap items-center gap-3">
            {picker}
            {topicMenu}
          </div>
          {result.isError || data ? (
            <div role="alert" className="rounded-sm border-2 border-border bg-card p-5">
              <p>{result.isError ? navigator.onLine ? 'Chưa tải được bài học.' : 'Chặng này chưa được lưu để học ngoại tuyến.' : 'Chặng này chưa có bài học.'}</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Button variant="outline" className="cursor-pointer border-2 border-border" onClick={() => void result.refetch()}>Thử tải lại</Button>
                {review ? <Button className="cursor-pointer border-2 border-border" onClick={() => choose(stages.find(stage => stage.id === path.active))}>Quay lại bài đang học</Button>
                  : !navigator.onLine && previous.current !== selected
                    ? <Button className="cursor-pointer border-2 border-border" onClick={() => choose(previous.current)}>Quay lại chặng {previous.current.number}</Button>
                    : next && <Button className="cursor-pointer border-2 border-border" onClick={() => choose(next)}>Mở chặng tiếp theo</Button>}
              </div>
            </div>
          ) : <p role="status">Đang tải bài học…</p>}
        </main>
      )}
    </>
  )
}
