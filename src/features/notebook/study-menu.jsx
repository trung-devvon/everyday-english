import { lazy, Suspense, useMemo, useState } from 'react'
import { Tabs } from 'radix-ui'
import { BookMarked, Bookmark, ChartNoAxesColumn, Search, SlidersHorizontal, Volume2 } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { ListenButton, useLocalSpeech, VoicePicker } from '@/features/audio/speech'
import { catalogIndex } from '@/features/catalog/catalog-data'
import { filterIndex } from '@/features/catalog/search-index'
import { parseStudyDay } from '@/features/lessons/study-day'
import study from 'virtual:first-day'
import { BookmarkButton, useNotebook } from './bookmark'

const Progress = lazy(() => import('./progress'))
const tabs = [
  ['saved', 'Sổ tay', BookMarked],
  ['progress', 'Tiến độ', ChartNoAxesColumn],
  ['settings', 'Tùy chỉnh', SlidersHorizontal],
]
const action = 'cursor-pointer rounded-sm border-2 border-border bg-secondary font-bold shadow-hard-sm hover:bg-primary'
const pageSize = 10

function WordList({ ids, saved = false }) {
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('')
  const [page, setPage] = useState(0)
  const { data, isPending, isError, refetch } = useQuery({ ...catalogIndex, enabled: ids.size > 0 })
  const index = useMemo(() => new Map(data?.entries.map(entry => [entry.id, entry])), [data])
  const entries = useMemo(() => Array.from(ids, id => index.get(id)).filter(Boolean), [ids, index])
  const matches = filterIndex(entries, { query, kind })
  const last = Math.max(0, Math.ceil(matches.length / pageSize) - 1)
  const current = Math.min(page, last)
  const start = current * pageSize

  if (ids.size && isPending) return <p role="status">Đang tải từ và cụm từ…</p>
  if (ids.size && isError) return <div role="alert">Chưa tải được danh sách. <Button className={action} onClick={() => refetch()}>Thử lại</Button></div>
  if (!entries.length) return (
    <div className="rounded-sm border-2 border-dashed border-border/40 bg-background px-5 py-8 text-center text-sm leading-relaxed">
      {saved && <Bookmark className="mx-auto mb-3 size-8 fill-primary" aria-hidden="true" />}
      <p className="font-bold">{saved ? 'Sổ tay còn trống' : 'Bạn chưa có từ nào ở đây'}</p>
      <p className="mx-auto mt-1 max-w-72">{saved ? 'Nhấn biểu tượng đánh dấu bên cạnh từ hoặc cụm từ khi học để lưu vào đây.' : 'Viết đúng một từ hoặc tự đánh giá thẻ ôn để ghi nhận tiến độ.'}</p>
    </div>
  )

  return (
    <div className="space-y-3">
      <label className="flex h-11 items-center gap-2 rounded-sm border-2 border-border px-3 shadow-hard-sm focus-within:ring-2 focus-within:ring-ring">
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <input type="search" aria-label="Tìm trong danh sách" placeholder="Tìm từ hoặc nghĩa tiếng Việt" className="min-w-0 grow outline-none"
          value={query} onChange={e => { setQuery(e.target.value); setPage(0) }} />
      </label>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Loại từ">
        {[['', 'Tất cả'], ['word', 'Từ'], ['phrase', 'Cụm từ']].map(([value, label]) => (
          <button type="button" key={value} aria-pressed={kind === value} onClick={() => { setKind(value); setPage(0) }}
            className="min-h-9 cursor-pointer rounded-sm border border-border px-2 text-sm font-bold hover:bg-accent aria-pressed:bg-primary">
            {label} <span className="font-normal tabular-nums">{value ? entries.filter(item => item.kind === value).length : entries.length}</span>
          </button>
        ))}
      </div>
      {!matches.length && <p role="status" className="py-4 text-sm">Không tìm thấy từ phù hợp.</p>}
      <ul className="divide-y divide-border/20">
        {matches.slice(start, start + pageSize).map(entry => (
          <li key={entry.id} className="flex items-center gap-1 py-3">
            <div className="min-w-0 grow wrap-anywhere">
              <strong lang="en" className="text-lg leading-tight">{entry.label}</strong>
              <p className="mt-0.5 text-sm text-muted-foreground">{entry.meaning}</p>
            </div>
            <ListenButton compact text={entry.label} />
            <BookmarkButton id={entry.id} label={entry.label} />
          </li>
        ))}
      </ul>
      {last > 0 && <div className="flex items-center justify-between gap-2 text-sm">
        {[-1, 1].map(by => <Button key={by} className={action + ' disabled:pointer-events-auto disabled:cursor-not-allowed ' + (by > 0 ? 'order-last' : '')}
          disabled={by < 0 ? !current : current === last} onClick={e => {
            setPage(current + by)
            e.currentTarget.closest('[role="tabpanel"]').scrollTop = 0
          }}>{by < 0 ? 'Trước' : 'Sau'}</Button>)}
        <span aria-live="polite">{current + 1} / {last + 1}</span>
      </div>}
    </div>
  )
}

function VoiceSettings() {
  const { speak, supported, failed } = useLocalSpeech()
  const sample = useMemo(() => {
    const day = study.firstDay
    try { return parseStudyDay(day, day.week, day.day).situations[0]?.turns[0]?.en }
    catch { return null }
  }, [])
  return (
    <div className="space-y-5">
      <h2 className="text-xl font-black">Giọng đọc</h2>
      <VoicePicker />
      {supported && sample && <div className="rounded-sm border-2 border-border bg-accent p-4 shadow-hard-sm">
        <p lang="en" className="mb-3 text-lg font-semibold">{sample}</p>
        <Button className={action} onClick={() => speak(sample)}><Volume2 />Nghe thử</Button>
        {failed && <p role="status" className="mt-3 text-sm">Thiết bị chưa phát được âm thanh.</p>}
      </div>}
      <p className="text-sm leading-relaxed text-muted-foreground">Giọng bạn chọn áp dụng cho mọi bài học trên trình duyệt này. Danh sách giọng tùy thuộc vào thiết bị.</p>
    </div>
  )
}

export default function StudyMenu() {
  const { ids, error } = useNotebook()
  return (
    <Tabs.Root defaultValue="saved" className="flex min-h-0 grow flex-col">
      <Tabs.List aria-label="Menu học tập" className="grid grid-cols-3 gap-1 border-b-2 border-border p-2 sm:gap-2 sm:px-5">
        {tabs.map(([value, label, Icon]) => (
          <Tabs.Trigger key={value} value={value} className="flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-sm border-2 border-transparent text-sm font-bold hover:bg-accent data-[state=active]:border-border data-[state=active]:bg-secondary data-[state=active]:shadow-hard-sm">
            <Icon className="size-4 max-[370px]:hidden" aria-hidden="true" />{label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {error && <p role="alert" className="bg-primary px-4 py-2 text-sm">Không thể truy cập sổ tay đã lưu. Thay đổi có thể chỉ còn trong thẻ này.</p>}
      {tabs.map(([value]) => (
        <Tabs.Content key={value} value={value} className="min-h-0 grow overflow-y-auto overscroll-contain p-4 pb-10 sm:p-6">
          {value === 'saved' ? <>
            <h2 className="mb-4 text-xl font-black">Sổ tay từ vựng</h2>
            <WordList ids={ids} saved />
          </> : value === 'settings' ? <VoiceSettings /> :
            <Suspense fallback={<p role="status">Đang đọc tiến độ…</p>}><Progress>{learned => <WordList ids={learned} />}</Progress></Suspense>}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  )
}
