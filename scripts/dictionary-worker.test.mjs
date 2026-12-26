import assert from 'node:assert/strict'
import test from 'node:test'
import { dictionaryWorker } from './dictionary-worker.mjs'
import { parseLookup } from '../src/features/dictionary/lookup.ts'

const dummyKey = 'fake-key-for-dictionary-worker-test'
const validHeaders = { host: 'localhost:5173', 'sec-fetch-site': 'same-origin' }

async function request(path, fetchWorker, overrides = {}, key = dummyKey) {
  let middleware
  dictionaryWorker(key, fetchWorker).configureServer({
    middlewares: { use(handler) { middleware = handler } },
  })
  const result = { headers: new Headers() }
  await middleware({
    url: path, method: 'GET', headers: validHeaders, socket: { remoteAddress: '::1' }, ...overrides,
  }, {
    setHeader(name, value) { result.headers.set(name, value) },
    writeHead(status, headers) {
      result.status = status
      for (const [name, value] of Object.entries(headers ?? {})) result.headers.set(name, value)
      return this
    },
    end(body) { result.body = body },
  }, () => { result.next = true })
  return result
}

test('proxies lookup, suggestions and audio to the Worker with server-side auth', async () => {
  const lookup = { exists: true, word: 'book', results: [{
    lang_code: 'en', meanings: [{ definition: 'Sách', definition_lang: 'vi', pos: 'Danh từ' }],
  }] }
  const audio = Buffer.from([0x49, 0x44, 0x33])
  const cases = [
    ['lookup?word=book&lang=en', () => Response.json(lookup)],
    ['suggest?q=b%26o', () => Response.json({ suggestions: ['book'] })],
    ['tts?word=book&lang=en', () => new Response(audio, { headers: { 'content-type': 'audio/mpeg' } })],
  ]
  for (const [path, response] of cases) {
    const res = await request('/api/v1/' + path, async (url, options) => {
      assert.equal(url.href, 'https://dictionary-en-vi.trungitvietnam.workers.dev/api/v1/' + path)
      assert.deepEqual(options.headers, {
        Origin: 'http://localhost:5173', Authorization: 'Bearer ' + dummyKey,
      })
      assert.equal(options.redirect, 'error')
      const upstream = response()
      upstream.headers.set('Authorization', 'Bearer ' + dummyKey)
      return upstream
    }, { headers: { ...validHeaders, authorization: 'ignored-client-value' } })
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('cache-control'), 'private, no-store')
    assert.equal(res.headers.has('authorization'), false)
    if (path.startsWith('lookup')) {
      assert.equal(parseLookup(JSON.parse(res.body), 'book').groups.get('Danh từ')[0].definition, 'Sách')
    } else if (path.startsWith('suggest')) {
      assert.deepEqual(JSON.parse(res.body).suggestions, ['book'])
    } else {
      assert.equal(res.headers.get('content-type'), 'audio/mpeg')
      assert.deepEqual(res.body, audio)
    }
  }
})

test('rejects nonlocal requests, skips other paths and returns safe failures', async () => {
  const path = '/api/v1/lookup?word=book&lang=en'
  let calls = 0
  const fetchWorker = async () => { calls++; return Response.json({}) }
  assert.equal((await request(path, fetchWorker, { headers: { ...validHeaders, 'sec-fetch-site': 'cross-site' } })).status, 403)
  assert.equal((await request(path, fetchWorker, { socket: { remoteAddress: '192.0.2.5' } })).status, 403)
  assert.equal((await request(path, fetchWorker, { method: 'POST' })).status, 405)
  assert.equal((await request(path, fetchWorker, {}, '')).status, 503)
  assert.equal((await request('/tra-cuu/', fetchWorker)).next, true)
  assert.equal(calls, 0)
  for (const status of [401, 403, 404, 503]) {
    const res = await request(path, async () => new Response(dummyKey, { status }))
    assert.equal(res.status, status)
    assert.equal(res.body, undefined)
  }
  const failed = await request(path, async () => { throw new Error(dummyKey) })
  assert.equal(failed.status, 502)
  assert.equal(failed.body, undefined)
})
