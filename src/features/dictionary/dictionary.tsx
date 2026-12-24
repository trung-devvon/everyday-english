import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BookOpenText, ExternalLink, Search, X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { Button } from '@/components/ui/button'
import { ListenButton } from '@/features/audio/speech'
import { catalogIndex } from '@/features/catalog/catalog-data'
import { CardEditor, type Sense } from '@/features/notebook/card-editor'
import { cleanLabel, collectionsFor, inferKind, type Kind } from '@/features/notebook/personal'
import { usePersonalCards } from '@/features/notebook/personal-store'
import { lookup, normalizeWord, suggest } from './lookup'

type Props = {
  term?: string
  meaning?: string
  context?: string
  domain?: string
  kind?: Kind
  sentence?: { en: string; vi: string }
  standalone?: boolean
  compact?: boolean
  alternative?: string
}
const action = 'cursor-pointer rounded-sm border-2 border-border font-bold shadow-hard-sm hover:bg-secondary disabled:pointer-events-auto disabled:cursor-not-allowed disabled:shadow-none'
const chip = 'min-h-9 max-w-full cursor-pointer rounded-sm border border-border bg-card px-2.5 text-sm font-semibold hover:bg-secondary aria-pressed:bg-primary'
const limit = 300

export function DictionaryButton(props: Props) {
  const label = props.standalone ? 'Từ điển Anh – Việt' : props.sentence ? 'Tra từ trong câu' : 'Tra thêm nghĩa'
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button type="button" variant={props.standalone ? 'default' : 'ghost'}
          aria-label={props.standalone ? label : props.sentence ? label + ' “' + props.sentence.en + '”' : label + ' của ' + props.term}
          title={props.compact ? label : undefined}
          className={props.compact ? 'size-9 cursor-pointer rounded-sm p-0 hover:bg-accent' : props.standalone ? action + ' h-11 hover:bg-card sm:h-14' :
            'h-9 cursor-pointer rounded-sm px-1 text-sm font-bold text-ring hover:bg-accent has-[>svg]:px-1'}>
          <BookOpenText aria-hidden="true" />{!props.compact && label}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/40" />
        <Dictionary {...props} />
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Dictionary({ term = '', meaning, context, sentence, alternative, domain, kind }: Props) {
  const initial = normalizeWord(term)
  const [label, setLabel] = useState(term.length <= limit ? cleanLabel(term) : '')
  const word = normalizeWord(label)
  const [input, setInput] = useState(label)
  const [prefix, setPrefix] = useState('')
  const search = useRef<HTMLInputElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const draft = normalizeWord(input)
  const parts = Array.from(new Set(normalizeWord(sentence?.en ?? word).match(/[a-z]+(?:['’][a-z]+)*/g)))
  const result = useQuery({
    queryKey: ['dictionary', word], enabled: Boolean(word),
    queryFn: ({ signal }) => lookup(word, signal),
    retry: false, staleTime: 30 * 60_000,
  })

  useEffect(() => {
    if (draft === word || draft.length < 2 || draft.length > 60 || inferKind(draft) === 'sentence') return
    const timer = setTimeout(() => setPrefix(draft), 350)
    return () => clearTimeout(timer)
  }, [draft, word])
  const suggestions = useQuery({
    queryKey: ['dictionary-suggest', prefix], enabled: !!prefix && draft === prefix && draft !== word,
    queryFn: ({ signal }) => suggest(prefix, signal),
    retry: false, staleTime: 5 * 60_000,
  })

  function open(next: string) {
    const value = normalizeWord(next)
    setLabel(cleanLabel(next))
    setInput(cleanLabel(next))
    setPrefix('')
    if (word === value && result.isError) void result.refetch()
    body.current?.scrollTo(0, 0)
    body.current?.focus({ preventScroll: true })
  }

  return (
    <Dialog.Content className="fixed top-1/2 left-1/2 z-[61] flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-xl -translate-1/2 flex-col overflow-hidden rounded-sm border-2 border-border bg-card text-sm wrap-anywhere shadow-hard"
      onOpenAutoFocus={event => {
        event.preventDefault()
        if (word || sentence) body.current?.focus()
        else search.current?.focus()
      }}>
      <div className="flex items-center gap-2 border-b-2 border-border bg-secondary px-4 py-2.5">
        <BookOpenText className="size-5" aria-hidden="true" />
        <Dialog.Title className="grow text-lg font-black">Từ điển Anh – Việt</Dialog.Title>
        <Dialog.Close aria-label="Đóng từ điển" className={action + ' grid size-9 place-items-center bg-card hover:bg-primary'}>
          <X className="size-5" />
        </Dialog.Close>
      </div>
      <Dialog.Description className="px-4 pt-3 text-muted-foreground">Tra nghĩa, nghe phát âm và lưu từ, cụm từ hoặc câu để ôn riêng.</Dialog.Description>
      <form className="flex gap-2 px-4 py-3" onSubmit={event => { event.preventDefault(); if (draft) open(input) }}>
        <input ref={search} type="search" aria-label="Từ tiếng Anh cần tra" placeholder="Nhập từ, cụm từ hoặc câu" autoComplete="off"
          maxLength={limit} value={input} onChange={event => setInput(event.target.value)}
          className="h-10 min-w-0 grow px-3 text-base" />
        <Button type="submit" disabled={!draft} className={action + ' h-10'}><Search aria-hidden="true" />Tra</Button>
      </form>
      {prefix === draft && draft !== word && suggestions.data?.length ? (
        <div aria-label="Gợi ý từ" role="group" className="flex max-h-24 flex-wrap gap-2 overflow-auto px-4 pb-3">
          {suggestions.data.map(item => <button type="button" key={item} className={chip} onClick={() => open(item)}>{item}</button>)}
        </div>
      ) : null}
      <div ref={body} tabIndex={-1} className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-4 outline-none focus-visible:outline-none">
        {initial && word !== initial && initial.length <= limit && (
          <button type="button" onClick={() => open(term)} className="mb-2 cursor-pointer font-semibold text-ring underline">Quay lại “{term}”</button>
        )}
        {sentence && <div className="mb-3 border-l-4 border-border bg-primary px-3 py-2">
          <p className="text-xs font-semibold">{context}</p>
          <p lang="en" className="mt-1 font-bold">{sentence.en}</p>
          <p>{sentence.vi}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <CardEditor title="Lưu cả câu" seed={{ label: sentence.en, kind: 'sentence', meaning: sentence.vi, note: context ?? '', collections: collectionsFor(domain) }} />
            <ListenButton compact text={sentence.en} />
          </div>
        </div>}
        {sentence && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            Chọn từ cần tra
            {parts.map(part => <button key={part} className={chip} aria-pressed={word === part} onClick={() => open(part)}>{part}</button>)}
          </div>
        )}
        {!word && !sentence && <p className="text-muted-foreground">Thử tra “book” để xem cách dùng như danh từ và động từ.</p>}
        {word && (
          <div key={label}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 lang="en" className={'min-w-0 font-black tracking-tight ' + (label.length > 32 ? 'text-xl' : 'text-3xl')}>{label}</h2>
              <ListenButton compact text={label} />
              <SaveTerm label={label} data={result.data} meaning={word === initial ? meaning : undefined}
                domain={word === initial || sentence ? domain : undefined} kind={word === initial ? kind : undefined} />
            </div>
            {result.data?.pronunciations.length ? <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
              {result.data?.pronunciations.map(({ ipa, region }, i) =>
                <span key={i}><strong>{region === 'Received-Pronunciation' ? 'Anh' : region === 'General-American' ? 'Mỹ' : region}</strong> {ipa}</span>)}
            </div> : null}
            {!sentence && parts.length > 1 && <details className="mt-2" open={parts.length <= 6}>
              <summary className="cursor-pointer py-1.5 font-bold">Tra từng từ</summary>
              <div className="flex flex-wrap gap-2">
                {parts.map(part => <button key={part} className={chip} onClick={() => open(part)}>{part}</button>)}
              </div>
            </details>}
            {word === initial && meaning && (
              <div className="mt-3 border-l-4 border-border bg-primary px-3 py-2">
                <p className="text-xs font-semibold">Trong bài học{context && ' · ' + context}</p>
                <p className="mt-0.5 font-bold">{meaning}</p>
              </div>
            )}
            {result.isPending && <p className="mt-4" role="status">Đang tra từ…</p>}
            {result.isError && <div className="mt-4 flex flex-wrap items-center gap-3">
              <p role="alert">Chưa tải được nghĩa của “{word}”.</p>
              <Button className={action} onClick={() => void result.refetch()}>Thử lại</Button>
            </div>}
            {result.data === null && <p className="mt-4" role="status">Chưa có nghĩa cho “{label}”. Bạn vẫn có thể lưu và tự thêm nghĩa tiếng Việt.</p>}
            {result.data === null && word === initial && alternative && (
              <p className="mt-2">Có phải bạn muốn tra <button className={chip} onClick={() => open(alternative)}>{alternative}</button>?</p>
            )}
            {result.data && <>
              <p role="status" className="sr-only">Đã tra được “{word}”. Có {result.data.groups.size} nhóm nghĩa.</p>
              <Meanings data={result.data} open={open} />
            </>}
            {word.length >= 2 && inferKind(label) !== 'sentence' && <CoursePhrases word={word} />}
            <div className="mt-4 border-t border-border pt-3">
              <p className="font-bold">Tra cứu đầy đủ hơn</p>
              <div className="flex flex-wrap gap-x-4">
                {inferKind(label) !== 'sentence' && <a className="inline-flex min-h-10 cursor-pointer items-center gap-1 font-semibold text-ring underline" target="_blank" rel="noreferrer"
                  href={'https://dictionary.cambridge.org/dictionary/english-vietnamese/' + encodeURIComponent(word.replaceAll(' ', '-'))}>Cambridge <ExternalLink className="size-3.5" /></a>}
                <a className="inline-flex min-h-10 cursor-pointer items-center gap-1 font-semibold text-ring underline" target="_blank" rel="noreferrer"
                  href={'https://translate.google.com/?' + new URLSearchParams({ sl: 'en', tl: 'vi', text: label, op: 'translate' })}>Google Dịch <ExternalLink className="size-3.5" /></a>
              </div>
            </div>
          </div>
        )}
      </div>
      <p className="border-t border-border bg-muted px-4 py-2 text-xs leading-relaxed">
        Nghĩa và ví dụ từ <a href="https://dict.minhqnd.com/" target="_blank" rel="noreferrer" className="cursor-pointer font-bold underline">@minhqnd</a>
        {' · '}<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="cursor-pointer underline">CC BY-SA 4.0</a>
        {' · '}Đã nhóm theo từ loại. Một số ví dụ do AI tạo.
      </p>
    </Dialog.Content>
  )
}

type Result = NonNullable<Awaited<ReturnType<typeof lookup>>>

function CoursePhrases({ word }: { word: string }) {
  const [requested, setRequested] = useState(false)
  // The search page already has this index. Elsewhere, only fetch it on demand.
  const index = useQuery({ ...catalogIndex, enabled: requested })
  if (!index.data) {
    if (requested && index.isPending) return <p role="status" className="mt-3">Đang tìm cụm từ trong bài học…</p>
    return <button type="button" className="mt-3 min-h-10 cursor-pointer font-bold text-ring underline"
      onClick={() => requested ? void index.refetch() : setRequested(true)}>
      {requested ? 'Thử tải lại cụm từ trong bài học' : 'Tìm cụm từ trong bài học'}
    </button>
  }
  const matches = index.data.entries.filter(entry => entry.kind === 'phrase' &&
    entry.labelSearch !== word && (' ' + entry.labelSearch + ' ').includes(' ' + word + ' ')).slice(0, 3)
  if (!matches.length) return requested ? <p className="mt-3" role="status">Chưa có cụm từ khác trong bài học.</p> : null
  return <section className="mt-3 border-t border-border pt-3">
    <h3 className="font-black">Cụm từ trong bài học</h3>
    {matches.map(entry => <div key={entry.id} className="mt-2 flex items-center rounded-sm bg-accent p-2">
      <div className="min-w-0 grow">
        <p lang="en" className="font-semibold">{entry.label}</p>
        <p className="text-muted-foreground">{entry.meaning}</p>
      </div>
      <ListenButton compact text={entry.label} />
      <CardEditor compact title="Lưu cụm từ" seed={{ label: entry.label, meaning: entry.meaning, kind: 'phrase', source: 'Bài học',
        collections: collectionsFor(entry.domains[0]) }} />
    </div>)}
  </section>
}

function SaveTerm({ label, data, meaning, domain, kind }: { label: string; data?: Result | null; meaning?: string; domain?: string; kind?: Kind }) {
  const saved = usePersonalCards(label).data?.[0]
  const senses: Sense[] = []
  if (meaning) senses.push({ meaning, pos: '', example: '', source: 'Bài học' })
  data?.groups.forEach((items, pos) => {
    for (const item of items) {
      if (item.definition_lang === 'vi') senses.push({
        meaning: item.definition, pos, example: item.example ?? '', source: item.source ?? '@minhqnd',
      })
    }
  })
  return <div className="ml-auto">
    <CardEditor seed={{ label, ...senses[0], ipa: data?.pronunciations[0]?.ipa ?? '', kind: kind ?? inferKind(label), collections: collectionsFor(domain) }}
      senses={senses} saved={Boolean(saved)} />
  </div>
}

function Meanings({ data, open }: { data: Result; open: (word: string) => void }) {
  const [filter, setFilter] = useState('')
  return (
    <>
      {data.groups.size > 1 && <div role="group" aria-label="Lọc từ loại" className="mt-4 flex flex-wrap gap-2">
        {['', ...data.groups.keys()].map(pos => (
          <button key={pos} type="button" className={chip} aria-pressed={filter === pos} onClick={() => setFilter(pos)}>{pos || 'Tất cả'}</button>
        ))}
      </div>}
      {Array.from(data.groups, ([pos, items]) => (!filter || pos === filter) && (
        <section key={pos} className="mt-4">
          <h3 className="border-b-2 border-border pb-1.5 text-base font-black">{pos} <span className="text-sm font-normal">({items.length})</span></h3>
          <ol className="list-decimal divide-y divide-border/20 pl-5 marker:font-bold">
            {items.map((item, i) => (
              <li key={i} className="py-2.5 pl-1 leading-relaxed">
                {item.sub_pos && <p className="text-xs text-muted-foreground">{item.sub_pos}</p>}
                <p lang={item.definition_lang} className="font-semibold">{item.definition}</p>
                {item.source && <p className="text-xs text-muted-foreground">{item.source}</p>}
                {item.example && <div className="mt-1 flex items-center gap-1 rounded-sm bg-accent pl-3">
                  <span lang="en" className="min-w-0 grow">{item.example}</span><ListenButton compact text={item.example} />
                  <CardEditor compact title="Lưu ví dụ" seed={{ label: item.example, source: item.source ?? '@minhqnd' }} />
                </div>}
              </li>
            ))}
          </ol>
        </section>
      ))}
      {data.relations.length > 0 && <details className="mt-3 border-t border-border pt-2">
        <summary className="cursor-pointer py-2 font-bold">Từ và cụm từ liên quan ({data.relations.length})</summary>
        <ul className="space-y-2">{data.relations.map(({ related_word, relation_type }, i) =>
          <li key={i} className="flex flex-wrap items-center gap-2">
            <button className={chip} onClick={() => open(related_word)}>{related_word}</button>{relation_type}
          </li>)}</ul>
      </details>}
    </>
  )
}
