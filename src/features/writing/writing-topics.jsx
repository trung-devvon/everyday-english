import { LayoutGrid } from 'lucide-react'
import { Select } from '@/components/ui/select'
import { topics } from '@/lib/topics'
import { modes } from './practice'

const choices = { mixed: { label: 'Tổng hợp', icon: LayoutGrid }, ...topics }
const topicOptions = Object.entries(choices).map(([value, { label }]) => ({ value, label }))
const modeOptions = Object.entries(modes).map(([value, label]) => ({ value, label }))

export function WritingTopics({ topic, changeTopic, mode, changeMode }) {
  return (
    <>
      <div role="group" aria-label="Chủ đề luyện viết" className="hidden w-full items-center gap-1 border-b-2 border-border md:flex">
        {Object.entries(choices).map(([id, { label, icon: Icon }]) => (
          <button key={id} type="button" aria-pressed={topic === id} onClick={() => changeTopic(id)}
            className="-mb-0.5 flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-t-sm border-2 border-transparent border-b-border px-2 text-sm font-bold hover:bg-accent focus-visible:z-10 aria-pressed:border-border aria-pressed:border-b-secondary aria-pressed:bg-secondary lg:gap-2 lg:px-4">
            <Icon className="size-4" aria-hidden="true" />{label}
          </button>
        ))}
      </div>
      <div className="grid w-full grid-cols-2 gap-2 md:hidden">
        <Select label="Chủ đề luyện viết" className="gap-1 bg-secondary px-2" options={topicOptions} value={topic} onValueChange={changeTopic} />
        {mode && <Select label="Cách luyện viết" className="gap-1 px-2" options={modeOptions} value={mode} onValueChange={changeMode} />}
      </div>
    </>
  )
}
