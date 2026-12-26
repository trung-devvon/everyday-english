const worker = 'https://dictionary-en-vi.trungitvietnam.workers.dev'
const origin = 'http://localhost:5173'
const host = new URL(origin).host
const routes = /^\/api\/v1\/(lookup|suggest|tts)(?:\?|$)/
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

export function dictionaryWorker(key, fetchWorker = fetch) {
  return {
    name: 'dictionary-worker',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const route = routes.exec(req.url)
        if (!route) return next()

        res.setHeader('Cache-Control', 'private, no-store')
        res.setHeader('X-Content-Type-Options', 'nosniff')
        if (!loopback.has(req.socket.remoteAddress) || req.headers.host !== host ||
          req.headers['sec-fetch-site'] !== 'same-origin' ||
          (req.headers.origin && req.headers.origin !== origin)) {
          return res.writeHead(403).end()
        }
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
        }
        if (!key || key.length < 32) return res.writeHead(503).end()

        try {
          const url = new URL('/api/v1/' + route[1], worker)
          const queryStart = req.url.indexOf('?')
          if (queryStart !== -1) url.search = req.url.slice(queryStart)
          const upstream = await fetchWorker(url, {
            method: req.method,
            headers: { Origin: origin, Authorization: 'Bearer ' + key },
            redirect: 'error',
            signal: AbortSignal.timeout(7500),
          })
          if (!upstream.ok) {
            await upstream.body?.cancel()
            return res.writeHead(upstream.status).end()
          }
          const type = upstream.headers.get('content-type')?.split(';')[0]
          if (type !== (route[1] === 'tts' ? 'audio/mpeg' : 'application/json')) {
            await upstream.body?.cancel()
            return res.writeHead(502).end()
          }
          const body = req.method === 'HEAD' ? undefined : Buffer.from(await upstream.arrayBuffer())
          return res.writeHead(upstream.status, { 'Content-Type': type }).end(body)
        } catch {
          return res.writeHead(502).end()
        }
      })
    },
  }
}
