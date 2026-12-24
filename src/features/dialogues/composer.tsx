import { useEffect, useRef, useState } from 'react'
import { Check, Delete, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { HintButtons } from '@/features/writing/hint-buttons'
import { feedback } from '@/features/writing/practice'
import { LetterBoard } from '@/features/writing/letter-board'
import type { Dialogue, Run } from './dialogues'

export function Composer({ line, partner, opening, record, update, send }: {
  line: Dialogue['turns'][number]
  partner: string
  opening: boolean
  record: Run
  update: (value: Run) => void
  send: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [hidden, setHidden] = useState(record.hint > 0)
  const { draft, hint } = record
  const result = feedback(draft, line.en)
  const { solved, wrong, needsSpace, word, letter } = result
  const shown = hidden ? 0 : hint

  useEffect(() => {
    // A delayed reply must not steal focus from the menu or a dictionary.
    if (window.matchMedia('(pointer: fine)').matches && !document.querySelector('[role="dialog"][data-state="open"], [role="listbox"][data-state="open"], [role="menu"][data-state="open"]')) {
      input.current?.focus({ preventScroll: true })
      input.current?.setSelectionRange(draft.length, draft.length)
    }
  }, [])

  return (
    <div className="space-y-2.5 p-3 sm:px-4">
      <label htmlFor="chat-input" className="block text-sm leading-snug text-muted-foreground">
        <strong className="text-foreground">{opening ? 'Hãy nhắn cho' : 'Hãy trả lời'} {partner}: </strong>
        “{line.vi}”
      </label>
      <LetterBoard input={input} answer={line.en} result={result} onSend={send}
        record={{ draft, hint: shown, solved, missed: false }}
        onType={value => update({ ...record, draft: value })} />
      {shown > 0 && !solved && (
        <p className={wrong ? 'rounded-sm border-l-4 border-ring bg-accent px-3 py-1 text-sm font-semibold' : 'sr-only'} lang="en">
          {shown === 2 ? line.en : line.en.split(/\s+/).map(w => w[0]).join(' ')}
        </p>
      )}
      <div className="flex items-center gap-1 sm:gap-2">
        {!solved && <HintButtons hint={hint} hidden={hidden} show={() => {
          if (hidden) setHidden(false)
          else update({ ...record, hint: hint === 0 ? 1 : 2 })
          input.current?.focus()
        }} hide={() => {
          setHidden(true)
          input.current?.focus()
        }} />}
        <div id="reply-help" role="status" className="mr-auto text-sm text-muted-foreground">
          {solved ? (
            <span className="flex items-center gap-1 font-bold text-green-800"><Check className="size-4" aria-hidden="true" />Đúng rồi!<span className="hidden sm:inline">Nhấn Enter để gửi.</span></span>
          ) : wrong ? (
            <span className="flex items-center gap-1 font-semibold text-red-700">
              <span className="max-sm:sr-only">{needsSpace ? 'Thiếu dấu cách' : 'Kiểm tra từ ' + word + ', ký tự ' + letter}</span>
              <Button variant="ghost" className="size-9 cursor-pointer p-0 hover:bg-red-50" aria-label="Xóa phần sai" title="Xóa phần sai (Esc)"
                onClick={() => {
                  update({ ...record, draft: result.prefix })
                  input.current?.focus()
                }}><Delete aria-hidden="true" /></Button>
            </span>
          ) : (
            <span className="max-sm:sr-only">{needsSpace ? 'Dấu cách hoặc Tab' : 'Gõ từng ký tự, nhấn Enter để gửi'}</span>
          )}
        </div>
        <Button onClick={send} disabled={!solved} aria-label="Gửi" title="Gửi (Enter)"
          className="h-11 cursor-pointer rounded-sm border-2 border-border bg-primary font-bold shadow-hard-sm hover:bg-secondary disabled:pointer-events-auto disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 disabled:shadow-none">
          <Send aria-hidden="true" /><span className="hidden min-[380px]:inline">Gửi</span>
        </Button>
      </div>
    </div>
  )
}
