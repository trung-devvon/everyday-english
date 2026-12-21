import { useLayoutEffect, useRef, useState } from 'react'

export function writeChanged(key: string, value: string) {
  if (localStorage.getItem(key) !== value) localStorage.setItem(key, value)
}

// Defer serialization as well as the synchronous storage write while typing.
export function useLocalProgress(key: string, value: object, typing: boolean) {
  const [error, setError] = useState(false)
  const pending = useRef<null | ((leaving?: boolean) => void)>(null)
  const loadedKey = useRef<string | null>(null)

  useLayoutEffect(() => {
    const flush = () => pending.current?.()
    const onVisibility = () => { if (document.hidden) flush() }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
      pending.current?.(true)
    }
  }, [key])

  useLayoutEffect(() => {
    // The first render already came from storage or a pristine exercise.
    if (loadedKey.current !== key) {
      loadedKey.current = key
      return
    }
    let timer: number | undefined
    const save = (leaving = false) => {
      window.clearTimeout(timer)
      pending.current = null
      try {
        writeChanged(key, JSON.stringify(value))
        if (!leaving) setError(false)
      } catch {
        if (!leaving) setError(true)
      }
    }
    if (typing) {
      pending.current = save
      timer = window.setTimeout(save, 250)
    } else save()
    return () => window.clearTimeout(timer)
  }, [key, value, typing])
  return error
}
