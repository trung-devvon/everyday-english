import { useEffect, useState } from 'react'
import { ArrowRight, BookOpen, CalendarDays, Check, CircleCheck, Layers, RotateCcw, Zap } from 'lucide-react'
import { useOfflineReady } from '@/app/pwa'
import { parseStudyDay } from '@/features/lessons/study-day'
import { cardGoal } from './plan'

const dateFormat = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' })

function Task({ icon: Icon, title, detail, done, onClick, children }) {
  return (
    <li className="flex min-w-0 items-center gap-2 py-1 pr-3 pl-2 sm:pr-4 sm:pl-3">
      <button type="button" onClick={onClick}
        className="flex min-h-16 min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-sm px-1.5 py-2 text-left hover:bg-accent focus-visible:outline-ring sm:gap-3 sm:px-2">
        <span className={'grid size-9 shrink-0 place-items-center rounded-sm border-2 border-border shadow-hard-sm sm:size-10 ' + (done ? 'bg-primary' : 'bg-secondary')}>
          {done ? <Check strokeWidth={3} className="size-5" aria-hidden="true" /> : <Icon className="size-5" aria-hidden="true" />}
        </span>
        <span className="min-w-0 grow">
          {done && <span className="sr-only">Đã hoàn thành. </span>}
          <span className="block text-sm leading-snug font-black sm:text-base">{title}</span>
          <span className="mt-0.5 block text-xs leading-snug font-medium text-muted-foreground sm:text-sm">{detail}</span>
        </span>
        <ArrowRight aria-hidden="true" className={'size-4 shrink-0 ' + (children ? 'hidden sm:block' : '')} />
      </button>
      {children}
    </li>
  )
}

function OfflinePlan({ stages }) {
  const ready = useOfflineReady()
  const [state, setState] = useState('loading')
  const [attempt, setAttempt] = useState(0)
  // Only prepare the lessons behind the three visible actions.
  const ids = [...new Set(stages.filter(stage => stage && stage.number !== 1).map(stage => stage.id))].join(',')
  useEffect(() => {
    if (!ready) return
    if (!ids) { setState('ready'); return }
    const controller = new AbortController()
    const retry = () => setAttempt(value => value + 1)
    window.addEventListener('online', retry)
    setState('loading')
    Promise.all(ids.split(',').map(async id => {
      const [week, day] = id.split('-').map(Number)
      const url = import.meta.env.BASE_URL + `study-days/week-${week}-day-${day}.json`
      const cached = await caches.match(url)
      const response = cached ?? await fetch(url, { signal: controller.signal })
      if (!response.ok || (!cached && !await caches.match(url))) throw new Error('Unavailable offline')
      parseStudyDay(await response.json(), week, day)
    })).then(() => {
      if (!controller.signal.aborted) setState('ready')
    }).catch(() => {
      if (!controller.signal.aborted) setState('error')
    })
    return () => {
      controller.abort()
      window.removeEventListener('online', retry)
    }
  }, [ready, ids, attempt])
  if (!ready) return null
  if (state === 'error') return (
    <button className="min-h-11 cursor-pointer text-left text-xs font-bold underline underline-offset-2" onClick={() => setAttempt(value => value + 1)}>
      Chưa lưu đủ bài ngoại tuyến · Thử lại
    </button>
  )
  return <p role="status" className="flex items-center gap-1.5 text-xs font-semibold">
    {state === 'ready' ? <><CircleCheck aria-hidden="true" className="size-4" />Sẵn sàng học ngoại tuyến</> : 'Đang lưu bài để học ngoại tuyến…'}
  </p>
}

export function DailyPlan({ today, stage, due, picker, scene, position, count, openLesson, openCards, practice }) {
  const { plan, now, retry, error } = today
  const cardsDone = plan.cards.length >= cardGoal
  const completed = Number(!!plan.lesson) + Number(cardsDone) + Number(plan.practice)
  return (
    <section aria-labelledby="page-title" className="overflow-hidden rounded-sm border-2 border-border bg-card shadow-hard md:grid md:grid-cols-[2fr_3fr]">
      <div className="flex flex-col justify-center gap-2.5 border-b-2 border-border bg-primary px-4 py-3.5 sm:px-6 md:gap-4 md:border-r-2 md:border-b-0 md:py-6">
        <div className="flex items-center justify-between gap-2 text-xs font-bold sm:text-sm">
          <span className="inline-flex items-center gap-1.5"><CalendarDays aria-hidden="true" className="size-4" />{dateFormat.format(now)}</span>
          <span role="status" className="tabular-nums">{completed === 3 ? 'Đã xong 3/3' : completed + '/3 mục'}</span>
        </div>
        <h1 id="page-title" className="text-xl leading-tight font-black tracking-tight sm:text-2xl md:text-3xl">Kế hoạch học hôm nay</h1>
        <div aria-hidden="true" className="flex gap-1.5">
          {[1, 2, 3].map(n => <span key={n} className={'h-2.5 flex-1 rounded-xs border-2 border-border ' + (completed >= n ? 'bg-foreground' : 'bg-card')} />)}
        </div>
        <OfflinePlan stages={[stage, due?.stage, retry?.stage]} />
      </div>
      <ol className="min-w-0 divide-y divide-border/25">
        <Task icon={BookOpen} title={plan.lesson ? 'Đã học chặng ' + plan.lesson : scene.title_vi} done={!!plan.lesson} onClick={openLesson}
          detail={plan.lesson ? 'Học tiếp · ' + scene.title_vi : <>Học 1 chặng<span className="hidden min-[440px]:inline"> · Tình huống {position}/{count}</span></>}>
          {picker}
        </Task>
        <Task icon={Layers} title={due ? 'Ôn thẻ đến hạn' : 'Ôn thẻ từ vựng và cụm từ'} done={cardsDone} onClick={openCards}
          detail={plan.cards.length + '/' + cardGoal + ' thẻ hôm nay' + (due ? ' · ' + due.count + ' thẻ đến hạn' : '')} />
        <Task icon={retry ? RotateCcw : Zap} done={plan.practice} onClick={practice}
          title={retry ? 'Luyện lại ' + retry.size + ' câu' : 'Thử sức với tình huống'}
          detail={retry ? 'Chặng ' + retry.stage.number + ' · Câu từng sai hoặc cần gợi ý' : plan.practice ? 'Đã hoàn thành một lượt luyện' : 'Làm 1 lượt để kiểm tra trí nhớ'} />
      </ol>
      {error && <p role="alert" className="p-3 text-sm md:col-span-2">Trình duyệt chưa lưu được kế hoạch. Tiến độ hôm nay chỉ còn trong phiên này.</p>}
    </section>
  )
}
