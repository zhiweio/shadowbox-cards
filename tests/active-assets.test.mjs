import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { runnerImport } from 'vite'
import { planUploads } from '../scripts/upload-r2.mjs'
import {
  CARD_CHANNELS,
  activeCardPaths,
  activeCardVersion,
  isActiveLayer,
  layerPathsFor,
} from '../src/lib/activeAssets.ts'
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
    'belle/card_01_near.webp', 'shizuka/card_01_r12b_full.webp', 'shizuka/card_13_r12b_full.webp',
    'gi-yae-miko/card_18_r13a_full.webp', 'zhuyuan/card_13_r12b_full.webp',
    'yor/card_01_v2_fore.webp', 'yor/card_01_full.webp?rev=12',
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

test('same Worker, static index and manifest serve all 7 old Yor 01 paths plus new Yor 40 and 100 paths', async t => {
  const cache = new Map()
  const previous = globalThis.caches
  globalThis.caches = {
    default: {
      match: async req => cache.get(req.url)?.clone(),
      put: async (req, res) => cache.set(req.url, res),
    },
  }
  t.after(() => {
    if (previous === undefined) delete globalThis.caches
    else globalThis.caches = previous
  })

  // Confirm per-(role, slot) versioning in static index
  assert.equal(activeCardVersion('yor', '01'), 'r12b')
  assert.equal(activeCardVersion('yor', '40'), 'r13a')
  assert.equal(activeCardVersion('yor', '100'), 'r13a')

  const yor01Paths = activeCardPaths('yor', '01')
  const yor40Paths = activeCardPaths('yor', '40')
  const yor100Paths = activeCardPaths('yor', '100')
  assert.deepEqual(yor01Paths, layerPathsFor('yor', '01', 'r12b'))
  assert.deepEqual(yor40Paths, layerPathsFor('yor', '40', 'r13a'))
  assert.deepEqual(yor100Paths, layerPathsFor('yor', '100', 'r13a'))
  assert.equal(yor01Paths.length, 7)
  assert.equal(yor40Paths.length, 7)
  assert.equal(yor100Paths.length, 7)

  // Construct unified manifest rows with exact 7-channel paths for Yor 01 (r12b), 40 (r13a), 100 (r13a)
  const makeManifestRow = (slot, paths) =>
    Object.fromEntries([
      ['packId', 'yor'],
      ['slot', slot],
      ...CARD_CHANNELS.map((ch, i) => [ch + 'Src', paths[i]]),
    ])
  const manifestPayload = JSON.stringify({
    yor: [
      makeManifestRow('01', yor01Paths),
      makeManifestRow('40', yor40Paths),
      makeManifestRow('100', yor100Paths),
    ],
  })

  const r2Objects = new Map([['v3-shadowbox/manifest.json', manifestPayload]])
  for (const pathname of [...yor01Paths, ...yor40Paths, ...yor100Paths]) {
    r2Objects.set(pathname.slice('/assets/'.length), 'RIFFxxxxWEBP-' + pathname)
  }
  const env = {
    CARD_ASSETS: {
      head: async key =>
        r2Objects.has(key)
          ? { httpEtag: '"etag-' + key + '"', size: r2Objects.get(key).length }
          : null,
      get: async key =>
        r2Objects.has(key)
          ? { httpEtag: '"etag-' + key + '"', size: r2Objects.get(key).length, body: r2Objects.get(key) }
          : null,
    },
  }

  // Read unified manifest from the SAME Worker and fetch all 21 layer URLs declared by it
  const manifestRes = await worker.fetch(request('/api/manifest'), env, { waitUntil() {} })
  assert.equal(manifestRes.status, 200)
  const liveManifest = await manifestRes.json()
  assert.equal(liveManifest.yor.length, 3)

  for (const row of liveManifest.yor) {
    for (const ch of CARD_CHANNELS) {
      const layerUrl = row[ch + 'Src']
      assert.ok(isActiveLayer(layerUrl), 'static index must allow ' + layerUrl)
      const res = await worker.fetch(request(layerUrl), env, { waitUntil() {} })
      assert.equal(res.status, 200, layerUrl)
      assert.equal(res.headers.get('content-type'), 'image/webp', layerUrl)
      assert.match(res.headers.get('cache-control'), /immutable/, layerUrl)
      assert.equal(await res.text(), 'RIFFxxxxWEBP-' + layerUrl)
    }
  }

  // Wrong version combinations must be rejected (404 no-store) by the SAME Worker
  for (const badPath of [
    ...layerPathsFor('yor', '01', 'r13a'),
    ...layerPathsFor('yor', '40', 'r12b'),
    ...layerPathsFor('yor', '100', 'r12b'),
  ]) {
    assert.equal(isActiveLayer(badPath), false, badPath)
    const res = await worker.fetch(request(badPath), env, { waitUntil() {} })
    assert.equal(res.status, 404, badPath)
    assert.equal(res.headers.get('cache-control'), 'no-store', badPath)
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
