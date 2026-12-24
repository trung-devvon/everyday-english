import assert from 'node:assert/strict'
import test from 'node:test'
import { lookup, normalizeWord, parseLookup, suggest } from '../src/features/dictionary/lookup.ts'

const noun = { definition_lang: 'vi', pos: 'Danh từ', definition: 'Sách.', example: null }
const verb = { definition_lang: 'vi', pos: 'Động từ', definition: 'Giữ chỗ.', example: 'Book a room.' }
const record = {
  exists: true, word: 'book', results: [
    { lang_code: 'vi', meanings: [noun] },
    { lang_code: 'en', meanings: [noun, verb, { ...noun, definition: 'Sổ.' }],
      pronunciations: [{ ipa: '/bʊk/', region: null }],
      relations: [{ related_word: 'book fair', relation_type: 'Từ phái sinh' }] },
  ],
}

test('groups English senses by part of speech, preserving examples and optional fields', () => {
  const data = parseLookup(record, ' Book ')
  assert.deepEqual([...data.groups.keys()], ['Danh từ', 'Động từ'])
  assert.deepEqual(data.groups.get('Danh từ').map(item => item.definition), ['Sách.', 'Sổ.'])
  assert.equal(data.groups.get('Động từ')[0].example, 'Book a room.')
  assert.equal(data.pronunciations[0].region, null)
  assert.equal(data.relations[0].related_word, 'book fair')
  assert.equal(normalizeWord('  CHECK   in '), 'check in')
})

test('empty results are separate from a malformed or mismatched response', () => {
  assert.equal(parseLookup({ exists: false }, 'book'), null)
  assert.equal(parseLookup({ ...record, results: [record.results[0]] }, 'book'), null)
  assert.throws(() => parseLookup(record, 'run'))
  assert.throws(() => parseLookup({ ...record, results: [{ lang_code: 'en', meanings: [{}] }] }, 'book'))
})

test('lookup encodes only the requested term, accepts 404, and exposes outages for retry', async t => {
  const signal = new AbortController().signal
  const request = t.mock.method(globalThis, 'fetch', async url => {
    const parsed = new URL(url)
    assert.equal(parsed.searchParams.get('word'), 'a & b')
    assert.equal(parsed.searchParams.get('lang'), 'en')
    return new Response(null, { status: 404 })
  })
  assert.equal(await lookup('a & b', signal), null)
  request.mock.mockImplementation(async () => new Response(null, { status: 503 }))
  await assert.rejects(lookup('book', signal))
  request.mock.mockImplementation(async () => Response.json({ suggestions: ['book', 'books'] }))
  assert.deepEqual(await suggest('boo', signal), ['book', 'books'])
  request.mock.mockImplementation(async () => Response.json({ suggestions: [3] }))
  await assert.rejects(suggest('boo', signal))
})
