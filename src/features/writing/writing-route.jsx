import { useState } from 'react'
import { SiteHeader } from '@/app/site-header'
import { StudyTrack } from '@/features/lessons/lesson-page'
import { buildPath } from '@/features/lessons/learning-path'
import WritingPage from './writing-page'
import { WritingTopics } from './writing-topics'
import subjects from 'virtual:writing-subjects'

const subjectStages = Object.fromEntries(Object.entries(subjects).map(([name, schedule]) => [name, buildPath(schedule)]))
const topicKey = 'everyday-english:writing:topic'

function lastTopic() {
  try {
    const saved = JSON.parse(localStorage.getItem(topicKey) ?? 'null')
    if (typeof saved === 'string' && Object.hasOwn(subjectStages, saved)) return saved
  } catch { /* Start with mixed exercises. */ }
  return 'mixed'
}

export default function WritingRoute() {
  const [topic, setTopic] = useState(lastTopic)
  function changeTopic(next) {
    setTopic(next)
    try { localStorage.setItem(topicKey, JSON.stringify(next)) } catch { /* Keep the current tab usable. */ }
  }
  return (
    <>
      <SiteHeader current="writing" />
      <StudyTrack key={topic} stages={subjectStages[topic]} topic={topic} changeTopic={changeTopic}
        content={WritingPage} topicMenu={<WritingTopics topic={topic} changeTopic={changeTopic} />} />
    </>
  )
}
