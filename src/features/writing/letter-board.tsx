import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, RefObject } from 'react'
import { useWritingField } from './use-writing-field'
import { draftOffset, feedback, visibleText } from './practice'
import type { Attempt } from './practice'
import './letter-board.css'

type BoardProps = {
  input: RefObject<HTMLInputElement | null>
  answer: string
  record: Attempt
  result: ReturnType<typeof feedback>
  onType: (draft: string, result: ReturnType<typeof feedback>) => void
  onSend?: () => void
}

// One native input handles selection, paste, mobile keyboards and composition.
// The tiles project its value onto the word boundaries of the lesson answer.
export function LetterBoard({ input, answer, record, result, onType, onSend }: BoardProps) {
  const { draft, hint, solved } = record
  const chat = !!onSend
  const [selection, setSelection] = useState([result.typed.length, result.typed.length])
  const fieldProps = useWritingField({ input, answer, draft, result, onType, onSend, readCursor,
    moveCursor: position => setSelection([position, position]) })
  const savedSelection = useRef<{ value: string; from: number; to: number } | null>(null)
  const { typed, matched, wrong } = fieldProps.value === draft ? result : feedback(fieldProps.value, answer)
  const words = answer.trim().split(/\s+/)
  const length = visibleText(answer).length
  const [start, end] = selection

  useEffect(() => {
    const field = input.current
    if (!field) return
    function followCursor() {
      if (document.activeElement !== field) return
      const cursor = field?.parentElement?.querySelector('[data-cursor], [data-selected], [data-tail]')
      if (!cursor) return
      const top = window.visualViewport?.offsetTop ?? 0
      const height = window.visualViewport?.height ?? window.innerHeight
      const rect = cursor.getBoundingClientRect()
      const panel = cursor.closest('[data-practice-scroll]')
      if (panel) {
        const bounds = panel.getBoundingClientRect()
        if (rect.top < bounds.top + 8 || rect.bottom > bounds.bottom - 24) {
          panel.scrollBy(0, rect.top - bounds.top - bounds.height / 2)
        }
        return
      }
      if (rect.top < top + 12 || rect.bottom > top + height - 48) {
        window.scrollBy(0, rect.top - top - height / 2)
      }
    }
    const frame = requestAnimationFrame(followCursor)
    window.visualViewport?.addEventListener('resize', followCursor)
    return () => {
      cancelAnimationFrame(frame)
      window.visualViewport?.removeEventListener('resize', followCursor)
    }
  }, [input, start, end, solved])

  function readCursor(field: HTMLInputElement) {
    const from = visibleText(field.value.slice(0, field.selectionStart ?? 0)).length
    const to = visibleText(field.value.slice(0, field.selectionEnd ?? 0)).length
    setSelection([from, to])
  }

  function tile(index: number, expected: string, initial = false) {
    const space = expected === ' '
    const char = solved ? expected : typed[index]
    const suggested = !char && !space && (hint === 2 || (hint === 1 && initial))
    const state = char ? (index < matched ? 'correct' : 'wrong') : suggested ? 'hint' : 'empty'
    const cursor = !solved && start === end && start === index
    const tail = !solved && start === end && start === index + 1 && start >= length && start === typed.length
    return (
      <span key={index} data-position={index} data-state={state}
        data-cursor={cursor || undefined} data-tail={tail || undefined} data-selected={index >= start && index < end || undefined}
        className={space ? 'letter-cell word-gap' : 'letter-cell'}>
        {char === ' ' ? (space && !cursor ? '' : '␣') : char || (suggested ? expected : space && cursor ? '␣' : '')}
      </span>
    )
  }

  let position = 0
  return (
    <div className="letter-board" data-chat={chat || undefined} data-solved={solved || undefined}>
      {(!solved || chat) && (
        <input ref={input} type="text" id={chat ? 'chat-input' : 'writing-input'} lang="en" spellCheck={false}
          className="absolute inset-0 z-10 size-full cursor-text text-base opacity-0"
          autoComplete="off" autoCorrect="off" autoCapitalize="none" enterKeyHint={chat ? 'send' : 'done'}
          maxLength={300} {...fieldProps} aria-invalid={wrong} aria-describedby={chat ? 'reply-help' : 'writing-help'}
          onSelect={event => readCursor(event.currentTarget)}
          onBlur={({ currentTarget: field }) => {
            savedSelection.current = { value: field.value, from: field.selectionStart ?? 0, to: field.selectionEnd ?? 0 }
          }}
          onFocus={({ currentTarget: field }) => {
            // Tab can select the entire native input before focus fires.
            const saved = savedSelection.current
            if (field.value && field.selectionStart === 0 && field.selectionEnd === field.value.length) {
              if (saved?.value === field.value) field.setSelectionRange(saved.from, saved.to)
              else field.setSelectionRange(field.value.length, field.value.length)
            }
            readCursor(field)
          }}
          onClick={event => {
            const field = event.currentTarget
            const cells = field.parentElement!.querySelectorAll<HTMLElement>('[data-position]')
            let offset = draft.length
            for (const cell of cells) {
              const rect = cell.getBoundingClientRect()
              if (event.clientY >= rect.top && event.clientY <= rect.bottom &&
                  event.clientX >= rect.left && event.clientX <= rect.right) {
                const at = Number(cell.dataset.position) + Number(event.clientX > rect.left + rect.width / 2)
                offset = draftOffset(draft, at)
                break
              }
            }
            field.setSelectionRange(offset, offset)
            readCursor(field)
          }}
        />
      )}
      <div aria-hidden="true" lang="en" className="letter-lines" data-long={length > 45 || undefined}>
        {words.map((word, i) => {
          const letters = visibleText(word)
          const punctuation = word.slice(letters.length)
          const offset = position
          const trailingSpace = i < words.length - 1
          position += letters.length + Number(trailingSpace)
          return (
            <span className="letter-word" key={i} style={{ '--columns': word.length + Number(trailingSpace) } as CSSProperties}>
              {letters.split('').map((letter, j) => tile(offset + j, letter, j === 0))}
              {punctuation && <span className="letter-punctuation">{punctuation}</span>}
              {trailingSpace && tile(position - 1, ' ')}
            </span>
          )
        })}
        {wrong && typed.slice(length).split('').map((_, i) => tile(length + i, ''))}
      </div>
    </div>
  )
}
