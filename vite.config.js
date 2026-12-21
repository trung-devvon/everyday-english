import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, normalizePath } from 'vite'
import { buildStudyDays, sources, writingPacks } from './scripts/lesson-data.mjs'
import { buildCatalog, catalogSources } from './scripts/catalog.mjs'

const lessonModule = 'virtual:first-day'
const writingModule = 'virtual:writing-subjects'

function describeDay(day) {
  return {
    day: day.day,
    goal: day.goal,
    count: day.situations.length,
    title: day.situations[0]?.title_vi,
    exercises: day.situations.reduce((n, scene) => n + scene.entries.length + 1 + scene.turns.length, 0),
  }
}

function firstDayData() {
  return {
    name: 'first-day-data',
    resolveId(id) {
      if (id === lessonModule || id === writingModule) return '\0' + id
    },
    load(id) {
      if (id !== '\0' + lessonModule && id !== '\0' + writingModule) return
      for (const source of sources) this.addWatchFile(fileURLToPath(source))
      const weeks = buildStudyDays()
      if (id === '\0' + writingModule) {
        const subjects = Object.fromEntries(Object.entries(writingPacks(weeks)).map(([domain, days]) =>
          [domain, days.map(day => ({ week: day.week, days: [describeDay(day)] }))]))
        return `export default ${JSON.stringify(subjects)}`
      }
      const schedule = weeks.map(week => ({
        week: week.week,
        days: week.days.map(describeDay),
      }))
      return `export default ${JSON.stringify({ firstDay: weeks[0].days[0], schedule })}`
    },
  }
}

function studyDayAssets() {
  const files = () => {
    const weeks = buildStudyDays()
    const files = weeks.flatMap(week => week.days.map(day => ({
      name: `week-${week.week}-day-${day.day}.json`,
      body: JSON.stringify(day),
    })))
    for (const [domain, days] of Object.entries(writingPacks(weeks))) {
      days.forEach((day, i) => files.push({ name: `writing-${domain}-${i + 1}.json`, body: JSON.stringify(day) }))
    }
    return files
  }
  return {
    name: 'study-day-assets',
    generateBundle() {
      for (const file of files()) this.emitFile({ type: 'asset', fileName: `study-days/${file.name}`, source: file.body })
    },
    configureServer(server) {
      let cached
      const paths = sources.map(url => normalizePath(fileURLToPath(url)))
      server.watcher.on('change', path => {
        if (paths.includes(normalizePath(path))) cached = undefined
      })
      server.middlewares.use(`${server.config.base}study-days/`, (request, response, next) => {
        if (request.method !== 'GET') return next()
        cached ??= new Map(files().map(file => [file.name, file.body]))
        const body = cached.get(request.url.split('?')[0].replace(/^\//, ''))
        if (!body) { response.statusCode = 404; response.end(); return }
        response.setHeader('Content-Type', 'application/json; charset=utf-8')
        response.end(body)
      })
    },
  }
}

function catalogAssets() {
  return {
    name: 'catalog-assets',
    generateBundle() {
      for (const [name, source] of buildCatalog().files) {
        this.emitFile({ type: 'asset', fileName: `catalog/${name}`, source })
      }
    },
    configureServer(server) {
      let files
      const sourcePaths = catalogSources.map(url => normalizePath(fileURLToPath(url)))
      server.watcher.on('change', path => {
        if (sourcePaths.includes(normalizePath(path))) files = undefined
      })
      server.middlewares.use(`${server.config.base}catalog/`, (request, response, next) => {
        if (request.method !== 'GET') return next()
        files ??= buildCatalog().files
        const name = request.url.split('?')[0].replace(/^\//, '')
        const body = files.get(name)
        if (!body) {
          response.statusCode = 404
          response.end()
          return
        }
        response.setHeader('Content-Type', 'application/json; charset=utf-8')
        response.end(body)
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), firstDayData(), studyDayAssets(), catalogAssets()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
