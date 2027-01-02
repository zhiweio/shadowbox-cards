import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import { assertReadyToMerge, cardIdUnion, combine, parseUpgradeSlots } from '../scripts/publish-prints.mjs'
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

test('incremental slot merge preserves old paths, refuses whole-pack re-versioning, and enforces probe before manifest switch', () => {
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
  const prevR12b = makeRows(allCards.slice(0, 13), 'r12b')
  const deltaR13a = makeRows(allCards.slice(13), 'r13a')
  const previous = { nami: prevR12b, yor: ['Y'], miyabi: ['M'], belle: ['B'], shizuka: [{ slot: '01' }], other: ['O'] }

  // Incremental merge: preserve r12b slots 01..13 byte-for-byte while adding r13a slots 14..19
  const incMerged = combine(previous, { nami: deltaR13a }, 'r13a')
  assert.equal(incMerged.nami.length, allCards.length)
  assert.equal(previous.nami.length, 13)
  assert.deepEqual(incMerged.nami.slice(0, 13), prevR12b)
  assert.deepEqual(incMerged.nami.slice(13), deltaR13a)
  assert.deepEqual(incMerged.other, ['O'])
  assert.deepEqual(incMerged.miyabi, ['M'])
  assert.ok(!('belle' in incMerged))
  assert.ok(!('shizuka' in incMerged))
  const union = cardIdUnion(previous, { nami: deltaR13a })
  assert.ok(!union.has('belle:01'))
  assert.ok(!union.has('shizuka:01'))
  assert.ok(union.has('nami:01'))
  assert.ok(union.has('nami:18'))

  // Idempotent re-merge of exact same delta succeeds
  assert.deepEqual(combine(incMerged, { nami: deltaR13a }, 'r13a'), incMerged)

  // Refuses to re-version preserved r12b slots (no whole-pack replacement!)
  const wholePackReversion = makeRows(allCards, 'r13a')
  assert.throws(
    () => combine(previous, { nami: wholePackReversion }, 'r13a'),
    /Refusing to re-version preserved slot nami\/01/,
  )

  // Mutating an existing r13a slot is rejected
  assert.throws(
    () => combine(incMerged, { nami: deltaR13a.map((r) => ({ ...r, faceDetected: true })) }, 'r13a'),
    /Use a new immutable version/,
  )

  // Pre-switch gate: merge requires BOTH completed upload receipt AND live Worker probe receipt
  const digest = 'abc123'
  assert.throws(
    () =>
      assertReadyToMerge({
        unchanged: false,
        transferReceipt: null,
        probeReceipt: { manifest: digest, checkedLayers: 42 },
        expectedFiles: 1442,
        expectedManifestDigest: digest,
      }),
    /Upload unfinished/,
  )
  assert.throws(
    () =>
      assertReadyToMerge({
        unchanged: false,
        transferReceipt: { files: 1442, manifest: digest },
        probeReceipt: null,
        expectedFiles: 1442,
        expectedManifestDigest: digest,
      }),
    /Live Worker probe required/,
  )
  assert.throws(
    () =>
      assertReadyToMerge({
        unchanged: false,
        transferReceipt: { files: 1442, manifest: digest },
        probeReceipt: { manifest: 'stale-digest', checkedLayers: 42 },
        expectedFiles: 1442,
        expectedManifestDigest: digest,
      }),
    /Live Worker probe required/,
  )
  assert.doesNotThrow(() =>
    assertReadyToMerge({
      unchanged: false,
      transferReceipt: { files: 1442, manifest: digest },
      probeReceipt: { manifest: digest, checkedLayers: 42 },
      expectedFiles: 1442,
      expectedManifestDigest: digest,
    }),
  )
})

test('allowReversionSlots permits only listed packId:slot upgrades and rejects unlisted slots', () => {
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
  const previous = {
    nami: [...makeRows(allCards.slice(0, 13), 'r12b'), ...makeRows(allCards.slice(13), 'r13a')],
    yor: ['Y'],
    miyabi: ['M'],
  }

  const slot18Card = allCards.find((c) => c.slot === '18')
  const slot17Card = allCards.find((c) => c.slot === '17')
  const upgraded18 = makeRows([slot18Card], 'r14a')
  const upgraded17And18 = makeRows([slot17Card, slot18Card], 'r14a')

  // Without allowReversionSlots, upgrading slot 18 is refused
  assert.throws(
    () => combine(previous, { nami: upgraded18 }, 'r14a'),
    /Refusing to re-version preserved slot nami\/18/,
  )

  // With allowReversionSlots listing ONLY nami:18, slot 18 upgrades cleanly while all other slots remain intact
  const upgraded = combine(previous, { nami: upgraded18 }, 'r14a', {
    allowReversionSlots: new Set(['nami:18']),
  })
  assert.equal(upgraded.nami.length, allCards.length)
  assert.deepEqual(upgraded.nami.slice(0, 17), previous.nami.slice(0, 17))
  assert.deepEqual(upgraded.nami[17], upgraded18[0])
  assert.deepEqual(upgraded.nami.slice(18), previous.nami.slice(18))

  // Unlisted slot 17 is still rejected even when nami:18 is listed
  assert.throws(
    () =>
      combine(previous, { nami: upgraded17And18 }, 'r14a', {
        allowReversionSlots: new Set(['nami:18']),
      }),
    /Refusing to re-version preserved slot nami\/17/,
  )

  // Same-version mutation is still rejected even if listed in allowReversionSlots
  assert.throws(
    () =>
      combine(upgraded, { nami: [{ ...upgraded18[0], faceDetected: true }] }, 'r14a', {
        allowReversionSlots: new Set(['nami:18']),
      }),
    /Use a new immutable version for nami\/18/,
  )

  // Env parser handles valid comma-separated lists, empty values, and rejects malformed tokens
  assert.equal(parseUpgradeSlots(''), null)
  assert.equal(parseUpgradeSlots(undefined), null)
  assert.deepEqual(
    parseUpgradeSlots('gi-yae-miko:18, yor:101 , nami:07'),
    new Set(['gi-yae-miko:18', 'yor:101', 'nami:07']),
  )
  assert.throws(() => parseUpgradeSlots('gi-yae-miko'), /Invalid SHADOWBOX_UPGRADE_SLOTS entry/)
  assert.throws(() => parseUpgradeSlots('gi-yae-miko:00'), /Invalid SHADOWBOX_UPGRADE_SLOTS entry/)
})
