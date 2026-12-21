import { Check, ChevronDown, CornerUpLeft, Route, Search } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useLayoutEffect, useRef, useState } from 'react'
import type { LearningPath, Stage } from './learning-path'

function searchable(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').trim()
}

type Props = {
  stages: Stage[]
  path: LearningPath
  stage: Stage
  choose: (stage: Stage) => void
  title: string
}

function StageList({ stages, path, stage, choose, title }: Props) {
  const [query, setQuery] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const term = searchable(query)
  const matches = stages.filter(item => /^\d+$/.test(term) ? item.number === Number(term) :
    searchable('Chặng ' + item.number + ' ' + item.title + ' ' + item.goal).includes(term))
  const active = stages.find(item => item.id === path.active)!
  const finished = new Set(path.finished)
  useLayoutEffect(() => {
    const node = list.current
    if (node) node.scrollTop = term ? 0 : Math.max(0, (node.querySelector<HTMLElement>('[aria-current]')?.offsetTop ?? 0) - 48)
  }, [term])

  return (
    <Popover.Content ref={panel} tabIndex={-1} aria-label={title} side="bottom" align="start" sideOffset={8} collisionPadding={12}
      onOpenAutoFocus={event => {
        if (window.matchMedia('(pointer: coarse)').matches) {
          event.preventDefault()
          panel.current?.focus({ preventScroll: true })
        }
      }}
      className="z-50 flex max-h-[min(26rem,var(--radix-popover-content-available-height))] w-[min(22rem,calc(100vw-24px))] flex-col overflow-hidden rounded-sm border-2 border-border bg-card shadow-hard">
      <div className="border-b-2 border-border px-3.5 pt-3 pb-2.5">
        <div className="flex items-center justify-between gap-2 text-sm">
          <h2 className="font-black">{title}</h2>
          <span className="shrink-0 text-xs font-semibold tabular-nums">{finished.size}/{stages.length} đã xong</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-xs bg-muted">
          <div className="h-full bg-ring" style={{ width: (finished.size / stages.length) * 100 + '%' }} />
        </div>
        <label className="mt-3 flex items-center gap-2 rounded-sm border border-border px-2 focus-within:ring-2 focus-within:ring-ring">
          <Search aria-hidden="true" className="size-4" />
          <input type="search" aria-label="Tìm chặng" placeholder="Tìm tên hoặc số chặng" className="h-9 min-w-0 flex-1 text-base outline-none sm:text-sm" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
      </div>
      {stage !== active && !finished.has(active.id) && (
        <Popover.Close asChild>
          <button className="flex cursor-pointer items-center gap-2 bg-primary px-3 py-2 text-sm font-bold hover:underline" onClick={() => choose(active)}>
            <CornerUpLeft className="size-4" aria-hidden="true" />Học tiếp chặng {active.number}
          </button>
        </Popover.Close>
      )}
      <div className="relative overflow-y-auto overscroll-contain p-1" ref={list}>
        {!matches.length && <p role="status" className="p-3 text-sm">Chưa có kết quả. Thử tên ngắn hơn nhé.</p>}
        {matches.map(item => (
          <Popover.Close asChild key={item.id}>
            <button type="button" onClick={() => choose(item)} aria-current={stage === item ? 'step' : undefined}
              className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-2 text-left text-sm font-semibold hover:bg-accent focus-visible:outline-offset-[-2px] aria-[current=step]:bg-secondary aria-[current=step]:font-black">
              <span className="w-7 shrink-0 text-center text-xs font-bold tabular-nums text-muted-foreground">{item.number}</span>
              <span className="min-w-0 flex-1">{item.title}</span>
              {finished.has(item.id) ? <Check className="size-4 shrink-0" aria-label="Đã xong" /> :
                item === active && <span className="shrink-0 text-xs font-semibold">Đang học</span>}
            </button>
          </Popover.Close>
        ))}
      </div>
    </Popover.Content>
  )
}

export function PathPicker(props: Props) {
  const { stage, stages, title } = props
  return (
    <Popover.Root>
      <Popover.Trigger aria-label={title + ', chặng ' + stage.number + ' trên ' + stages.length}
        className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-sm border-2 border-border bg-card px-2.5 text-sm font-bold tabular-nums shadow-hard-sm hover:bg-accent data-[state=open]:bg-secondary">
        <Route className="size-4" aria-hidden="true" />
        Chặng {stage.number}<span className="hidden text-muted-foreground sm:inline">/ {stages.length}</span>
        <ChevronDown className="size-4" aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal><StageList {...props} /></Popover.Portal>
    </Popover.Root>
  )
}
