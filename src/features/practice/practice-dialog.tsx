import { Dialog } from 'radix-ui'
import { Headphones, Zap, X } from 'lucide-react'
import type { StudyDay } from '@/features/lessons/study-day'
import ListeningPlayer from '@/features/audio/listening-player'
import { challenge, dictation } from './questions'
import PracticeRound from './practice-round'

type Props = {
  activity: 'challenge' | 'listen' | 'dictation'
  day: StudyDay
  sceneIndex: number
  onScene: (id: string) => void
  close: () => void
  fromPlan?: boolean
  onComplete?: () => void
}

export default function PracticeDialog({ activity, day, sceneIndex, onScene, close, fromPlan, onComplete }: Props) {
  const scene = day.situations[sceneIndex]
  const next = day.situations[sceneIndex + 1]
  const title = { challenge: scene.title_vi, listen: 'Nghe liên tục', dictation: 'Nghe & viết' }[activity]
  const questions = activity === 'challenge' ? challenge(scene) : activity === 'dictation' ? dictation(day) : []
  const key = 'everyday-english:practice:v1:' + (activity === 'challenge' ? scene.id : 'dictation:' + day.week + '-' + day.day)

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) close() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/45 backdrop-blur-sm" />
        <Dialog.Content onEscapeKeyDown={event => {
          if (document.activeElement?.matches('#writing-input[aria-invalid=true]')) event.preventDefault()
        }} className="fixed top-1/2 left-1/2 z-50 flex max-h-[93dvh] w-[min(39rem,calc(100%-1.5rem))] -translate-1/2 flex-col rounded-sm border-2 border-border bg-card shadow-hard">
          <div className="flex items-center gap-3 border-b-2 border-border bg-primary px-4 py-3 sm:px-6">
            {activity === 'challenge' ? <Zap className="size-5 shrink-0" /> : <Headphones className="size-5 shrink-0" />}
            <Dialog.Title className="min-w-0 grow text-lg leading-snug font-black">{title}</Dialog.Title>
            <Dialog.Description className="sr-only">{activity === 'challenge' ? 'Thử sức với nội dung vừa học' : 'Luyện nghe các câu hội thoại trong chặng này'}</Dialog.Description>
            <Dialog.Close className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-sm border-2 border-border bg-card shadow-hard-sm hover:bg-secondary" aria-label="Đóng bài luyện"><X className="size-5" /></Dialog.Close>
          </div>
          <div data-practice-scroll className="min-h-0 overflow-y-auto overscroll-contain">
            {activity === 'listen' ? <ListeningPlayer day={day} /> :
              <PracticeRound key={key} questions={questions} storageKey={key} fromPlan={fromPlan} onComplete={onComplete}
                onNextScene={!fromPlan && activity === 'challenge' && next ? () => onScene(next.id) : undefined} />}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
