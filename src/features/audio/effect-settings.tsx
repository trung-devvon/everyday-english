import { Volume2, VolumeX } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Button } from '@/components/ui/button'
import { playEffect, setEffects, useEffects } from './effects'

const previews = [
  ['flip', 'Lật thẻ'], ['key', 'Gõ đúng'], ['success', 'Đáp án đúng'], ['wrong', 'Báo sai'],
  ['message', 'Tin nhắn đến'],
] as const

export function EffectSettings() {
  const { enabled, volume, typing } = useEffects()
  if (!window.AudioContext) return null
  return (
    <section aria-labelledby="effects-heading" className="mb-5 space-y-3 border-b-2 border-border pb-5 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 id="effects-heading" className="text-xl font-black">Hiệu ứng âm thanh</h2>
        <Button type="button" variant="outline" aria-label="Hiệu ứng âm thanh" aria-pressed={enabled}
          className="h-11 cursor-pointer rounded-sm border-2 border-border font-bold shadow-hard-sm aria-pressed:bg-primary"
          onClick={() => setEffects({ enabled: !enabled })}>
          {enabled ? <><Volume2 />Bật</> : <><VolumeX />Tắt</>}
        </Button>
      </div>
      {enabled && <>
        <label className="flex cursor-pointer items-center gap-3 font-semibold">
          Âm lượng
          <input type="range" min={1} max={100} value={volume} aria-valuetext={volume + '%'}
            className="h-9 min-w-0 flex-1 cursor-pointer"
            style={{ '--progress': (volume - 1) / 99 * 100 + '%' } as CSSProperties}
            onChange={event => setEffects({ volume: event.target.valueAsNumber })} />
          <span aria-hidden="true" className="w-10 text-right tabular-nums">{volume}%</span>
        </label>
        <label className="flex min-h-10 cursor-pointer items-center gap-2 font-semibold">
          <input type="checkbox" className="size-5 cursor-pointer" checked={typing}
            onChange={event => setEffects({ typing: event.target.checked })} />
          Âm báo khi gõ đúng từng chữ
        </label>
        <fieldset>
          <legend className="mb-2 font-bold">Nghe thử</legend>
          <div className="grid grid-cols-2 gap-2">
            {previews.map(([cue, label]) => (
              <Button key={cue} type="button" variant="outline" disabled={cue === 'key' && !typing}
                className="min-h-11 cursor-pointer rounded-sm border-2 border-border px-1 font-bold shadow-hard-sm hover:bg-secondary disabled:pointer-events-auto disabled:cursor-not-allowed disabled:shadow-none"
                onClick={() => playEffect(cue)}>{label}</Button>
            ))}
          </div>
        </fieldset>
      </>}
      <p className="text-muted-foreground">Hiệu ứng tạm tắt khi nghe phát âm. Âm lượng giọng đọc được giữ nguyên.</p>
    </section>
  )
}
