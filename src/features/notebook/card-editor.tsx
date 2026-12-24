import { useState } from 'react'
import { Bookmark, BookmarkCheck, Check, Pencil, Plus, X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { cardDefaults, cardSchema, cleanLabel, identity, inferKind, kindIds, kinds, type CardInput, type PersonalCard, type Seed } from './personal'
import { CollectionPicker } from './collections'
import { saveCard, usePersonalCards } from './personal-store'

export type Sense = { meaning: string; pos: string; example: string; source: string }
type Props = { seed: Seed; senses?: Sense[]; original?: PersonalCard; compact?: boolean; title?: string; saved?: boolean; onSaved?: (card: CardInput) => void }
const action = 'h-10 cursor-pointer rounded-sm border-2 border-border font-bold shadow-hard-sm hover:bg-secondary disabled:pointer-events-auto disabled:cursor-not-allowed'
const field = 'mt-1.5 w-full px-3 py-2 text-base font-normal'
const samples = { word: 'book', phrase: 'book a flight', sentence: 'I booked it.' }

export function CardEditor(props: Props) {
  const { original, compact, seed, title } = props
  const [open, setOpen] = useState(false)
  const [justSaved, setSaved] = useState(false)
  const saved = props.saved ?? (justSaved && Boolean(seed.label))
  const Icon = original ? Pencil : saved ? BookmarkCheck : seed.label ? Bookmark : Plus
  const label = original ? 'Chỉnh sửa' : saved ? 'Đã lưu · Sửa' : title ?? 'Lưu vào sổ tay'
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button type="button" variant={compact ? 'ghost' : 'default'} title={label}
          aria-label={compact ? label + ' “' + seed.label + '”' : label}
          className={compact ? 'size-9 cursor-pointer rounded-sm p-0 hover:bg-secondary' : action}>
          <Icon aria-hidden="true" />{!compact && label}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/45" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-[71] flex max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-lg -translate-1/2 flex-col overflow-hidden rounded-sm border-2 border-border bg-card text-sm shadow-hard">
          <div className="flex items-center gap-2 border-b-2 border-border bg-primary px-4 py-3">
            <Bookmark className="size-5" />
            <Dialog.Title className="grow text-lg font-black">{original ? 'Chỉnh sửa thẻ' : 'Lưu vào sổ tay'}</Dialog.Title>
            <Dialog.Close aria-label="Đóng trình sửa thẻ" className={action + ' grid size-9 place-items-center bg-card'}><X className="size-5" /></Dialog.Close>
          </div>
          <Dialog.Description className="px-4 pt-3 text-sm text-muted-foreground">Lưu trong Sổ tay → Cá nhân trên trình duyệt này.</Dialog.Description>
          <LoadEditor {...props} close={label => { setSaved(identity(label) === identity(seed.label)); setOpen(false) }} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

type FormProps = Props & { close: (label: string) => void }

function LoadEditor(props: FormProps) {
  const { data, error } = usePersonalCards(props.seed.label)
  if (error) return <p role="alert" className="p-4">Không mở được sổ tay. Hãy kiểm tra quyền lưu dữ liệu của trình duyệt.</p>
  if (!data) return <p role="status" className="p-4">Đang mở sổ tay…</p>
  return <EditorForm {...props} original={props.original ?? data[0]} />
}

function EditorForm({ seed, original: initial, senses = [], close, onSaved }: FormProps) {
  // Keep the edit revision fixed. Late lookup results may populate untouched fields only.
  const [original] = useState(initial)
  const [edits, setEdits] = useState<Partial<CardInput>>({})
  const card = { ...cardDefaults(original ?? seed), ...edits }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [manualKind, setManualKind] = useState(!seed.label && seed.kind === 'sentence')
  const [choice, setChoice] = useState('')
  const change = (patch: Partial<CardInput>) => { setError(''); setEdits(current => ({ ...current, ...patch })) }

  async function save() {
    if (busy) return
    const changedTerm = identity(card.label) !== identity(seed.label)
    const parsed = cardSchema.safeParse({
      ...card, label: cleanLabel(card.label),
      ...(changedTerm && { ipa: '', pos: '' }),
      ...(card.kind === 'sentence' && { example: '' }),
    })
    if (!parsed.success) return setError('Nhập nội dung tiếng Anh có chữ hoặc số, tối đa 300 ký tự.')
    setBusy(true)
    try {
      const status = await saveCard(parsed.data, original)
      if (status === 'saved') {
        close(parsed.data.label)
        onSaved?.(parsed.data)
        return
      }
      setError(status === 'duplicate' ? 'Mục này đã có trong sổ tay. Mở mục đã lưu để chỉnh sửa.' : 'Thẻ đã thay đổi ở nơi khác. Hãy mở lại thẻ.')
    } catch {
      setError('Chưa lưu được. Kiểm tra dung lượng và quyền lưu dữ liệu của trình duyệt.')
    }
    setBusy(false)
  }

  return (
    <form className="flex min-h-0 flex-col" onSubmit={event => { event.preventDefault(); void save() }}>
      <div className="space-y-3 overflow-y-auto overscroll-contain p-4">
        {original && <p className="rounded-sm bg-accent p-2">Thẻ đã có trong sổ tay. Bạn có thể cập nhật nội dung tại đây.</p>}
        <label className="block font-bold">Tiếng Anh
          <textarea rows={card.label.length > 55 ? 3 : card.label.length > 24 ? 2 : 1} className={field + ' resize-y'} value={card.label} maxLength={300} required
            lang="en" placeholder="Từ, cụm từ hoặc cả câu" onChange={e => {
              const label = e.target.value
              change({ label, ...(!manualKind && { kind: inferKind(label) }) })
            }} />
        </label>
        <fieldset>
          <legend className="mb-2 font-bold">Loại thẻ</legend>
          <div className="grid grid-cols-3 gap-1.5">
            {kindIds.map(kind =>
              <button key={kind} type="button" aria-label={kinds[kind]} aria-pressed={card.kind === kind} onClick={() => {
                setManualKind(true)
                change({ kind })
              }} className="flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-sm border-2 border-border px-0.5 text-xs font-bold hover:bg-accent aria-pressed:bg-primary aria-pressed:shadow-hard-sm sm:text-sm">
                {kinds[kind]}
                <span lang="en" className="text-[11px] font-normal sm:text-xs">{samples[kind]}</span>
              </button>)}
          </div>
        </fieldset>
        <CollectionPicker value={card.collections} onChange={collections => change({ collections })} />
        {(senses.length > 1 || (original && senses.length > 0)) && <Select label="Chọn nghĩa từ từ điển" value={choice} onValueChange={(value: string) => {
          setChoice(value)
          if (value) change(senses[Number(value)])
        }} options={[{ value: '', label: 'Chọn nghĩa từ từ điển' }, ...senses.map((s, i) => ({ value: String(i), label: (s.pos || 'Bài học') + ' · ' + s.meaning }))]} />}
        <label className="block font-bold">Nghĩa tiếng Việt
          <textarea className={field + ' resize-y'} rows={card.meaning.length > 40 ? 3 : 1} maxLength={1500} value={card.meaning}
            placeholder="Thêm nghĩa để luyện viết từ tiếng Việt" onChange={e => change({ meaning: e.target.value })} />
        </label>
        {card.kind !== 'sentence' && <label className="block font-bold">Ví dụ tiếng Anh
          <input type="text" className={field} lang="en" maxLength={300} value={card.example}
            placeholder="Không bắt buộc" onChange={e => change({ example: e.target.value })} />
        </label>}
        <label className="block font-bold">Ghi chú
          <textarea className={field + ' resize-y'} rows={card.note.length > 40 ? 3 : 1} maxLength={600} value={card.note}
            placeholder="Tình huống hoặc cách dùng cần nhớ" onChange={e => change({ note: e.target.value })} />
        </label>
      </div>
      <div className="border-t-2 border-border bg-muted p-4">
        {error && <p role="alert" className="mb-2 font-semibold text-red-800">{error}</p>}
        <div className="flex justify-end gap-3">
          <Dialog.Close asChild><Button type="button" variant="outline" className={action}>Hủy</Button></Dialog.Close>
          <Button type="submit" className={action} disabled={busy || !card.label.trim()}><Check />{busy ? 'Đang lưu…' : original ? 'Cập nhật' : 'Lưu thẻ'}</Button>
        </div>
      </div>
    </form>
  )
}
