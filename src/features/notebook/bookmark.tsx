import { useEffect } from 'react'
import { Bookmark } from 'lucide-react'
import { create } from 'zustand'
import { z } from 'zod/mini'

const key = 'everyday-english:notebook:v1'
const schema = z.array(z.string().check(z.minLength(1), z.maxLength(256)))

function readNotebook() {
  try {
    return { ids: new Set(schema.parse(JSON.parse(localStorage.getItem(key) ?? '[]'))), error: false }
  } catch {
    return { ids: new Set<string>(), error: true }
  }
}

export const useNotebook = create(readNotebook)

export function useNotebookSync() {
  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key === key || event.key === null) useNotebook.setState(readNotebook())
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])
}

function toggle(id: string) {
  const { ids, error } = useNotebook.getState()
  const current = error ? ids : readNotebook().ids
  const next = current.has(id) ? new Set(current) : new Set([id, ...current])
  if (current.has(id)) next.delete(id)
  try {
    localStorage.setItem(key, JSON.stringify([...next]))
    useNotebook.setState({ ids: next, error: false })
  } catch {
    useNotebook.setState({ ids: next, error: true })
  }
}

export function BookmarkButton({ id, label }: { id: string; label: string }) {
  const saved = useNotebook(state => state.ids.has(id))
  const action = saved ? 'Bỏ lưu ' + label : 'Lưu ' + label + ' vào sổ tay'
  return (
    <button type="button" title={action} aria-label={action} aria-pressed={saved} onClick={() => toggle(id)}
      className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-sm border-2 border-transparent hover:bg-secondary aria-pressed:border-border aria-pressed:bg-primary aria-pressed:shadow-hard-sm">
      <Bookmark aria-hidden="true" className="size-[18px]" fill={saved ? 'currentColor' : 'none'} />
    </button>
  )
}
