export type Phase = { lang: 'en' | 'vi'; rate: number }
export type Playback = {
  position: number
  step: number
  status: 'playing' | 'paused' | 'ended'
  looping: boolean
  cycle: number
  revision: number
}

export function initialPlayback(position: number): Playback {
  return { position, step: 0, status: 'playing', looping: false, cycle: 1, revision: 0 }
}

type Action =
  | { type: 'toggle' | 'loop' }
  | { type: 'playStep'; step: number }
  | { type: 'move'; by: -1 | 1 }
  | { type: 'advance'; revision: number }

// A speech callback may arrive after a manual jump. Only the current
// utterance can advance the playlist, even when the same step is replayed.
export function playback(state: Playback, action: Action, length: number, phases: Phase[], englishOnly: boolean): Playback {
  const { position, step, status, looping, cycle } = state
  const next = { ...state, revision: state.revision + 1 }
  switch (action.type) {
    case 'toggle':
      if (status === 'ended') return { ...initialPlayback(0), revision: next.revision }
      return { ...next, status: status === 'paused' ? 'playing' : 'paused' }
    case 'loop':
      if (status === 'ended') return { ...next, looping: true, step: 0, cycle: 1, status: 'playing' }
      return { ...state, looping: !looping, cycle: 1 }
    case 'playStep':
      return { ...next, step: action.step, status: 'playing' }
    case 'move': {
      const target = position + action.by
      if (target < 0 || target >= length) return state
      return { ...next, position: target, step: 0, cycle: 1, status: status === 'ended' ? 'playing' : status }
    }
    case 'advance': {
      if (status !== 'playing' || action.revision !== state.revision) return state
      const following = phases.findIndex((phase, i) => i > step && (!englishOnly || phase.lang === 'en'))
      if (following >= 0) return { ...next, step: following }
      if (looping) return { ...next, step: 0, cycle: cycle + 1 }
      if (position + 1 < length) return { ...next, step: 0, position: position + 1, cycle: 1 }
      return { ...next, status: 'ended' }
    }
  }
}

export function pauseAfter(spoken: boolean, readingTime: number, caption: string, shadow: boolean, defaultMs: number) {
  if (!spoken) return Math.max(defaultMs, caption.length * 65, 2500)
  if (!shadow) return defaultMs
  return Math.min(18000, Math.max(defaultMs, 3000, Math.round(readingTime) + 900))
}
