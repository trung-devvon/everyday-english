import { fileURLToPath, URL } from 'node:url'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, normalizePath } from 'vite'
import { buildStudyDays, sources, writingPacks } from './scripts/lesson-data.mjs'
import { buildCatalog, catalogSources } from './scripts/catalog.mjs'
import { dictionaryWorker } from './scripts/dictionary-worker.mjs'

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

function studyData() {
  // The two virtual modules and the day files share one curriculum per build.
  const paths = sources.map(url => normalizePath(fileURLToPath(url)))
  let weeks, packs, days
  function reset() {
    weeks = packs = days = undefined
  }

  const getWeeks = () => weeks ??= buildStudyDays()
  const getPacks = () => packs ??= writingPacks(getWeeks())
  function getDays() {
    if (days) return days
    const entries = new Map()
    for (const week of getWeeks()) {
      for (const day of week.days) entries.set(`week-${week.week}-day-${day.day}.json`, day)
    }
    for (const [domain, group] of Object.entries(getPacks())) {
      group.forEach((day, i) => entries.set(`writing-${domain}-${i + 1}.json`, day))
    }
    days = entries
    return days
  }

  return {
    name: 'study-data',
    buildStart: reset,
    resolveId(id) {
      if (id === lessonModule || id === writingModule) return '\0' + id
    },
    load(id) {
      if (id !== '\0' + lessonModule && id !== '\0' + writingModule) return
      for (const path of paths) this.addWatchFile(path)
      if (id === '\0' + writingModule) {
        const subjects = Object.fromEntries(Object.entries(getPacks()).map(([domain, days]) =>
          [domain, days.map(day => ({ week: day.week, days: [describeDay(day)] }))]))
        return `export default ${JSON.stringify(subjects)}`
      }
      const schedule = getWeeks().map(week => ({
        week: week.week,
        days: week.days.map(day => ({ ...describeDay(day), scenes: day.situations.map(scene => scene.id) })),
      }))
      return `export default ${JSON.stringify({ firstDay: getWeeks()[0].days[0], schedule })}`
    },
    generateBundle() {
      for (const [name, day] of getDays()) {
        this.emitFile({ type: 'asset', fileName: `study-days/${name}`, source: JSON.stringify(day) })
      }
    },
    configureServer(server) {
      server.watcher.add(paths)
      server.watcher.on('change', path => {
        if (paths.includes(normalizePath(path))) reset()
      })
      server.middlewares.use(`${server.config.base}study-days/`, (request, response, next) => {
        if (request.method !== 'GET') return next()
        const day = getDays().get(request.url.split('?')[0].replace(/^\//, ''))
        if (!day) { response.statusCode = 404; response.end(); return }
        response.setHeader('Content-Type', 'application/json; charset=utf-8')
        response.end(JSON.stringify(day))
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

// Static hosts can serve these routes directly without an SPA rewrite.
function staticRoutes() {
  return {
    name: 'static-routes',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        for (const route of ['tra-cuu', 'luyen-viet', 'hoi-thoai']) {
          this.emitFile({ type: 'asset', fileName: `${route}/index.html`, source: bundle['index.html'].source })
        }
        const icons = ['manifest.webmanifest', 'favicon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png']
        const shell = ['index.html', ...icons, ...Object.keys(bundle).filter(name => name.startsWith('assets/'))]
        const hash = createHash('sha256')
        for (const file of Object.values(bundle)) {
          hash.update(file.fileName).update(file.type === 'chunk' ? file.code : file.source)
        }
        for (const file of icons) hash.update(readFileSync(new URL('./public/' + file, import.meta.url)))
        const worker = readFileSync(new URL('./src/app/service-worker.js', import.meta.url), 'utf8')
        const version = hash.update(worker).digest('hex').slice(0, 16)
        this.emitFile({ type: 'asset', fileName: 'sw.js',
          source: `const version = '${version}', shell = ${JSON.stringify(shell)}\n${worker}` })
      },
    },
  }
}

export default defineConfig(({ command, mode, isPreview }) => {
  const workerDev = command === 'serve' && !isPreview && mode === 'dictionary-worker'
  const workerKey = workerDev
    ? loadEnv(mode, fileURLToPath(new URL('./', import.meta.url)), 'DICTIONARY_API_KEY').DICTIONARY_API_KEY
    : undefined
  return {
    plugins: [react(), tailwindcss(), studyData(), catalogAssets(), staticRoutes(),
      workerDev && dictionaryWorker(workerKey)],
    server: workerDev
      ? { host: 'localhost', port: 5173, strictPort: true }
      : { host: '0.0.0.0' },
    preview: { host: '127.0.0.1' },
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  }
})
