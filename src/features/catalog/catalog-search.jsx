import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { BookOpen, ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { catalogDetail, catalogIndex, searchCatalog } from './catalog-data'
import { topics } from '@/lib/topics'
import { ListenButton } from '@/features/audio/speech'
import { DictionaryButton } from '@/features/dictionary/dictionary'
import { BookmarkButton } from '@/features/notebook/bookmark'

const pageSize = 12
const emptyFilters = { query: '', domain: '', kind: '', level: '' }
const kinds = { word: 'Từ vựng', phrase: 'Cụm từ' }
const number = new Intl.NumberFormat('vi-VN')
const outlineButton = 'cursor-pointer rounded-sm border-2 border-border bg-card font-bold shadow-hard-sm hover:bg-accent dark:bg-card dark:hover:bg-accent disabled:pointer-events-auto disabled:cursor-not-allowed disabled:shadow-none'

function CatalogDetail({ entry, query, domain }) {
  const card = query.data?.[entry.id]
  const state = query.isPending ? 'loading' : card ? 'ready' : 'error'
  const examples = card?.examples ?? []
  const orderedExamples = domain
    ? [...examples.filter(item => item.domain === domain), ...examples.filter(item => item.domain !== domain)]
    : examples

  return (
    <article aria-label="Chi tiết từ tra cứu" className="overflow-hidden rounded-sm border-2 border-border bg-card shadow-hard-sm">
      <div className="border-b-2 border-border bg-primary p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="rounded-sm border-border bg-card">{kinds[entry.kind]}</Badge>
          {entry.level && <Badge variant="outline" className="rounded-sm border-border bg-primary">{entry.level}</Badge>}
          <span className="ml-auto"><ListenButton key={entry.id} compact text={entry.label} /></span>
          <BookmarkButton id={entry.id} label={entry.label} />
        </div>
        <h3 lang="en" className="mt-2 text-3xl leading-tight font-black wrap-break-word sm:text-4xl">{entry.label}</h3>
        {card?.ipa && <p className="mt-1 text-sm text-muted-foreground">{card.ipa}</p>}
        <p className="mt-2 font-semibold">{entry.meaning}</p>
        <DictionaryButton term={entry.label} meaning={entry.meaning} context={card?.usage_context}
          domain={domain || entry.domains[0]} kind={entry.kind} />
      </div>
      <div className="p-4 text-sm sm:p-5">
        {state === 'loading' && <p role="status">Đang tải ví dụ…</p>}
        {state === 'error' && (
          <div>
            <p role="status">Chưa tải được chi tiết.</p>
            <Button size="sm" variant="outline" className={outlineButton + ' mt-3'} onClick={() => void query.refetch()}>Thử tải lại</Button>
          </div>
        )}
        {state === 'ready' && (
          <>
            {(card.usage_note_vi || card.common_mistake) && (
              <div className="mb-4 border-l-4 border-ring pl-3">
                <h4 className="font-bold">{card.usage_note_vi ? 'Cách dùng' : 'Điểm dễ nhầm'}</h4>
                <p className="mt-1 leading-relaxed">{card.usage_note_vi ?? card.common_mistake}</p>
              </div>
            )}
            <h4 className="font-bold">Ví dụ song ngữ</h4>
            {orderedExamples.length ? (
              <ul className="mt-3 space-y-2.5">
                {orderedExamples.map(example => (
                  <li key={example.id} className="rounded-sm border border-border bg-accent px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-muted-foreground">{topics[example.domain]?.label}</span>
                      <ListenButton compact text={example.en} />
                    </div>
                    <p lang="en" className="leading-relaxed font-semibold">{example.en}</p>
                    <p className="mt-0.5 leading-relaxed text-muted-foreground">{example.vi}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-muted-foreground">Mục này chưa có câu ví dụ.</p>}
          </>
        )}
      </div>
    </article>
  )
}

function FilterSelect({ control, name, label, options, onChange }) {
  return (
    <div className="text-xs font-bold">
      {label}
      <Controller control={control} name={name} render={({ field }) => (
        <Select className="mt-1" label={label} value={field.value} onBlur={field.onBlur} triggerRef={field.ref}
          onValueChange={value => { field.onChange(value); onChange() }} options={options} />
      )} />
    </div>
  )
}

export function CatalogSearch() {
  const index = useQuery(catalogIndex)
  const { register, reset, setValue, setFocus, control } = useForm({ defaultValues: emptyFilters })
  const { query, domain, kind, level } = useWatch({ control })
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState(null)
  const detail = useQuery(catalogDetail(selected))
  const resultHeading = useRef(null)
  const [debouncedQuery, setDebouncedQuery] = useState(query)
  const [waiting, setWaiting] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query)
      setWaiting(false)
    }, 400)
    return () => clearTimeout(timer)
  }, [query])
  const { matches: results, approximate } = useMemo(
    () => index.data ? searchCatalog(index.data.entries, { query: debouncedQuery, domain, kind, level }) : { matches: [], approximate: false },
    [index.data, debouncedQuery, domain, kind, level],
  )
  const pageCount = Math.ceil(results.length / pageSize)
  const start = Math.min(page, Math.max(0, pageCount - 1)) * pageSize
  const visible = results.slice(start, start + pageSize)
  const hasFilters = Boolean(query || domain || kind || level)
  const firstMatch = query === debouncedQuery ? results[0] : undefined
  const exact = firstMatch?.label.toLowerCase() === query.trim().toLowerCase() ? firstMatch : undefined

  function resetResults() {
    setPage(0)
    setSelected(null)
  }

  function clearQuery() {
    setValue('query', '')
    setWaiting(true)
    resetResults()
    setFocus('query')
  }

  function changePage(next) {
    setPage(next)
    setSelected(null)
    resultHeading.current.focus({ preventScroll: true })
    resultHeading.current.scrollIntoView({ block: 'start' })
  }

  function renderEntry(entry) {
    const expanded = selected?.id === entry.id
    return (
      <>
        <button type="button" aria-expanded={expanded}
          className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-sm border-2 border-border bg-card px-3 py-2.5 text-left hover:bg-accent focus-visible:outline-offset-[-4px] aria-expanded:bg-secondary aria-expanded:shadow-hard-sm sm:px-4"
          onClick={() => setSelected(expanded ? null : entry)}>
          <span className="min-w-0">
            <span className="flex flex-wrap items-baseline gap-x-2.5">
              <span lang="en" className="text-lg leading-tight font-black wrap-break-word">{entry.label}</span>
              <span className="text-xs font-semibold text-muted-foreground">{kinds[entry.kind]}</span>
            </span>
            <span className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{entry.meaning}</span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            {entry.level && <Badge variant="outline" className="rounded-sm border-border bg-card">{entry.level}</Badge>}
            <ChevronRight className={'size-4 ' + (expanded ? 'rotate-90 lg:rotate-0' : '')} aria-hidden="true" />
          </span>
        </button>
        {expanded && (
          <div className="mt-2 mb-3 lg:hidden">
            <CatalogDetail entry={selected} query={detail} domain={domain} />
          </div>
        )}
      </>
    )
  }

  return (
    <main className="mx-auto max-w-6xl px-4 pt-5 pb-14 sm:px-8 sm:pt-9">
      <section aria-labelledby="catalog-title" className="rounded-sm border-2 border-border bg-secondary px-4 py-6 shadow-hard sm:px-8 sm:py-8">
        <h1 id="catalog-title" className="text-4xl leading-tight font-black tracking-tight sm:text-6xl">Tra cứu tiếng Anh</h1>
        <p className="mt-2 max-w-prose text-sm leading-relaxed sm:text-base">Tìm từ hoặc cụm từ bằng tiếng Anh hay nghĩa tiếng Việt.</p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div role="search" aria-label="Tìm trong từ điển" className="field-frame flex min-h-14 min-w-0 max-w-3xl grow items-center">
            <label htmlFor="catalog-query" className="grid min-h-13 w-13 shrink-0 cursor-text place-items-center border-r-2 border-border bg-primary">
              <Search className="size-5" aria-hidden="true" />
              <span className="sr-only">Từ tiếng Anh hoặc nghĩa tiếng Việt</span>
            </label>
            <input id="catalog-query" type="search" {...register('query', { onChange: () => { setWaiting(true); resetResults() } })}
              placeholder="Ví dụ: available, đặt vé" autoComplete="off" spellCheck={false}
              className="min-w-0 flex-1 scroll-mt-4 px-3 py-3.5 text-base sm:px-4 [&::-webkit-search-cancel-button]:hidden" />
            {query && (
              <button type="button" aria-label="Xóa từ khóa" className="mr-2 grid size-9 shrink-0 cursor-pointer place-items-center rounded-sm hover:bg-accent" onClick={clearQuery}>
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <DictionaryButton standalone term={query} alternative={approximate ? firstMatch?.label : undefined}
            meaning={exact?.meaning} domain={exact && (domain || exact.domains[0])} kind={exact?.kind} />
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-end gap-x-4 gap-y-3 rounded-sm border-2 border-border bg-card p-3 sm:p-4">
        <div role="group" aria-label="Loại mục" className="flex flex-wrap gap-1 rounded-sm border border-border bg-muted p-1">
          {[['', 'Tất cả'], ...Object.entries(kinds)].map(([id, label]) => (
            <button key={id} type="button" aria-pressed={kind === id} onClick={() => { setValue('kind', id); resetResults() }}
              className="min-h-8 cursor-pointer rounded-sm border border-transparent px-2.5 text-sm font-bold hover:bg-accent aria-pressed:border-border aria-pressed:bg-primary">
              {label}
            </button>
          ))}
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:min-w-76">
          <FilterSelect control={control} name="domain" label="Chủ đề" onChange={resetResults}
            options={[{ value: '', label: 'Tất cả chủ đề' }, ...Object.entries(topics).map(([id, topic]) => ({ value: id, label: topic.label }))]} />
          <FilterSelect control={control} name="level" label="Cấp độ" onChange={resetResults}
            options={[{ value: '', label: 'Tất cả cấp độ' }, ...(index.data?.levels ?? []).map(item => ({ value: item, label: item }))]} />
        </div>
        {hasFilters && (
          <Button size="sm" variant="ghost" className="cursor-pointer rounded-sm font-bold underline underline-offset-4" onClick={() => { if (query) setWaiting(true); reset(emptyFilters); resetResults() }}>Xóa bộ lọc</Button>
        )}
      </div>

      <div className="mt-7 grid items-start gap-5 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:gap-6">
        <section aria-labelledby="catalog-results" aria-busy={waiting} className="min-w-0">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 ref={resultHeading} tabIndex={-1} id="catalog-results" className="scroll-mt-4 text-2xl font-black tracking-tight">Kết quả</h2>
            {index.data && !waiting && <p className="text-sm font-semibold tabular-nums text-muted-foreground" role="status">{number.format(results.length)} mục</p>}
          </div>
          {!index.data && (
            <div className="rounded-sm border-2 border-border bg-card p-5 text-sm">
              {index.isError ? (
                <>
                  <p role="status">Chưa tải được từ điển.</p>
                  <Button size="sm" variant="outline" className={outlineButton + ' mt-3'} onClick={() => void index.refetch()}>Thử tải lại</Button>
                </>
              ) : <p role="status">Đang tải từ điển…</p>}
            </div>
          )}
          {index.data && !waiting && !results.length && (
            <div className="rounded-sm border-2 border-border bg-card p-5">
              <p className="font-bold">Không tìm thấy mục phù hợp.</p>
              <p className="mt-1 text-sm text-muted-foreground">Thử từ khóa ngắn hơn hoặc đổi bộ lọc.</p>
            </div>
          )}
          {!waiting && approximate && <p role="status" className="mb-3 rounded-sm border border-border bg-primary px-3 py-2 text-sm font-semibold">Gợi ý từ gần giống với từ khóa bạn nhập.</p>}
          {waiting ? (
            <p role="status" className="rounded-sm border-2 border-border bg-card p-5 text-sm">Đang chờ nhập xong…</p>
          ) : (
            <ul className="space-y-2">
              {visible.map(entry => <li key={entry.id}>{renderEntry(entry)}</li>)}
            </ul>
          )}
          {!waiting && pageCount > 1 && (
            <nav aria-label="Trang kết quả" className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t-2 border-border pt-3">
              <span className="text-sm font-semibold tabular-nums">{number.format(start + 1)}–{number.format(start + visible.length)} / {number.format(results.length)}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className={outlineButton} disabled={page === 0} onClick={() => changePage(page - 1)}><ChevronLeft aria-hidden="true" /> Trước</Button>
                <Button size="sm" variant="outline" className={outlineButton} disabled={page >= pageCount - 1} onClick={() => changePage(page + 1)}>Sau <ChevronRight aria-hidden="true" /></Button>
              </div>
            </nav>
          )}
        </section>
        <aside aria-label="Khung xem chi tiết" className="sticky top-4 hidden min-w-0 pt-10 lg:block">
          {selected ? <CatalogDetail entry={selected} query={detail} domain={domain} /> : (
            <div className="flex items-center gap-4 rounded-sm border-2 border-border bg-primary p-4 shadow-hard-sm sm:p-5">
              <span className="grid size-12 shrink-0 place-items-center rounded-sm border-2 border-border bg-card shadow-hard-sm"><BookOpen className="size-6" aria-hidden="true" /></span>
              <p className="text-sm leading-relaxed font-bold">Chọn một kết quả để xem nghĩa và ví dụ song ngữ.</p>
            </div>
          )}
        </aside>
      </div>
    </main>
  )
}
