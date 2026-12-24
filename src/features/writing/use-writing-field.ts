import { useEffect, useRef, useState, type ChangeEvent, type CompositionEvent, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react'
import { playEffect } from '@/features/audio/effects'
import { feedback, tabEdit, typingCue } from './practice'

type Field = HTMLInputElement | HTMLTextAreaElement
type Options<T extends Field> = {
  input: RefObject<T | null>
  answer: string
  draft: string
  result: ReturnType<typeof feedback>
  onType: (draft: string, result: ReturnType<typeof feedback>) => void
  onSend?: () => void
  readCursor?: (field: T) => void
  moveCursor?: (position: number) => void
}

const otherEditor = 'input, textarea, select, [contenteditable], [role="textbox"], [role="combobox"], [role="listbox"], [role="menu"], [role="slider"], [role="spinbutton"]'

function canResume(event: KeyboardEvent, field: Field) {
  const target = event.target
  if (!(target instanceof HTMLElement) || target === field || event.defaultPrevented ||
      event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.keyCode === 229) return false
  if (event.key !== 'Backspace' && event.key.length !== 1) return false
  if (target.closest(otherEditor) || target.isContentEditable || window.getSelection()?.isCollapsed === false) return false
  if (event.key === ' ' && target.closest('button, a, summary, [role], [tabindex]')) return false
  if (field.closest('[hidden], [inert], [aria-hidden="true"]')) return false
  const overlay = document.querySelectorAll('dialog[open], [role="dialog"][data-state="open"], [role="listbox"][data-state="open"]')
  return !overlay.length || overlay[overlay.length - 1].contains(field)
}

export function useWritingField<T extends Field>({ input, answer, draft, result, onType, onSend, readCursor, moveCursor }: Options<T>) {
  const [composing, setComposing] = useState<string | null>(null)
  const inComposition = useRef(false)
  const { solved, wrong, matched } = result

  useEffect(() => {
    const field = input.current
    if (!field || solved) return
    function resume(event: KeyboardEvent) {
      if (!field || !canResume(event, field)) return
      // Move before the browser performs the edit, preserving native undo and input events.
      field.focus({ preventScroll: true })
    }
    document.addEventListener('keydown', resume)
    return () => document.removeEventListener('keydown', resume)
  }, [input, solved])

  function commit(value: string, inputType?: string) {
    if (value === draft) return
    const next = feedback(value, answer)
    const cue = typingCue(result, next, inputType)
    if (cue) playEffect(cue)
    onType(value, next)
  }

  return {
    value: composing ?? draft,
    onCompositionStart() { inComposition.current = true },
    onCompositionEnd(event: CompositionEvent<T>) {
      inComposition.current = false
      setComposing(null)
      commit(event.currentTarget.value, 'insertFromComposition')
      readCursor?.(event.currentTarget)
    },
    onChange(event: ChangeEvent<T>) {
      const field = event.currentTarget
      if (inComposition.current) setComposing(field.value)
      else commit(field.value, (event.nativeEvent as InputEvent).inputType)
      readCursor?.(field)
    },
    onKeyDown(event: ReactKeyboardEvent<T>) {
      if (inComposition.current || event.nativeEvent.isComposing || event.keyCode === 229) return
      if (onSend && event.key === 'Enter') {
        event.preventDefault()
        if (solved && !event.repeat) onSend()
        return
      }
      if (event.key === 'Tab' && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey) {
        const field = event.currentTarget
        const edit = tabEdit(draft, result, field.selectionStart, field.selectionEnd)
        if (!edit) return
        event.preventDefault()
        if (edit.selectFrom !== undefined) {
          field.setSelectionRange(edit.selectFrom, draft.length)
          readCursor?.(field)
        } else {
          commit(edit.value)
          moveCursor?.(matched + 1)
        }
      }
      if (event.key === 'Escape' && wrong) {
        event.preventDefault()
        commit(result.prefix, 'deleteContentBackward')
        moveCursor?.(matched)
      }
    },
  }
}
