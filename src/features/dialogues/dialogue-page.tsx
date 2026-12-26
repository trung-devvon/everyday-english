import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Check, CheckCheck, Mars, Repeat2, RotateCcw, Send, Venus } from 'lucide-react'
import { SiteHeader } from '@/app/site-header'
import { Button } from '@/components/ui/button'
import { playEffect } from '@/features/audio/effects'
import { writingButton } from '@/features/writing/exercise'
import { useLocalProgress } from '@/lib/local-progress'
import easy from '../../../data/role_dialogues.json?url&no-inline'
import medium from '../../../data/role_dialogues_medium.json?url&no-inline'
import hard from '../../../data/role_dialogues_hard.json?url&no-inline'
import { Composer } from './composer'
import { DialogueHeader, DialogueList, SituationTitle, TopicPicker } from './dialogue-picker'
import { Transcript } from './transcript'
import {
  characters, filterKey, fresh, incomingLine, parseDialogues, progressKey, readFilters, restartRole,
  resume, roleKey, sceneFor, typingDelay, type Dialogue, type Filters, type Run, type Speaker,
} from './dialogues'

const urls = { easy, medium, hard }

function RolePicker({ item, role, restart, sent, total }: {
  item: Dialogue
  role: Speaker
  restart: (speaker: Speaker) => void
  sent: number
  total: number
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b-2 border-border p-2.5 sm:px-4">
      <div role="group" aria-label="Chọn nhân vật" className="flex min-w-0 grow items-center gap-2">
        <span className="hidden text-sm font-bold lg:inline">Chọn nhân vật</span>
        {item.roles.map(name => {
          const { gender, pronoun } = characters[name]
          const Gender = gender === 'Nam' ? Mars : Venus
          return (
            <button key={name} type="button" aria-pressed={name === role} title={name + ' · ' + gender + ' · xưng ' + pronoun}
              onClick={() => { if (name !== role) restart(name) }}
              className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1 rounded-sm border-2 border-border bg-card px-1 text-xs font-bold hover:bg-accent aria-pressed:bg-secondary aria-pressed:shadow-hard-sm min-[360px]:text-sm sm:flex-none sm:px-3">
              {name === role && <Check className="size-4" aria-hidden="true" />}
              <Gender aria-hidden="true" className="size-4" />
              {name} <span className="font-medium">({pronoun})</span><span className="sr-only">, giới tính {gender}</span>
            </button>
          )
        })}
      </div>
      <div role="progressbar" aria-label="Số tin đã gửi" aria-valuemin={0} aria-valuemax={total} aria-valuenow={sent}
        className="flex w-full items-center gap-2 text-xs font-semibold tabular-nums sm:w-auto sm:flex-col sm:gap-1">
        <span className="flex grow gap-1 sm:w-28" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={'h-2 grow rounded-xs border border-border ' + (i < sent ? 'bg-ring' : 'bg-muted')} />
          ))}
        </span>
        {sent}/{total} tin đã gửi
      </div>
    </div>
  )
}

function Practice({ items, filters, changeTopic }: {
  items: Dialogue[]
  filters: Filters
  changeTopic: (domain: Dialogue['domain']) => void
}) {
  const [progress, setProgress] = useState(() => resume(items, filters))
  const [attempt, setAttempt] = useState(0)
  const { id, role, runs } = progress
  const item = items.find(d => d.id === id)!
  const choices = items.filter(d => d.domain === item.domain)
  const next = choices[choices.indexOf(item) + 1]
  const key = roleKey(item, role)
  const record = runs[key] ?? fresh
  const sent = record.sent.length
  const { current, history, total } = useMemo(() => sceneFor(item, role, sent), [item, role, sent])
  const partner = item.roles.find(speaker => speaker !== role)!
  const incoming = incomingLine(history, role, runs[key])
  const saveError = useLocalProgress(progressKey(filters.level), progress, !!record.draft)
  const finished = useRef<HTMLHeadingElement>(null)

  useLayoutEffect(() => {
    if (!incoming) {
      finished.current?.focus()
      return
    }
    const timer = window.setTimeout(() => {
      setProgress(previous => ({
        ...previous,
        runs: { ...previous.runs, [key]: { ...(previous.runs[key] ?? fresh), waiting: false } },
      }))
      playEffect('message')
    }, typingDelay(incoming.en))
    return () => window.clearTimeout(timer)
  }, [key, sent, incoming, attempt])

  function choose(target: Dialogue) {
    if (id === target.id) return
    if (target.domain !== item.domain) changeTopic(target.domain)
    const selected = target.roles.includes(role) ? role : target.roles[1]
    setProgress({ id: target.id, role: selected, runs })
  }

  function restart(speaker: Speaker) {
    setProgress(restartRole(item, speaker, runs))
    setAttempt(value => value + 1)
  }

  function save(value: Run) {
    setProgress({ ...progress, runs: { ...runs, [key]: value } })
  }

  const session = key + ':' + attempt
  return (
    <>
      <TopicPicker items={items} item={item} choose={choose} />
      {saveError && <p role="alert" className="mb-4 text-sm">Trình duyệt chưa lưu được tiến độ. Bạn vẫn có thể luyện tiếp trên trang này.</p>}
      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_13rem] lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-6">
        <section aria-label="Luyện hội thoại" className="min-w-0 rounded-sm border-2 border-border bg-card shadow-hard">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-border bg-primary px-3 py-2.5 sm:p-4">
            <SituationTitle item={item} choices={choices} runs={runs} choose={choose} />
            <Button type="button" onClick={() => restart(role)}
              className={writingButton + ' gap-1 bg-card text-xs hover:bg-accent has-[>svg]:px-2 sm:gap-2 sm:text-sm sm:has-[>svg]:px-3'}>
              <RotateCcw aria-hidden="true" />Bắt đầu lại
            </Button>
          </div>
          <RolePicker item={item} role={role} restart={restart} sent={sent} total={total} />
          <Transcript key={session} item={item} role={role} history={history} incoming={incoming} complete={!current && !incoming} />
          {incoming ? (
            <div className="p-3 sm:px-4">
              <div className="flex h-12 items-center justify-between rounded-sm border-2 border-border bg-muted px-3 text-sm text-muted-foreground">
                Chờ {partner} nhắn… <Send className="size-4" aria-hidden="true" />
              </div>
            </div>
          ) : current ? (
            <Composer key={session + ':' + sent} line={current}
              record={record} update={save}
              send={() => save({
                ...fresh,
                completed: record.completed,
                sent: [...record.sent, current.en],
                waiting: !!item.turns[history.length + 1],
              })} />
          ) : (
            <div className="p-4 sm:p-5">
              <h3 ref={finished} tabIndex={-1} className="flex items-center gap-2 text-xl font-black"><CheckCheck aria-hidden="true" />Bạn đã hoàn thành phần của {role}!</h3>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button className={writingButton} onClick={() => restart(partner)}><Repeat2 />Đổi nhân vật</Button>
                {next && <Button variant="secondary" className={writingButton} onClick={() => choose(next)}>Tình huống tiếp theo <ArrowRight /></Button>}
              </div>
            </div>
          )}
        </section>
        <DialogueList item={item} choices={choices} runs={runs} choose={choose} />
      </div>
    </>
  )
}

export default function DialoguePage() {
  const [filters, setFilters] = useState(readFilters)
  const { level } = filters
  const url = urls[level]
  const filterError = useLocalProgress(filterKey, filters, false)
  const result = useQuery({
    queryKey: ['role-dialogues', url],
    queryFn: async ({ signal }) => {
      const response = await fetch(url, { signal })
      if (!response.ok) throw new Error('Failed to load dialogues')
      return parseDialogues(await response.json(), level)
    },
    retry: 1,
    staleTime: Infinity,
  })
  return (
    <>
      <SiteHeader current="dialogues" />
      <main className="mx-auto max-w-6xl px-3 pt-3 pb-8 sm:px-6 sm:pt-5 lg:px-8">
        <DialogueHeader level={level} change={value => setFilters({ ...filters, level: value })} />
        {filterError && <p role="alert" className="mb-3 text-sm">Trình duyệt chưa lưu được chủ đề và độ khó.</p>}
        {result.isPending ? <p role="status">Đang tải hội thoại…</p> :
          result.isError ? (
            <div role="alert">
              <p className="mb-3">Chưa tải được hội thoại. Bạn thử lại nhé.</p>
              <Button className={writingButton} onClick={() => result.refetch()}><RotateCcw />Thử lại</Button>
            </div>
          ) : result.data.length ? (
            <Practice key={level} items={result.data} filters={filters} changeTopic={domain => setFilters({ level, domain })} />
          ) : <p role="status">Chưa có hội thoại ở mức này.</p>}
      </main>
    </>
  )
}
