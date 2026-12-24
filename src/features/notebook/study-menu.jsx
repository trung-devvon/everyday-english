import { lazy, Suspense, useMemo, useState } from 'react'
import { Tabs } from 'radix-ui'
import { BookMarked, Bookmark, ChartNoAxesColumn, Search, SlidersHorizontal, Volume2 } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { AppSettings } from '@/app/pwa'
import { EffectSettings } from '@/features/audio/effect-settings'
import { DictionaryButton } from '@/features/dictionary/dictionary'
import { Button } from '@/components/ui/button'
import { ListenButton, useSpeech, VoicePicker } from '@/features/audio/speech'
import { catalogIndex } from '@/features/catalog/catalog-data'
import { filterIndex } from '@/features/catalog/search-index'
import { parseStudyDay } from '@/features/lessons/study-day'
import study from 'virtual:first-day'
import { BookmarkButton, useNotebook } from './bookmark'
import { usePersonalCards } from './personal-store'
import { PersonalList } from './personal-list'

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
      <label className="field-frame flex h-11 cursor-text items-center gap-2 px-3">
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <input type="search" aria-label="Tìm trong danh sách" placeholder="Tìm từ hoặc nghĩa tiếng Việt" className="h-full min-w-0 grow text-base sm:text-sm"
          value={query} onChange={e => { setQuery(e.target.value); setPage(0) }} />
      </label>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Loại từ">
        {[['', 'Tất cả'], ['word', 'Từ vựng'], ['phrase', 'Cụm từ']].map(([value, label]) => (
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
              <DictionaryButton term={entry.label} meaning={entry.meaning} domain={entry.domains[0]} kind={entry.kind} />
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

function Notebook({ ids }) {
  const { data, error } = usePersonalCards()
  const [source, setSource] = useState(null)
  const personal = source ? source === 'personal' : !ids.size || Boolean(data?.length)
  return <>
    <h2 className="mb-3 text-xl font-black max-sm:sr-only">Sổ tay từ vựng</h2>
    <div role="group" aria-label="Nguồn thẻ" className="mb-4 grid grid-cols-2 gap-1 rounded-sm border-2 border-border bg-muted p-1">
      {[['personal', 'Cá nhân', data?.length], ['course', 'Bài học', ids.size]].map(([value, label, count]) =>
        <button key={value} type="button" aria-pressed={personal === (value === 'personal')} onClick={() => setSource(value)}
          className="min-h-10 cursor-pointer rounded-sm border-2 border-transparent text-sm font-bold hover:bg-accent aria-pressed:border-border aria-pressed:bg-secondary">
          {label} {count !== undefined && <span className="font-normal">({count})</span>}
        </button>)}
    </div>
    {!personal ? <WordList ids={ids} saved /> : error ? <p role="alert">Không đọc được thẻ cá nhân. Hãy kiểm tra quyền lưu dữ liệu của trình duyệt.</p>
      : data ? <PersonalList cards={data} /> : <p role="status">Đang mở sổ tay…</p>}
  </>
}

function VoiceSettings() {
  const { speak, supported, failed } = useSpeech()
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
      <p className="text-sm leading-relaxed text-muted-foreground">Mặc định, văn bản cần đọc được gửi đến Google Dịch qua <a className="cursor-pointer font-bold underline" href="https://dict.minhqnd.com/" target="_blank" rel="noreferrer">@minhqnd</a>. Khi mất mạng hoặc không phát được, ứng dụng sẽ thử giọng trên thiết bị. Giọng tiếng Anh bạn chọn áp dụng cho mọi bài học.</p>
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
          {value === 'saved' ? <Notebook ids={ids} /> : value === 'settings' ? <><EffectSettings /><VoiceSettings /><AppSettings /></> :
            <Suspense fallback={<p role="status">Đang đọc tiến độ…</p>}><Progress>{learned => <WordList ids={learned} />}</Progress></Suspense>}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  )
}
