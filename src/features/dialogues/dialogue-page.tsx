import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Check, CheckCheck, Send, MessagesSquare, Repeat2, RotateCcw } from 'lucide-react'
import { SiteHeader } from '@/app/site-header'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { playEffect } from '@/features/audio/effects'
import { writingButton } from '@/features/writing/exercise'
import { Composer } from './composer'
import { Transcript } from './transcript'
import { useLocalProgress } from '@/lib/local-progress'
import { topics } from '@/lib/topics'
import url from '../../../data/role_dialogues.json?url&no-inline'
import { fresh, incomingLine, parseDialogues, resume, roleKey, sceneFor, storageKey, typingDelay, type Dialogue, type Progress, type Run } from './dialogues'

function DialogueList({ items, progress, choose }: {
  items: Dialogue[]
  progress: Progress
  choose: (item: Dialogue) => void
}) {
  return (
    <aside aria-label="Danh sách hội thoại" className="hidden space-y-5 lg:block">
      {Array.from(new Set(items.map(item => item.domain))).map(domain => {
        const { label, icon: Icon } = topics[domain]
        return (
          <section key={domain}>
            <h2 className="mb-2.5 flex items-center gap-2 text-base font-black"><Icon className="size-5" aria-hidden="true" />{label}</h2>
            <ul className="space-y-2.5">
              {items.filter(item => item.domain === domain).map(item => {
                const done = item.roles.filter(role => {
                  const record = progress.runs[roleKey(item, role)]
                  return record && !record.waiting && !sceneFor(item, role, record.sent.length).current
                }).length
                return (
                  <li key={item.id}>
                    <button onClick={() => choose(item)} aria-current={item.id === progress.id ? 'step' : undefined}
                      className="flex min-h-13 w-full cursor-pointer items-center justify-between gap-2 rounded-sm border-2 border-border bg-card px-3 py-2 text-left text-sm font-bold hover:bg-accent aria-[current=step]:bg-secondary aria-[current=step]:shadow-hard-sm">
                      {item.title}
                      <span className="flex shrink-0 items-center gap-1 text-xs tabular-nums">
                        {done === 2 && <CheckCheck className="size-4" aria-hidden="true" />}
                        <span className="sr-only">Đã xong </span>{done}/2 vai
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </aside>
  )
}

function Practice({ items }: { items: Dialogue[] }) {
  const [progress, setProgress] = useState(() => resume(items))
  const { id, role, runs } = progress
  const index = items.findIndex(item => item.id === id)
  const item = items[index]
  const next = items[index + 1]
  const key = roleKey(item, role)
  const record = runs[key] ?? fresh
  const sent = record.sent.length
  const { current, history, total } = useMemo(() => sceneFor(item, role, sent), [item, role, sent])
  const partner = item.roles.find(speaker => speaker !== role)!
  const incoming = incomingLine(history, role, runs[key])
  const saveError = useLocalProgress(storageKey, progress, !!record.draft)
  const finished = useRef<HTMLHeadingElement>(null)
  const { icon: Icon, label } = topics[item.domain]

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
  }, [key, sent, incoming])

  function choose(target: Dialogue, speaker = role) {
    const selected = target.roles.includes(speaker) ? speaker : target.roles[1]
    if (id !== target.id || role !== selected) setProgress({ id: target.id, role: selected, runs })
  }

  function save(value: Run) {
    setProgress({ ...progress, runs: { ...runs, [key]: value } })
  }

  return (
    <>
      {saveError && <p role="alert" className="mb-4 text-sm">Trình duyệt chưa lưu được tiến độ. Bạn vẫn có thể luyện tiếp trên trang này.</p>}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-label="Luyện hội thoại" className="min-w-0 rounded-sm border-2 border-border bg-card shadow-hard">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-border bg-primary p-2.5 sm:px-4 sm:py-3">
            <div className="hidden items-center gap-3 lg:flex">
              <span className="grid size-11 place-items-center rounded-sm border-2 border-border bg-card shadow-hard-sm"><Icon aria-hidden="true" /></span>
              <div>
                <p className="text-xs font-bold">{label}</p>
                <h2 className="text-xl font-black">{item.title}</h2>
              </div>
            </div>
            <Select label="Chọn hội thoại" className="min-w-0 lg:hidden" value={id}
              options={items.map(d => ({ value: d.id, label: topics[d.domain].label + ' · ' + d.title }))}
              onValueChange={(value: string) => choose(items.find(d => d.id === value)!)} />
            <div role="group" aria-label="Chọn vai" className="flex w-full items-center justify-between gap-2 lg:w-auto lg:gap-3">
              <div className="shrink-0">
                <p className="text-sm font-bold">Vai của bạn</p>
                <p role="progressbar" aria-label="Số tin đã gửi" aria-valuemin={0} aria-valuemax={total} aria-valuenow={sent}
                  className="text-xs font-semibold tabular-nums">{sent}/{total} tin đã gửi</p>
              </div>
              <div className="flex gap-2 rounded-sm border-2 border-border bg-card p-1 shadow-hard-sm">
                {item.roles.map(speaker => (
                  <button key={speaker} type="button" aria-pressed={speaker === role} onClick={() => choose(item, speaker)}
                    className="flex h-9 min-w-18 cursor-pointer items-center justify-center gap-1 rounded-xs border-2 border-transparent bg-card px-1 text-sm font-bold hover:bg-accent aria-pressed:border-border aria-pressed:bg-secondary sm:min-w-22">
                    {speaker === role && <Check className="size-4" aria-hidden="true" />}{speaker}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <Transcript key={key} item={item} role={role} history={history} incoming={incoming} complete={!current && !incoming} />
          {incoming ? (
            <div className="p-3 sm:px-4">
              <div className="flex h-12 items-center justify-between rounded-sm border-2 border-border bg-muted px-3 text-sm text-muted-foreground">
                Chờ {partner} nhắn… <Send className="size-4" aria-hidden="true" />
              </div>
            </div>
          ) : current ? (
            <Composer key={key + ':' + sent} line={current} partner={partner} opening={!history.length}
              record={record} update={save}
              send={() => save({ ...fresh, sent: [...record.sent, current.en], waiting: !!item.turns[history.length + 1] })} />
          ) : (
            <div className="p-4 sm:p-5">
              <h3 ref={finished} tabIndex={-1} className="flex items-center gap-2 text-xl font-black"><CheckCheck aria-hidden="true" />Đã hoàn thành vai {role}!</h3>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button className={writingButton} onClick={() => choose(item, partner)}><Repeat2 />Đổi vai</Button>
                <Button variant="outline" className={writingButton} onClick={() => save({ ...fresh, waiting: item.turns[0].speaker !== role })}><RotateCcw />Luyện lại</Button>
                {next && <Button variant="secondary" className={writingButton} onClick={() => choose(next)}>Đoạn tiếp theo <ArrowRight /></Button>}
              </div>
            </div>
          )}
        </section>
        <DialogueList items={items} progress={progress} choose={choose} />
      </div>
    </>
  )
}

export default function DialoguePage() {
  const result = useQuery({
    queryKey: ['role-dialogues', url],
    queryFn: async ({ signal }) => {
      const response = await fetch(url, { signal })
      if (!response.ok) throw new Error('Failed to load dialogues')
      return parseDialogues(await response.json())
    },
    retry: 1,
    staleTime: Infinity,
  })
  return (
    <>
      <SiteHeader current="dialogues" />
      <main className="mx-auto max-w-6xl px-3 pt-3 pb-8 sm:px-8 sm:pt-4">
        <h1 className="mb-3 flex items-center gap-2 text-2xl font-black tracking-tight sm:mb-0 lg:text-3xl">
          <MessagesSquare aria-hidden="true" />Hội thoại theo vai
        </h1>
        <p className="mt-1 mb-3 hidden text-sm text-muted-foreground sm:block">Chọn vai và nhắn tin bằng tiếng Anh theo gợi ý tiếng Việt.</p>
        {result.isPending ? <p role="status">Đang tải hội thoại…</p> :
          result.isError ? (
            <div role="alert">
              <p className="mb-3">Chưa tải được hội thoại. Bạn thử lại nhé.</p>
              <Button className={writingButton} onClick={() => result.refetch()}><RotateCcw />Thử lại</Button>
            </div>
          ) : result.data.length ? <Practice items={result.data} /> : <p role="status">Chưa có hội thoại nào.</p>}
      </main>
    </>
  )
}
