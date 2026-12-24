import { Eye, EyeOff, Lightbulb } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Attempt } from './practice'

export function HintButtons({ hint, hidden, show, hide }: {
  hint: Attempt['hint']
  hidden: boolean
  show: () => void
  hide: () => void
}) {
  return (
    <>
      {(hint < 2 || hidden) && (
        <Button type="button" variant="outline" className="h-11 cursor-pointer rounded-sm border-2 border-border bg-card font-bold shadow-hard-sm hover:bg-accent" onClick={show}>
          {hint === 0 ? <><Lightbulb aria-hidden="true" />Gợi ý</> : <><Eye aria-hidden="true" />{hidden ? 'Hiện lại' : 'Xem mẫu'}</>}
        </Button>
      )}
      {!!hint && !hidden && (
        <Button type="button" variant="ghost" className="h-11 cursor-pointer font-semibold" onClick={hide}>
          <EyeOff aria-hidden="true" />Ẩn
        </Button>
      )}
    </>
  )
}
