import { BriefcaseBusiness, Check, Laptop, MessagesSquare, Plane, Sun, UserRoundSearch } from 'lucide-react'
import { collectionIds, collectionLabels, kinds, type Collection, type CollectionFilter, type Kind } from './personal'

const icons = {
  daily: Sun, office: BriefcaseBusiness, technology: Laptop,
  travel: Plane, interview: UserRoundSearch, communication: MessagesSquare,
}

const tile = 'flex min-h-10 min-w-0 cursor-pointer items-center gap-1.5 rounded-sm border-2 border-border bg-card px-2 text-left text-xs font-bold hover:bg-accent aria-pressed:bg-secondary aria-pressed:shadow-hard-sm min-[500px]:text-sm'
const grid = 'grid grid-cols-2 gap-2 min-[490px]:grid-cols-3'

export function CollectionPicker({ value, onChange }: {
  value: Collection[]
  onChange: (selected: Collection[]) => void
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-bold">Bộ từ <span className="font-normal text-muted-foreground">· Có thể chọn nhiều bộ</span></legend>
      <div className={grid}>
        {collectionIds.map(id => {
          const selected = value.includes(id)
          const Icon = icons[id]
          return (
            <button key={id} type="button" aria-pressed={selected} className={tile}
              onClick={() => onChange(selected ? value.filter(item => item !== id) : [...value, id])}>
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              <span className="grow">{collectionLabels[id]}</span>
              {selected && <Check aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={3} />}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export function CollectionFilterBar({ value, counts, onChange }: {
  value: CollectionFilter
  counts: Record<CollectionFilter, number>
  onChange: (id: CollectionFilter) => void
}) {
  function option(id: CollectionFilter) {
    const Icon = id === 'all' || id === 'unfiled' ? null : icons[id]
    return <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
      className={Icon ? tile + ' max-[490px]:grid max-[490px]:grid-cols-2 max-[490px]:gap-y-0 max-[490px]:px-1.5 max-[490px]:py-1' :
        'flex min-h-8 cursor-pointer items-center gap-1 rounded-sm border border-transparent px-1.5 text-xs font-bold hover:bg-accent aria-pressed:border-border aria-pressed:bg-primary'}>
      {Icon && <Icon className="size-4 shrink-0" aria-hidden="true" />}
      <span className={Icon ? 'grow max-[490px]:order-last max-[490px]:col-span-2' : ''}>{id === 'all' ? 'Tất cả' : collectionLabels[id]}</span>
      <span className="text-right text-xs font-semibold tabular-nums text-muted-foreground">{counts[id]}</span>
    </button>
  }
  return <div role="group" aria-label="Lọc theo bộ từ">
    <div className="mb-2 flex flex-wrap items-center gap-1">
      <h3 className="mr-auto font-black">Bộ từ</h3>
      {option('all')}
      {option('unfiled')}
    </div>
    <div className="grid grid-cols-3 gap-1.5 min-[490px]:gap-2">{collectionIds.map(option)}</div>
  </div>
}

const colors = { word: 'bg-primary', phrase: 'bg-secondary', sentence: 'bg-card' }

export function KindBadge({ kind }: { kind: Kind }) {
  return <span className={'inline-flex shrink-0 items-center rounded-xs border border-border px-1.5 py-0.5 text-xs font-bold ' + colors[kind]}>{kinds[kind]}</span>
}
