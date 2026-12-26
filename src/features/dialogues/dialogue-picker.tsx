import { Check, CheckCheck, ChevronDown, ListFilter, MessagesSquare } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { Select } from '@/components/ui/select'
import { topics } from '@/lib/topics'
import { roleComplete, roleKey, type Dialogue, type Filters, type Progress } from './dialogues'

const levels = [
  { id: 'easy', label: 'Dễ' },
  { id: 'medium', label: 'Vừa' },
  { id: 'hard', label: 'Khó' },
] as const

const topicNames = {
  daily: 'Daily life',
  company: 'At work',
  travel: 'Travel',
  client: 'Customer service',
  it_interview: 'IT interviews',
}

export function DialogueHeader({ level, change }: {
  level: Filters['level']
  change: (level: Filters['level']) => void
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3 sm:mb-5">
      <h1 className="flex items-center gap-2 text-2xl font-black tracking-tight sm:text-3xl">
        <MessagesSquare className="size-7 sm:size-8" aria-hidden="true" />Luyện hội thoại
      </h1>
      <div role="group" aria-label="Độ khó"
        className="grid w-full grid-cols-3 gap-1 rounded-sm border-2 border-border bg-card p-1 shadow-hard-sm sm:w-72">
        {levels.map(({ id, label }, index) => (
          <button key={id} type="button" aria-pressed={id === level} onClick={() => change(id)}
            className="flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xs border-2 border-transparent text-sm font-bold hover:bg-accent aria-pressed:border-border aria-pressed:bg-primary">
            <span aria-hidden="true" className="flex h-4 items-end gap-0.5">
              {[0, 1, 2].map(bar => <span key={bar} className={'w-1 bg-foreground ' + (bar > index ? 'opacity-20' : '')} style={{ height: 6 + bar * 5 }} />)}
            </span>
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

type PickerProps = {
  item: Dialogue
  choices: Dialogue[]
  choose: (target: Dialogue) => void
}

export function TopicPicker({ items, item, choose }: Omit<PickerProps, 'choices'> & { items: Dialogue[] }) {
  const domains = [...new Set(items.map(dialogue => dialogue.domain))]
  function changeDomain(domain: string) {
    if (domain === item.domain) return
    const first = items.find(dialogue => dialogue.domain === domain)
    if (first) choose(first)
  }
  return (
    <>
      <div role="group" aria-label="Chủ đề hội thoại" className="mb-5 hidden gap-2.5 md:grid md:grid-cols-5">
        {domains.map(domain => {
          const { icon: Icon, label } = topics[domain]
          return (
            <button type="button" key={domain} aria-pressed={item.domain === domain} onClick={() => changeDomain(domain)}
              className="flex min-h-16 cursor-pointer items-center justify-center gap-2 rounded-sm border-2 border-border bg-card px-1 py-2 text-left shadow-hard-sm hover:bg-accent aria-pressed:bg-secondary lg:gap-3">
              <Icon aria-hidden="true" className="size-5 shrink-0 lg:size-6" />
              <span>
                <span className="block text-sm font-extrabold lg:text-base">{label}</span>
                <span lang="en" className="block text-xs font-medium">{topicNames[domain]}</span>
              </span>
            </button>
          )
        })}
      </div>
      <Select label="Chủ đề hội thoại" className="mb-3 min-h-11 min-w-0 bg-secondary md:hidden" value={item.domain}
        options={domains.map(domain => ({ value: domain, label: topics[domain].label + ' · ' + topicNames[domain] }))}
        onValueChange={changeDomain} />
    </>
  )
}

type ListProps = PickerProps & { runs: Progress['runs'] }

function completedRoles(item: Dialogue, runs: Progress['runs']) {
  return item.roles.filter(name => roleComplete(item, name, runs[roleKey(item, name)])).length
}

export function SituationTitle({ item, choices, choose, runs }: ListProps) {
  const title = (
    <span>
      {item.title}
      <span className="mt-0.5 block text-sm font-medium tracking-normal sm:text-base" lang="en">{item.titleEn}</span>
    </span>
  )
  return (
    <h2 className="min-w-0 flex-1 text-lg leading-tight font-black tracking-tight sm:text-2xl">
      <span className="hidden md:block">{title}</span>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger className="flex min-h-11 w-full cursor-pointer items-center gap-2 text-left md:hidden">
          <span className="sr-only">Chọn tình huống </span>{title}
          <ChevronDown className="size-5 shrink-0" aria-hidden="true" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="start" collisionPadding={12} sideOffset={6} aria-label="Tình huống"
            className="z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-sm border-2 border-border bg-card p-1 shadow-hard">
            {choices.map(dialogue => (
              <DropdownMenu.Item key={dialogue.id} onSelect={() => choose(dialogue)}
                aria-current={item === dialogue ? 'step' : undefined}
                className="flex min-h-14 cursor-pointer items-center justify-between gap-2 rounded-sm p-2 text-sm outline-none aria-[current=step]:bg-secondary data-[highlighted]:bg-primary">
                <span>
                  <strong className="block">{dialogue.title}</strong>
                  <span lang="en">{dialogue.titleEn}</span>
                </span>
                <span className="shrink-0 text-xs font-bold">{completedRoles(dialogue, runs)}/2 nhân vật</span>
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </h2>
  )
}

export function DialogueList({ item, choices, choose, runs }: ListProps) {
  return (
    <aside aria-label="Danh sách tình huống" className="hidden min-w-0 md:block">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-black"><ListFilter aria-hidden="true" className="size-5" />Tình huống</h2>
      <ul className="space-y-3">
        {choices.map(dialogue => {
          const done = completedRoles(dialogue, runs)
          return (
            <li key={dialogue.id}>
              <button type="button" onClick={() => choose(dialogue)} aria-current={item === dialogue ? 'step' : undefined}
                className="w-full cursor-pointer rounded-sm border-2 border-border bg-card p-3 text-left shadow-hard-sm hover:bg-accent aria-[current=step]:bg-secondary lg:p-4">
                <span className="flex items-start justify-between gap-2 text-base leading-snug font-extrabold">
                  {dialogue.title}
                  {item === dialogue && <Check className="size-5 shrink-0" aria-hidden="true" />}
                </span>
                <span lang="en" className="mt-0.5 block text-sm">{dialogue.titleEn}</span>
                <span className="mt-3 flex flex-wrap items-center justify-between gap-1 text-xs font-semibold">
                  {dialogue.roles.join(' & ')}
                  <span className="flex items-center gap-1 tabular-nums">
                    {done === 2 && <CheckCheck className="size-4" aria-hidden="true" />}
                    <span className="sr-only">Đã xong </span>{done}/2 nhân vật
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
