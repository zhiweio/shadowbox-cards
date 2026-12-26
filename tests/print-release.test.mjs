import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import { combine } from '../scripts/publish-prints.mjs'
import { subjects, spec } from '../scripts/plan-prints.mjs'
import worker from '../scripts/print-sync-worker.mjs'

const sha = (data) => createHash('sha256').update(data).digest('hex')
const auth = 'Bearer test-temporary-access'
const key = 'v3-shadowbox/nami/card_01_test_full.webp'
const manifest = 'v3-shadowbox/manifest.json'
const hash = (data) => createHash('sha256').update(data).digest()

function fixture() {
  const data = new Map()
  const env = {
    SLOTS: JSON.stringify({ nami: ['01', '13'], yor: ['19', '40', '99', '100'] }),
    TOKEN_DIGEST: sha(auth),
    MANIFEST_DIGEST: sha('{}'),
    VERSION: 'test',
    EXPIRES: String(Date.now() + 60000),
    CARD_ASSETS: {
      head: async (key) => data.get(key),
      get: async (key) => data.get(key),
      async put(key, body, options) {
        const value = new Uint8Array(await new Response(body).arrayBuffer())
        assert.equal(options.sha256, sha(value))
        if (key === manifest) {
          if (options.onlyIf.etagMatches !== 'abcd') return null
        } else {
          assert.equal(options.onlyIf.get('if-none-match'), '*')
          assert.match(options.httpMetadata.cacheControl, /immutable/)
          if (data.has(key)) return null
        }
        const entry = {
          size: value.length,
          body: value,
          httpEtag: '"abcd"',
          checksums: { sha256: hash(value) },
        }
        data.set(key, entry)
        return entry
      },
    },
  }
  const request = (key, body, headers = {}) =>
    worker.fetch(
      new Request('https://example.test/' + key, {
        method: body ? 'PUT' : 'GET',
        body,
        headers: {
          authorization: auth,
          'content-type': 'image/webp',
          'content-length': String(body?.length ?? 0),
          'x-content-sha256': sha(body ?? ''),
          ...headers,
        },
      }),
      env,
    )
  return { env, data, request }
}

test('only the approved edition can be uploaded and an existing immutable object cannot change', async () => {
  const { env, data, request } = fixture()
  assert.equal((await request(key)).status, 405)
  assert.equal((await request(key, 'hello', { authorization: 'wrong' })).status, 403)
  for (const file of [
    key.replace('nami', 'unknown'),
    key.replace('_test', '_prev'),
    key.replace('_01', '_20'),
    key + '.json',
    key.replace('v3-shadowbox', '_site'),
  ]) {
    assert.equal((await request(file, 'abc')).status, 404)
  }
  assert.equal(data.size, 0)
  assert.equal((await request(key.replace('_01', '_19'), 'abc')).status, 404)
  assert.equal((await request(key.replace('nami', 'yor').replace('_01', '_19'), 'abc')).status, 200)
  assert.equal((await request(key.replace('nami', 'yor').replace('_01', '_40'), 'abc')).status, 200)
  assert.equal((await request(key.replace('nami', 'yor').replace('_01', '_99'), 'abc')).status, 200)
  assert.equal((await request(key.replace('nami', 'yor').replace('_01', '_100'), 'abc')).status, 200)
  assert.equal((await request(key.replace('nami', 'yor').replace('_01', '_101'), 'abc')).status, 404)
  assert.equal((await request(key.replace('_01', '_13'), 'abc')).status, 200)
  assert.equal((await request(key, 'abc')).status, 200)
  assert.equal((await request(key, 'abc')).status, 200)
  assert.equal((await request(key, 'changed')).status, 409)
  assert.equal(data.get(key).size, 3)
  env.EXPIRES = '1'
  assert.equal((await request(key, 'abc')).status, 403)
})

test('manifest replacement requires both the planned digest and the current ETag', async () => {
  const { request } = fixture()
  assert.equal((await request(manifest, '{}')).status, 412)
  assert.equal((await request(manifest, '{}', { 'if-match': 'W/"abcd"' })).status, 412)
  assert.equal((await request(manifest, '{}', { 'if-match': '"1234"' })).status, 412)
  assert.equal((await request(manifest, '[]', { 'if-match': '"abcd"' })).status, 412)
  assert.equal((await request(manifest, '{}', { 'if-match': '"abcd"' })).status, 200)
  assert.equal(await (await request(manifest)).text(), '{}')
})

test('merging one verified edition preserves unrelated live packs, supports incremental slot merge, and rejects stale paths', () => {
  const subject = subjects.find((c) => c.id === 'nami')
  const makeRows = (cards, ver) =>
    cards.map((c) => {
      const row = {
        ...c,
        packId: 'nami',
        closeupCrop: { cx: 0.5, cy: 0.2, span: 0.38 },
        coverage: { hero: 0.21 },
      }
      for (const plate of ['full', 'far', 'mid', 'near', 'fore', 'lineart', 'text']) {
        row[plate + 'Src'] = '/assets/v3-shadowbox/nami/card_' + row.slot + '_' + ver + '_' + plate + '.webp'
      }
      return row
    })
  const allCards = spec(subject).cards
  const rows = makeRows(allCards, 'test')
  const previous = { nami: [{ fullSrc: 'old.webp' }], yor: ['Y'], miyabi: ['M'], belle: ['B'], other: ['O'] }
  const merged = combine(previous, { nami: rows }, 'test')
  assert.equal(merged.nami.length, allCards.length)
  assert.equal(previous.nami.length, 1)
  assert.deepEqual(merged.other, ['O'])
  assert.deepEqual(merged.miyabi, ['M'])
  assert.ok(!('belle' in merged))
  assert.deepEqual(combine(merged, { nami: rows }, 'test'), merged)
  assert.throws(() => combine(merged, { nami: rows }, 'next'))
  assert.throws(() => combine(merged, { nami: rows.map((r) => ({ ...r, faceDetected: true })) }, 'test'))

  // Incremental merge: preserve r12b slots 01..13 while adding r13a slots 14..18
  const prevR12b = makeRows(allCards.slice(0, 13), 'r12b')
  const deltaR13a = makeRows(allCards.slice(13), 'r13a')
  const incMerged = combine({ nami: prevR12b, yor: ['Y'], miyabi: ['M'] }, { nami: deltaR13a }, 'r13a')
  assert.equal(incMerged.nami.length, 18)
  assert.deepEqual(incMerged.nami.slice(0, 13), prevR12b)
  assert.deepEqual(incMerged.nami.slice(13), deltaR13a)
  // Mutating an existing r13a slot is rejected
  assert.throws(() =>
    combine(incMerged, { nami: deltaR13a.map((r) => ({ ...r, faceDetected: true })) }, 'r13a'),
  )
})
