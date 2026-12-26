export const dayMs = 86_400_000
const sessionSize = 5

export function reviewIntervals(previousInterval = 0) {
  return {
    again: 0,
    hard: Math.min(Math.max(previousInterval, 0.5), 30),
    good: Math.min(Math.max(previousInterval * 2, 1), 30),
    easy: Math.min(Math.max(previousInterval * 3, 4), 30),
  }
}

export function getReviewQueue(deck, progress, now) {
  const ready = []
  let nextDueAt = Infinity

  for (const { card } of deck) {
    const review = progress.reviews?.[card.id]
    if (review && review.dueAt > now) {
      nextDueAt = Math.min(nextDueAt, review.dueAt)
    } else if (review || !progress.rememberedIds.includes(card.id)) {
      ready.push({ id: card.id, dueAt: review?.dueAt ?? Infinity })
    }
  }

  ready.sort((a, b) => a.dueAt - b.dueAt)
  return { count: ready.length, session: ready.slice(0, sessionSize).map(card => card.id), nextDueAt }
}

export function getDailyReviewSession(deck, progress, now, reviewedIds, goal) {
  const remaining = goal - reviewedIds.length
  if (remaining <= 0) return []

  const eligible = deck.filter(({ card }) => !reviewedIds.includes(card.id))
  const { session } = getReviewQueue(eligible, progress, now)
  const extra = eligible.map(({ card }) => card.id).filter(id => !session.includes(id))
  return [...session, ...extra].slice(0, remaining)
}

export function applyRating(progress, id, rating, now) {
  const interval = reviewIntervals(progress.reviews?.[id]?.interval)[rating]
  const remembered = rating === 'good' || rating === 'easy'
  const otherRemembered = progress.rememberedIds.filter(item => item !== id)

  return {
    ...progress,
    rememberedIds: remembered ? [...otherRemembered, id] : otherRemembered,
    reviews: { ...progress.reviews, [id]: { interval, dueAt: now + interval * dayMs } },
  }
}
