import { memo, useLayoutEffect, useRef, useState } from 'react'
import { Languages } from 'lucide-react'
import { ListenButton } from '@/features/audio/speech'
import { DictionaryButton } from '@/features/dictionary/dictionary'
import type { Dialogue } from './dialogues'

function Avatar({ speaker, mine }: { speaker: string; mine: boolean }) {
  return (
    <span aria-hidden="true" className={'hidden size-9 shrink-0 place-items-center rounded-sm border-2 border-border font-black shadow-hard-sm min-[380px]:grid ' + (mine ? 'bg-secondary' : 'bg-primary')}>
      {speaker[0]}
    </span>
  )
}

function Message({ item, turn, mine }: {
  item: Dialogue
  turn: Dialogue['turns'][number]
  mine: boolean
}) {
  const [translated, setTranslated] = useState(false)
  const translation = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    if (translated) translation.current?.scrollIntoView({ block: 'nearest' })
  }, [translated])
  const translateLabel = translated ? 'Ẩn bản dịch' : 'Dịch sang tiếng Việt'
  return (
    <li className={'flex items-start gap-2 sm:gap-3 ' + (mine ? 'flex-row-reverse' : '')}>
      <Avatar speaker={turn.speaker} mine={mine} />
      <div className={'min-w-0 rounded-lg border-2 border-border px-2.5 pb-2 shadow-hard-sm sm:max-w-[85%] ' + (mine ? 'rounded-tr-none bg-secondary' : 'rounded-tl-none bg-card')}>
        <div className="-mr-1 flex flex-wrap items-center gap-0.5 text-sm">
          <strong className="mr-auto pr-1 text-xs min-[440px]:text-sm">
            {turn.speaker}{mine && ' · Bạn'}
          </strong>
          <button type="button" aria-label={translateLabel + ' “' + turn.en + '”'} title={translateLabel}
            aria-pressed={translated} onClick={() => setTranslated(!translated)}
            className="grid size-9 cursor-pointer place-items-center rounded-sm border-2 border-transparent hover:bg-accent aria-pressed:border-border aria-pressed:bg-primary">
            <Languages className="size-4" aria-hidden="true" />
          </button>
          <DictionaryButton compact sentence={turn} context={item.title} domain={item.domain} />
          <ListenButton compact text={turn.en} />
        </div>
        <p lang="en" className="text-base leading-snug font-bold wrap-anywhere sm:text-lg">{turn.en}</p>
        {translated && <p ref={translation} className="mt-2 scroll-mb-9 border-t border-border/30 pt-2 text-sm wrap-anywhere" role="status">{turn.vi}</p>}
      </div>
    </li>
  )
}

export const Transcript = memo(function Transcript({ item, role, history, incoming, complete }: {
  item: Dialogue
  role: string
  history: Dialogue['turns']
  incoming?: Dialogue['turns'][number]
  complete: boolean
}) {
  const list = useRef<HTMLOListElement>(null)
  useLayoutEffect(() => {
    const panel = list.current
    if (!panel) return
    const latest = () => { panel.scrollTop = panel.scrollHeight }
    latest()
    // Reflow on phone rotation can push the newest bubble out of view.
    let width = panel.clientWidth
    const resize = new ResizeObserver(() => {
      if (panel.clientWidth !== width) latest()
      width = panel.clientWidth
    })
    resize.observe(panel)
    return () => resize.disconnect()
  }, [history.length, incoming])

  return (
    <ol ref={list} aria-label="Tin nhắn" aria-live="polite"
      className={'space-y-3 overflow-y-auto border-b-2 border-border bg-muted bg-[radial-gradient(#d0d0d0_1px,transparent_1px)] bg-size-[14px_14px] p-3 sm:p-4 ' + (complete ? 'max-h-[50dvh]' : 'min-h-28 max-h-[clamp(9rem,32dvh,18rem)]')}>
      {!history.length && <li className="flex min-h-18 items-center justify-center text-center text-sm text-muted-foreground">Gửi tin nhắn đầu tiên để bắt đầu cuộc trò chuyện.</li>}
      {history.map((turn, index) => turn === incoming ? (
        <li key="typing" className="flex items-start gap-2 sm:gap-3">
          <Avatar speaker={turn.speaker} mine={false} />
          <span role="status" className="flex items-center gap-3 rounded-lg rounded-tl-none border-2 border-border bg-card p-3 text-sm shadow-hard-sm">
            <span><strong>{turn.speaker}</strong> đang nhập</span>
            <span aria-hidden="true" className="flex gap-1">
              {[0, 1, 2].map(i => <span key={i} className="size-2 rounded-full bg-foreground motion-safe:animate-bounce" style={{ animationDelay: i * 140 + 'ms', animationDuration: '700ms' }} />)}
            </span>
          </span>
        </li>
      ) : <Message key={index} item={item} turn={turn} mine={turn.speaker === role} />)}
    </ol>
  )
})
