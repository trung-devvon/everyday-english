import { useMemo, useRef, useState } from 'react'
import { BookMarked, ListChecks, Search, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ListenButton } from '@/features/audio/speech'
import { normalizeSearch } from '@/features/catalog/search-index'
import { DictionaryButton } from '@/features/dictionary/dictionary'
import { CardEditor } from './card-editor'
import { collectionLabels, collections, countCollections, inCollection, kindIds, kinds, studyFilter,
  type Collection, type CollectionFilter, type Kind, type PersonalCard } from './personal'
import { CollectionFilterBar, CollectionPicker, KindBadge } from './collections'
import { addToCollections, removeCard } from './personal-store'
import { PersonalStudy } from './personal-study'

const size = 10
const control = 'min-h-9 cursor-pointer rounded-sm border border-border bg-card px-2 text-sm font-bold hover:bg-accent aria-pressed:bg-primary disabled:cursor-not-allowed disabled:opacity-50'
const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' })

function Item({ card }: { card: PersonalCard }) {
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState(false)
  return <li className="space-y-1 py-3 text-sm wrap-anywhere">
    <div className="flex items-center gap-0.5">
      <CardLabel card={card} />
      <ListenButton compact text={card.label} />
      <CardEditor compact original={card} seed={card} />
      <button type="button" className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-sm hover:bg-red-100"
        aria-label={'Xóa ' + card.label} aria-expanded={confirm} onClick={() => setConfirm(!confirm)}><Trash2 className="size-4" /></button>
    </div>
    {card.ipa && <p className="text-muted-foreground">{card.ipa}</p>}
    <p className="font-semibold">{card.meaning || 'Chưa thêm nghĩa'}</p>
    {card.example && <div className="flex items-center justify-between gap-2 rounded-sm bg-accent pl-2">
      <span lang="en">{card.example}</span><ListenButton compact text={card.example} />
    </div>}
    {card.note && <p className="whitespace-pre-wrap border-l-4 border-secondary pl-2">{card.note}</p>}
    <div className="flex flex-wrap items-center justify-between gap-x-2">
      <DictionaryButton term={card.label} />
      <span className="text-xs font-semibold text-muted-foreground">{!card.review ? 'Thẻ mới' :
        card.review.dueAt <= Date.now() ? 'Đến hạn ôn' : 'Ôn lại ' + date.format(card.review.dueAt)}</span>
    </div>
    {confirm && <div className="space-y-2 rounded-sm border-2 border-border bg-primary p-3">
      <p className="font-bold">Xóa thẻ này và lịch ôn của thẻ?</p>
      <div className="flex gap-2">
        <button className={control} onClick={() => setConfirm(false)}>Giữ lại</button>
        <button className={control + ' text-red-800'} onClick={() => void removeCard(card).catch(() => setError(true))}>Xóa thẻ</button>
      </div>
      {error && <p role="alert">Không xóa được thẻ. Hãy mở lại sổ tay.</p>}
    </div>}
  </li>
}

function CardLabel({ card }: { card: PersonalCard }) {
  return <span className="block min-w-0 grow">
    <span className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted-foreground">
      <KindBadge kind={card.kind} />
      {card.pos && <span>{card.pos}</span>}
      <span>{card.collections.map(id => collections[id]).join(' · ') || 'Chưa xếp bộ'}</span>
    </span>
    <strong lang="en" className="text-lg leading-snug">{card.label}</strong>
  </span>
}

function Organize({ cards, visible, finish }: { cards: PersonalCard[]; visible: PersonalCard[]; finish: (text: string) => void }) {
  const [selected, setSelected] = useState(new Set<number>())
  const [targets, setTargets] = useState<Collection[]>([])
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const chosen = cards.filter(card => selected.has(card.id))
  const all = chosen.length === cards.length

  async function assign() {
    setBusy(true)
    try {
      await addToCollections(chosen.map(card => card.id), targets)
      finish('Đã xếp ' + chosen.length + ' thẻ vào ' + targets.map(id => collections[id]).join(', ') + '.')
    } catch {
      setBusy(false)
      setFailed(true)
    }
  }

  return <>
    <div className="space-y-3 rounded-sm border-2 border-border bg-muted p-3 text-sm">
      <CollectionPicker value={targets} onChange={setTargets} />
      <p>Chọn thẻ bên dưới để thêm vào bộ. Các bộ đã lưu vẫn được giữ nguyên.</p>
      <div className="flex flex-wrap items-center gap-2">
        <button className={control} onClick={() => setSelected(all ? new Set() : new Set(cards.map(card => card.id)))}>
          {all ? 'Bỏ chọn' : 'Chọn cả ' + cards.length + ' thẻ'}
        </button>
        <button className={control} disabled={busy} onClick={() => finish('')}>Hủy</button>
        <button className={control + ' ml-auto border-2 bg-primary shadow-hard-sm disabled:shadow-none'}
          disabled={busy || !targets.length || !chosen.length} onClick={assign}>{busy ? 'Đang lưu…' : 'Xếp bộ (' + chosen.length + ')'}</button>
      </div>
      {failed && <p role="alert">Chưa xếp được thẻ. Hãy thử lại.</p>}
    </div>
    <ul className="divide-y divide-border/25">{visible.map(card =>
      <li key={card.id}>
        <label className="flex cursor-pointer items-center gap-3 p-2 text-sm wrap-anywhere hover:bg-accent has-checked:bg-accent">
          <input type="checkbox" className="size-5 cursor-pointer" aria-label={'Chọn ' + card.label} checked={selected.has(card.id)}
            onChange={e => {
              const next = new Set(selected)
              if (e.target.checked) next.add(card.id)
              else next.delete(card.id)
              setSelected(next)
            }} />
          <CardLabel card={card} />
        </label>
      </li>)}</ul>
  </>
}

export function PersonalList({ cards }: { cards: PersonalCard[] }) {
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<Kind | ''>('')
  const [collection, setCollection] = useState<CollectionFilter>('all')
  const [organizing, setOrganizing] = useState(false)
  const [message, setMessage] = useState('')
  const [page, setPage] = useState(0)
  const panel = useRef<HTMLDivElement>(null)
  const term = normalizeSearch(query)
  const counts = useMemo(() => countCollections(cards), [cards])
  const grouped = useMemo(() => {
    const all: PersonalCard[] = []
    const byKind: Record<Kind, PersonalCard[]> = { word: [], phrase: [], sentence: [] }
    for (const card of cards) {
      if (!inCollection(card, collection)) continue
      if (term && !normalizeSearch([card.label, card.meaning, card.note, card.example].join(' ')).includes(term)) continue
      all.push(card)
      byKind[card.kind].push(card)
    }
    return { '': all, ...byKind }
  }, [cards, collection, term])
  const matches = grouped[kind]
  const current = Math.min(page, Math.max(0, Math.ceil(matches.length / size) - 1))
  const start = current * size
  const visible = matches.slice(start, start + size)
  const title = [collectionLabels[collection], kind && kinds[kind]].filter(Boolean).join(' · ')

  function toggleOrganizing(active: boolean, text = '') {
    setMessage(text)
    setOrganizing(active)
    requestAnimationFrame(() => {
      const target = panel.current?.querySelector<HTMLElement>(active ? 'h3' : '[data-organize]')
        ?? panel.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
      target?.focus()
    })
  }

  function reset() {
    setPage(0)
    setMessage('')
    setOrganizing(false)
  }

  return <div className="space-y-2.5 sm:space-y-3" ref={panel}>
    {organizing && cards.length ? <h3 tabIndex={-1} className="font-black wrap-anywhere">Xếp bộ · {title}{query && ' · “' + query + '”'}</h3> : <>
      <CollectionFilterBar value={collection} counts={counts} onChange={id => { reset(); setCollection(id) }} />
      <div className="grid grid-cols-4 gap-1" role="group" aria-label="Lọc theo loại thẻ">
        {(['', ...kindIds] as const).map(id =>
          <button key={id} aria-pressed={kind === id} onClick={() => { reset(); setKind(id) }}
            className="min-h-11 cursor-pointer rounded-sm border border-border px-0.5 text-xs font-bold hover:bg-accent aria-pressed:bg-primary">
            {id ? kinds[id] : 'Tất cả'} <span className="block font-normal tabular-nums min-[440px]:inline">{grouped[id].length}</span>
          </button>)}
      </div>
      {!!cards.length && <label className="field-frame flex h-10 cursor-text items-center gap-2 px-3">
        <Search className="size-4 shrink-0" />
        <input type="search" aria-label="Tìm trong sổ tay cá nhân" placeholder="Tìm từ, nghĩa hoặc ghi chú"
          className="h-full min-w-0 grow text-base sm:text-sm" value={query} onChange={e => { reset(); setQuery(e.target.value) }} />
      </label>}
      <div className="flex flex-wrap items-center gap-2.5 max-[410px]:gap-1 max-[410px]:[&_svg]:hidden max-[410px]:[&_button]:px-2 max-[410px]:[&_button]:text-xs">
        <CardEditor title="Thêm thẻ" seed={{ label: '', ...(kind && { kind }),
          collections: collection === 'all' || collection === 'unfiled' ? [] : [collection] }}
          onSaved={card => {
            reset()
            setQuery('')
            if (kind && card.kind !== kind) setKind(card.kind)
            if (!inCollection(card, collection)) setCollection(card.collections[0] ?? 'unfiled')
          }} />
        {!!matches.length && <>
          <button type="button" data-organize onClick={() => toggleOrganizing(true)}
            className="flex min-h-10 cursor-pointer items-center gap-1 rounded-sm px-1 text-sm font-bold hover:bg-accent">
            <ListChecks className="size-4" aria-hidden="true" />Xếp bộ
          </button>
          <div className="ml-auto"><PersonalStudy cards={matches} filter={studyFilter(collection, kind)} title={title} /></div>
        </>}
      </div>
    </>}
    {message && <p role="status" className="rounded-sm bg-accent p-2 text-sm font-semibold">{message}</p>}
    {!cards.length ? <div className="rounded-sm border-2 border-dashed border-border/50 p-5 text-center text-sm">
      <BookMarked className="mx-auto mb-3 size-8" aria-hidden="true" />
      <p className="font-bold">Tạo bộ thẻ của bạn</p>
      <p className="mt-2">Chọn “Lưu vào sổ tay” khi tra từ điển hoặc thêm thẻ tại đây. Bạn có thể lật thẻ, luyện viết và nghe chép lại.</p>
    </div> : <>
      {!matches.length && <p role="status" className="py-4 text-sm">{term ? 'Không tìm thấy thẻ. Hãy thử từ khóa khác.' :
        collection === 'unfiled' && !counts.unfiled ? 'Tất cả thẻ đã được xếp bộ.' : 'Chưa có thẻ phù hợp. Bạn có thể thêm thẻ hoặc đổi bộ lọc.'}</p>}
      {organizing ? <Organize cards={matches} visible={visible} finish={text => toggleOrganizing(false, text)} /> :
        <ul className="divide-y divide-border/25">{visible.map(card => <Item key={card.id} card={card} />)}</ul>}
      {matches.length > size && <div className="flex items-center justify-between text-sm">
        <Button variant="outline" className={control} disabled={!current} onClick={() => setPage(current - 1)}>Trước</Button>
        {current + 1} / {Math.ceil(matches.length / size)}
        <Button variant="outline" className={control} disabled={start + size >= matches.length} onClick={() => setPage(current + 1)}>Sau</Button>
      </div>}
    </>}
    <p className="border-t border-border/20 pt-3 text-xs leading-relaxed text-muted-foreground">
      Thẻ và lịch ôn chỉ lưu trong trình duyệt này. Xóa dữ liệu trang sẽ xóa sổ tay cá nhân.
      {' '}Nội dung từ <a href="https://dict.minhqnd.com/" target="_blank" rel="noreferrer" className="cursor-pointer underline">@minhqnd</a> có thể đã được chỉnh sửa
      {' '}(<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="cursor-pointer underline">CC BY-SA 4.0</a>).
    </p>
  </div>
}
