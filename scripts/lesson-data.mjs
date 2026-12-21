import { readFileSync } from 'node:fs'

export const sources = ['study_plan', 'lessons', 'vocabulary', 'collocations']
  .map(name => new URL(`../data/${name}.json`, import.meta.url))

function index(groups, key) {
  return new Map(groups.flatMap(group => group[key].map(item => [item.id, item])))
}

export function buildStudyDays() {
  const [plan, lessonData, vocabulary, collocations] = sources.map(
    url => JSON.parse(readFileSync(url, 'utf8')),
  )
  const lessons = index(lessonData.groups, 'lessons')
  const words = index(vocabulary.groups, 'words')
  const phrases = index(collocations.groups, 'collocations')
  function resolveDay(week, day) {
    const situations = (day.lessons ?? []).map(({ lesson_id }) => {
    const lesson = lessons.get(lesson_id)
    const entries = lesson.vocabulary_ids.map(id => words.get(id))
    const phrase = phrases.get(lesson.collocation_id)
    const examples = new Map([...entries, phrase].flatMap(card => card.examples.map(example => [example.id, example])))
    return {
      ...lesson,
      domain: phrase.primary_domain,
      entries,
      phrase,
      turns: lesson.dialogue.map(turn => examples.get(turn.example_id)),
    }
    })
    return { week: week.week, day: day.day, goal: day.goal_vi, situations }
  }
  return plan.weeks.map(week => ({
    week: week.week,
    days: week.days.map(day => resolveDay(week, day)),
  }))
}

export function loadFirstDay() {
  return buildStudyDays()[0].days[0]
}

// Preserve the curriculum order within each subject. A writing pack needs
// neither the original dialogue references nor the multiple-choice quizzes.
export function writingPacks(weeks) {
  const groups = new Map()
  for (const { days } of weeks) {
    for (const { week, day, situations } of days) {
      for (const { domain, id, title_vi, level, entries, phrase, turns } of situations) {
        if (!groups.has(domain)) groups.set(domain, [])
        const packs = groups.get(domain)
        if (!packs.length || packs.at(-1).situations.length === 5) {
          packs.push({ week, day, goal: title_vi, situations: [] })
        }
        const cards = entries.map(({ id, word, meaning_vi, usage_note_vi, examples }) =>
          ({ id, word, meaning_vi, usage_note_vi, examples }))
        const { id: phraseId, phrase: text, meaning_vi, common_mistake, examples } = phrase
        packs.at(-1).situations.push({
          id, domain, title_vi, level, entries: cards, turns,
          phrase: { id: phraseId, phrase: text, meaning_vi, common_mistake, examples },
        })
      }
    }
  }
  return Object.fromEntries(groups)
}
