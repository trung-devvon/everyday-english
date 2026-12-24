// Version and shell URLs are injected by the production build.
const scope = self.registration.scope
const prefix = 'everyday-english:' + scope + ':'
const cacheName = prefix + version
const pages = new Set(['', 'index.html', 'tra-cuu/', 'luyen-viet/', 'hoi-thoai/'])

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(shell.map(file => new Request(new URL(file, scope), { cache: 'reload' })))))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  const path = request.url.slice(scope.length).split('?')[0]
  const page = request.mode === 'navigate' && pages.has(path)
  const data = /^(study-days|catalog)\/[\w-]+\.json$/.test(path)
  if (!page && !data && !shell.includes(path)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    const url = new URL(page ? 'index.html' : path, scope)
    const saved = await cache.match(url)
    if (saved) return saved
    const response = await fetch(request)
    if (data && response.ok && response.headers.get('Content-Type')?.includes('application/json')) {
      try { await cache.put(url, response.clone()) } catch { /* Storage full. Keep the online response. */ }
    }
    return response
  })())
})
