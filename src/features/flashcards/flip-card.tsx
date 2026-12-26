import type { ReactNode, Ref } from 'react'
import { RotateCw } from 'lucide-react'
import { playEffect } from '@/features/audio/effects'

const faceClass = 'col-start-1 row-start-1 flex min-w-0 flex-col gap-3 rounded-sm border-2 border-border p-3 wrap-anywhere shadow-hard-sm [backface-visibility:hidden] sm:gap-4 sm:p-5'

type Props = {
  buttonRef: Ref<HTMLButtonElement>
  flipped: boolean
  onFlip: () => void
  term: string
  meaning: string
  ipa?: string
  example?: { en: string; vi?: string } | null
  note?: string
}

function FlipHint({ children }: { children: ReactNode }) {
  return <span className="mt-auto flex items-center gap-2 pt-1 text-sm font-bold">
    <RotateCw className="size-4 shrink-0" aria-hidden="true" />{children}
  </span>
}

export function FlipCard({ buttonRef, flipped, onFlip, term, meaning, ipa, example, note }: Props) {
  const exampleText = example?.en && <span lang="en" className="block font-semibold">{example.en}</span>

  return (
    <>
      <button ref={buttonRef} type="button" aria-expanded={flipped}
        aria-label={flipped ? 'Lật về mặt tiếng Anh' : 'Lật thẻ xem nghĩa'}
        onClick={() => { playEffect('flip'); onFlip() }}
        className="block w-full cursor-pointer rounded-sm text-left perspective-[1200px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
        <span className="grid min-h-52 w-full grid-cols-[minmax(0,1fr)] transform-3d motion-safe:transition-transform motion-safe:duration-[450ms] sm:min-h-60"
          style={{ transform: flipped ? 'rotateY(180deg)' : undefined }}>
          <span aria-hidden={flipped} className={`${faceClass} bg-primary`}>
            <span className="text-xs font-bold">Tiếng Anh</span>
            <span>
              <strong lang="en" className="block text-2xl leading-tight font-black sm:text-4xl">{term}</strong>
              {ipa && <span className="mt-1 block text-sm">{ipa}</span>}
            </span>
            {exampleText && <span className="block border-t border-border/40 pt-2 text-sm leading-relaxed">{exampleText}</span>}
            <FlipHint>Lật thẻ xem nghĩa</FlipHint>
          </span>
          <span aria-hidden={!flipped} className={`${faceClass} rotate-y-180 bg-secondary`}>
            <span className="text-xs font-bold">Nghĩa tiếng Việt</span>
            <strong lang="vi" className="block text-xl leading-tight font-black sm:text-3xl">{meaning}</strong>
            {exampleText && <span className="block border-t border-border/40 pt-2 text-sm leading-relaxed">
              {exampleText}
              {example?.vi && <span lang="vi" className="mt-1 block">{example.vi}</span>}
            </span>}
            {note && <span className="whitespace-pre-wrap text-sm">{note}</span>}
            <FlipHint>Lật lại</FlipHint>
          </span>
        </span>
      </button>
      <p className="sr-only" aria-live="polite">
        {flipped ? [meaning, example?.en, example?.vi, note].filter(Boolean).join('. ') : [term, example?.en].filter(Boolean).join('. ')}
      </p>
    </>
  )
}
