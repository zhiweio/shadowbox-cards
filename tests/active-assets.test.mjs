import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { runnerImport } from 'vite'
import { planUploads } from '../scripts/upload-r2.mjs'
import { isActiveLayer } from '../src/lib/activeAssets.ts'
import index from '../src/lib/printIndex.json' with { type: 'json' }

const prefix = '/assets/v3-shadowbox/'
const channels = ['full', 'far', 'mid', 'near', 'fore', 'lineart', 'text']
const worker = (await runnerImport('./worker/index.ts', { configFile: false, envFile: false })).module.default
const request = (path, method = 'GET') => new Request('https://cards.test' + path, { method })

test('only published slots, exact print versions and the six Miyabi originals are active', () => {
  for (const { id, slots, version, versions } of index.editions) {
    for (const [i, slot] of slots.entries()) {
      const ver = versions?.[i] ?? version
      const stem = prefix + id + '/card_' + slot + '_'
      for (const channel of channels) {
        assert.ok(isActiveLayer(stem + ver + '_' + channel + '.webp'))
        assert.ok(!isActiveLayer(stem + channel + '.webp'))
        if (ver !== 'r12b') assert.ok(!isActiveLayer(stem + 'r12b_' + channel + '.webp'))
      }
      assert.ok(!isActiveLayer(stem + ver + '_preview.webp'))
    }
  }
  for (const slot of ['01', '02', '03', '04', '05', '06']) {
    for (const channel of channels) {
      const stem = prefix + 'miyabi/card_' + slot + '_'
      assert.equal(isActiveLayer(stem + channel + '.webp'), slot !== '04')
      assert.equal(isActiveLayer(stem + 'v2_' + channel + '.webp'), slot === '04')
    }
  }
})

test('retired layers cannot hit the edge cache, R2 or the SPA fallback', async () => {
  for (const file of [
    'miyabi/card_04_full.webp', 'miyabi/card_07_full.webp', 'miyabi/card_03_far.png',
    'belle/card_01_near.webp', 'yor/card_01_v2_fore.webp', 'yor/card_01_full.webp?rev=12',
    'nami/card_01_r12a_text.webp', 'yor/pack_manifest.json', 'expansion_manifest.json',
    'yor/%63ard_01_full.webp', 'miyabi//card_03_full.webp',
  ]) {
    for (const method of ['GET', 'HEAD']) {
      const res = await worker.fetch(request(prefix + file, method), {}, {})
      assert.equal(res.status, 404, file)
      assert.equal(res.headers.get('cache-control'), 'no-store')
    }
  }
})

test('both manifest URLs go directly to R2 and override long-lived object metadata', async () => {
  const expected = 'v3-shadowbox/manifest.json'
  const read = async (key) => {
    assert.equal(key, expected)
    return { httpEtag: '"latest"', httpMetadata: { cacheControl: 'public, max-age=31536000, immutable' } }
  }
  const env = { CARD_ASSETS: { head: read, get: async (key) => ({ ...await read(key), body: '{}' }) } }
  for (const url of ['/api/manifest', prefix + 'manifest.json']) {
    for (const method of ['GET', 'HEAD']) {
      const response = await worker.fetch(request(url + '?t=1', method), env, {})
      assert.equal(response.status, 200)
      assert.equal(response.headers.get('etag'), '"latest"')
      assert.equal(response.headers.get('cache-control'), 'public, max-age=0, s-maxage=30, must-revalidate')
      assert.equal(await response.text(), method === 'GET' ? '{}' : '')
    }
  }
})

test('active images keep their exact R2 keys and immutable cache behavior', async t => {
  const files = new Map()
  const previous = globalThis.caches
  globalThis.caches = { default: {
    match: async req => files.get(req.url)?.clone(),
    put: async (req, res) => files.set(req.url, res),
  } }
  t.after(() => {
    if (previous === undefined) delete globalThis.caches
    else globalThis.caches = previous
  })
  const { id, slots, version, versions } = index.editions[0]
  const firstVer = versions?.[0] ?? version
  for (const path of ['miyabi/card_04_v2_near.webp', id + '/card_' + slots[0] + '_' + firstVer + '_full.webp']) {
    const read = async key => {
      assert.equal(key, 'v3-shadowbox/' + path)
      return { httpEtag: '"art"', body: 'art' }
    }
    const env = { CARD_ASSETS: { head: read, get: read } }
    for (const method of ['GET', 'HEAD']) {
      const art = await worker.fetch(request(prefix + path, method), env, { waitUntil() {} })
      assert.equal(art.headers.get('content-type'), 'image/webp')
      assert.match(art.headers.get('cache-control'), /immutable/)
      assert.equal(await art.text(), method === 'GET' ? 'art' : '')
    }
    const hit = await worker.fetch(request(prefix + path + '?x'), {}, {})
    assert.equal(hit.headers.get('x-edge-cache'), 'HIT')
  }
})

test('bulk uploads preflight the entire directory and never send retired layers or JSON', async t => {
  const root = await mkdtemp(join(tmpdir(), 'card-layers-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, 'miyabi'))
  await writeFile(join(root, 'miyabi', 'card_04_full.webp'), '')
  await writeFile(join(root, 'miyabi', 'pack_manifest.json'), '{}')
  await assert.rejects(planUploads(root), /No published/)
  const file = join(root, 'miyabi', 'card_04_v2_full.webp')
  await writeFile(file, '')
  assert.deepEqual(await planUploads(root), [{ file, key: 'v3-shadowbox/miyabi/card_04_v2_full.webp' }])
  await writeFile(join(root, 'manifest.json'), '{}')
  await assert.rejects(planUploads(root), /publish-prints/)
})
