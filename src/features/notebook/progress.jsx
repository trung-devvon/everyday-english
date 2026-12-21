import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { dueDecks, useFlashcardProgress } from '@/features/flashcards/progress-store'
import { buildPath, pathSchema, pathStorageKey, sessionPaths } from '@/features/lessons/learning-path'
import { solvedIds } from '@/features/writing/practice'
import { topics } from '@/lib/topics'
import study from 'virtual:first-day'
import subjects from 'virtual:writing-subjects'

const stages = buildPath(study.schedule)
const tracks = [
  { label: 'Bài học', stages },
  { label: 'Viết tổng hợp', topic: 'mixed', stages },
  ...Object.entries(subjects).map(([topic, schedule]) => ({ label: topics[topic].label, topic, stages: buildPath(schedule) })),
]

function read(key) {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') }
  catch { return null }
}

// Read a snapshot only when this tab opens. Never retain drafts in the menu.
function snapshot() {
  const solved = new Set()
  let unavailable = false
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith('everyday-english:writing:v1:')) {
        for (const id of solvedIds(read(key))) solved.add(id)
      }
    }
  } catch { unavailable = true }
  const paths = tracks.map(({ label, topic, stages }) => {
    const key = pathStorageKey(topic)
    const parsed = pathSchema.safeParse(sessionPaths.get(key) ?? read(key))
    const finished = new Set(parsed.success ? parsed.data.finished : [])
    return { label, done: stages.filter(stage => finished.has(stage.id)).length, total: stages.length }
  })
  return { solved, paths, unavailable }
}

function Meter({ path: { label, done, total } }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between gap-2 text-sm font-bold"><span>{label}</span><span className="tabular-nums">{done} / {total}</span></div>
      <div className="h-2.5 overflow-hidden rounded-sm border border-border bg-card">
        <div className="h-full bg-secondary" style={{ width: (total ? 100 * done / total : 0) + '%' }} />
      </div>
    </div>
  )
}

export default function Progress({ children }) {
  const [{ paths, solved, unavailable }] = useState(snapshot)
  const decks = useFlashcardProgress(s => s.decks)
  const { data, isPending } = useQuery({ queryKey: ['review-history'], queryFn: dueDecks })
  const learned = useMemo(() => {
    const ids = new Set(solved)
    for (const deck of Object.values({ ...data, ...decks })) {
      for (const id of deck.rememberedIds) ids.add(id)
      for (const id of Object.keys(deck.reviews ?? {})) ids.add(id)
    }
    return ids
  }, [solved, data, decks])
  return (
    <>
      {unavailable && <p role="alert" className="mb-3 bg-primary p-2 text-sm">Không đọc được tiến độ đã lưu trên thiết bị.</p>}
      <h2 className="mb-3 text-xl font-black">Chặng đã hoàn thành</h2>
      <div className="space-y-3 rounded-sm border-2 border-border bg-accent p-4 shadow-hard-sm">
        <Meter path={paths[0]} />
        <Meter path={paths[1]} />
        <details className="group space-y-3 border-t border-border/30 pt-3">
          <summary className="flex cursor-pointer items-center justify-between text-sm font-bold">Viết theo chủ đề<ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" /></summary>
          {paths.slice(2).map(path => <Meter key={path.label} path={path} />)}
        </details>
      </div>
      <h2 className="mt-6 text-xl font-black">Từ và cụm từ đã học</h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">Mỗi mục bạn đã viết đúng hoặc đánh giá khi ôn thẻ chỉ được tính một lần.</p>
      {isPending ? <p role="status">Đang đọc lịch sử ôn thẻ…</p> : children(learned)}
    </>
  )
}
