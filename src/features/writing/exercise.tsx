import { useEffect, useRef, useState } from 'react'
import { ArrowRight, CheckCheck, CircleAlert, Delete, Keyboard, Space } from 'lucide-react'
import { ListenButton } from '@/features/audio/speech'
import { BookmarkButton } from '@/features/notebook/bookmark'
import { Button } from '@/components/ui/button'
import { feedback, visibleText, type Attempt, type Prompt } from './practice'
import { HintButtons } from './hint-buttons'
import { LetterBoard } from './letter-board'

export const writingButton = 'h-11 cursor-pointer rounded-sm border-2 border-border font-bold shadow-hard-sm motion-reduce:transition-none disabled:pointer-events-auto disabled:cursor-not-allowed disabled:shadow-none'
const instructions = {
  word: 'Viết từ tiếng Anh có nghĩa là',
  phrase: 'Viết cụm từ tiếng Anh có nghĩa là',
  sentence: 'Viết câu này bằng tiếng Anh',
}

export function Exercise({ item, record, update, advance, last }: {
  item: Omit<Prompt, 'scene'>
  record: Attempt
  update: (changes: Partial<Attempt>) => void
  advance: () => void
  last: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const [hidden, setHidden] = useState(false)
  const { draft, hint, solved } = record
  const result = feedback(draft, item.answer)
  const { wrong, needsSpace, prefix, word, letter } = result
  const count = item.answer.trim().split(/\s+/).length
  const error = needsSpace ? 'Cần dấu cách sau từ thứ ' + word
    : result.matched === visibleText(item.answer).length ? 'Bạn đã gõ dư ở cuối'
    : (count > 1 ? 'Từ ' + word + ' sai ở ký tự ' : 'Sai từ ký tự ') + letter

  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) {
      const field = input.current
      if (next.current) next.current.focus({ preventScroll: true })
      else field?.focus({ preventScroll: true })
      field?.setSelectionRange(field.value.length, field.value.length)
    }
  }, [])

  function type(value: string, state = feedback(value, item.answer)) {
    update({ draft: value, solved: state.solved, missed: record.missed || state.wrong })
    if (state.solved) requestAnimationFrame(() => next.current?.focus())
  }

  function fix() {
    type(prefix)
    input.current?.focus()
    requestAnimationFrame(() => input.current?.setSelectionRange(prefix.length, prefix.length))
  }

  function showHint() {
    if (hidden) setHidden(false)
    else update({ hint: hint === 0 ? 1 : 2 })
    input.current?.focus()
  }

  return (
    <div className="p-4 sm:p-7">
      {item.previousLine && (
        <p className="mb-5 w-fit rounded-sm border border-border bg-accent px-3 py-2 text-sm">
          <strong className="mr-2">A</strong><span lang="en">{item.previousLine}</span>
        </p>
      )}
      <label htmlFor={solved ? undefined : 'writing-input'} className="block">
        <span className="text-sm font-semibold text-muted-foreground">{instructions[item.kind]}</span>
        <span className="mt-1 block text-2xl leading-snug font-black tracking-tight text-pretty sm:text-3xl">
          {item.kind === 'sentence' && <span className="mr-2 inline-grid size-7 place-items-center rounded-sm border border-border bg-secondary align-middle text-sm">{item.previousLine ? 'B' : 'A'}</span>}
          {item.question}
        </span>
      </label>
      <div className="mt-5">
        <LetterBoard input={input} answer={item.answer} result={result} onType={type}
          record={hidden ? { ...record, hint: 0 } : record} />
      </div>
      <div id="writing-help" role="status" className="mt-3 text-sm">
        {solved ? (
          <>
            <p className="flex items-center gap-2 font-bold text-green-800">
              <CheckCheck className="size-5" aria-hidden="true" />
              {hint === 2 && !hidden ? 'Đã viết đúng theo mẫu!' : 'Chính xác!'}
              <span className="sr-only" lang="en">{item.answer}</span>
            </p>
            {item.note && <p className="mt-2 leading-relaxed">{item.note}</p>}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {wrong ? (
                <span className="flex items-center gap-1.5 font-bold text-red-700"><CircleAlert className="size-4" aria-hidden="true" />{error}<span className="hidden sm:inline">· Tab để chọn phần sai</span></span>
              ) : needsSpace ? (
                <span className="flex items-center gap-2 font-semibold"><Space className="size-5" aria-hidden="true" />Nhấn phím cách hoặc Tab để sang từ tiếp theo</span>
              ) : (
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Keyboard className="size-5" aria-hidden="true" />
                  {hint && !hidden ? hint === 1 ? 'Gợi ý chữ đầu mỗi từ' : 'Viết lại theo mẫu' :
                    draft ? count > 1 ? 'Từ ' + word + ' / ' + count : 'Đúng rồi, viết tiếp nhé!' : 'Gõ trực tiếp hoặc chạm vào ô chữ để viết'}
                </span>
              )}
              <span aria-hidden="true" className="ml-auto font-semibold tabular-nums text-muted-foreground">
                {prefix.replaceAll(' ', '').length}/{visibleText(item.answer).replaceAll(' ', '').length} ký tự
              </span>
            </div>
            {!!hint && !hidden && (
              <div className={wrong || (hint === 1 && item.context) ? 'mt-3 border-l-4 border-ring bg-accent px-3 py-2' : 'sr-only'}>
                {hint === 1 && item.context && <p lang="en" className="text-base">{item.context}</p>}
                <span lang="en" className={wrong ? 'text-base font-semibold' : 'sr-only'}>
                  {hint === 2 ? item.answer : item.answer.split(' ').map(w => w[0]).join(' ')}
                </span>
              </div>
            )}
          </>
        )}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {solved ? (
          <>
            <ListenButton text={item.answer} />
            {item.kind !== 'sentence' && <BookmarkButton id={item.id} label={item.answer} />}
            <Button ref={next} className={writingButton + ' ml-auto'} onClick={advance}>
              {last} <ArrowRight aria-hidden="true" />
            </Button>
          </>
        ) : (
          <>
            <HintButtons hint={hint} hidden={hidden} show={showHint} hide={() => {
              setHidden(true)
              input.current?.focus()
            }} />
            {wrong && (
              <Button className={writingButton + ' ml-auto'} onClick={fix} title="Xóa phần sai (Esc)">
                <Delete aria-hidden="true" />Xóa phần sai
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  )
}
