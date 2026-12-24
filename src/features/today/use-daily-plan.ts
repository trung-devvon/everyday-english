import { useEffect, useMemo, useState } from 'react'
import { retryCount } from '../practice/questions'
import { findRetry, localDate, record, restorePlan } from './plan'
import type { Stage } from '../lessons/learning-path'
import type { Activity } from './plan'

const key = 'everyday-english:today:v1'
const practicePrefix = 'everyday-english:practice:v1:'

function read(key: string) {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null }
}

function pendingPractice(stages: Stage[]) {
  try {
    const keys = new Set(Object.keys(localStorage).filter(key => key.startsWith(practicePrefix)))
    if (keys.size) return findRetry(stages, name => {
      const key = practicePrefix + name
      return keys.has(key) ? retryCount(read(key)) : 0
    })
  } catch { /* Practice still works when browser storage is blocked. */ }
  return null
}

export function useDailyPlan(stages: Stage[], enabled: boolean) {
  const [now, setNow] = useState(() => new Date())
  const [saved, setSaved] = useState(() => restorePlan(read(key), localDate(now)))
  const [error, setError] = useState(false)
  const [revision, setRevision] = useState(0)
  const date = localDate(now)
  const plan = saved.date === date ? saved : restorePlan(null, date)
  const retry = useMemo(() => enabled ? pendingPractice(stages) : null, [enabled, stages, revision])

  useEffect(() => {
    if (!enabled) return
    function refresh() {
      const time = new Date()
      setNow(time)
      if (!error) setSaved(restorePlan(read(key), localDate(time)))
      setRevision(value => value + 1)
    }
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    window.addEventListener('focus', refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [enabled, error])

  function track(activity: Activity) {
    const time = new Date()
    const today = localDate(time)
    const updated = record(restorePlan(error ? saved : read(key), today), activity)
    setSaved(updated)
    setNow(time)
    try {
      localStorage.setItem(key, JSON.stringify(updated))
      setError(false)
    } catch { setError(true) }
  }
  return { plan, now, error, track, retry, refreshPractice: () => setRevision(value => value + 1) }
}
