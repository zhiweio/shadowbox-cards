import { createHash, randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compareSlot, edition, spec } from './plan-prints.mjs'
import { extractRowVersion, validatePack } from './stage-prints.mjs'

const base = 'assets-local/print12/'
const site = 'https://cards.zhiweio.me'
const key = 'v3-shadowbox/manifest.json'
const channels = ['full', 'far', 'mid', 'near', 'fore', 'lineart', 'text']
const digest = (data) => createHash('sha256').update(data).digest('hex')
const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
const write = (file, data) => writeFileSync(base + file, JSON.stringify(data) + '\n', { mode: 0o600 })
const userAgent = 'Shadowbox-Cards/13 (production verification)'

export function parseUpgradeSlots(raw = process.env.SHADOWBOX_UPGRADE_SLOTS) {
  if (!raw) return null
  const slots = new Set()
  for (const part of String(raw).split(',')) {
    const token = part.trim()
    if (!token) continue
    if (!/^[a-z][a-z0-9-]*:(?:0[1-9]|[1-9][0-9]|[1-9][0-9]{2})$/.test(token)) {
      throw Error('Invalid SHADOWBOX_UPGRADE_SLOTS entry: ' + JSON.stringify(token))
    }
    slots.add(token)
  }
  return slots.size ? slots : null
}

export function combine(
  previous,
  delta,
  version,
  { allowReversion = false, allowReversionSlots = null } = {},
) {
  if (!previous?.yor?.length || !previous?.miyabi?.length || !Object.keys(delta).length)
    throw Error('Incomplete source manifest')
  const allowedSlots =
    allowReversionSlots instanceof Set
      ? allowReversionSlots
      : Array.isArray(allowReversionSlots)
        ? new Set(allowReversionSlots)
        : null
  const merged = { ...previous }
  delete merged.belle
  delete merged.shizuka
  for (const [id, rows] of Object.entries(delta)) {
    const subject = edition.find((c) => c.id === id)
    if (!subject) throw Error('Unknown pack ' + id)
    // Always validate and merge strictly by (packId, slot) — never whole-pack replace.
    validatePack(subject, rows, version, { partial: true })

    const prevRows = Array.isArray(previous[id]) ? previous[id] : []
    const bySlot = new Map(prevRows.filter((row) => row?.slot).map((row) => [row.slot, row]))
    for (const row of rows) {
      const existing = bySlot.get(row.slot)
      if (existing) {
        if (isDeepStrictEqual(existing, row)) continue
        const existingVersion = extractRowVersion(existing)
        if (existingVersion === version) {
          throw Error('Use a new immutable version for ' + id + '/' + row.slot)
        }
        const canReversion = allowReversion || Boolean(allowedSlots?.has(id + ':' + row.slot))
        if (existingVersion && !canReversion) {
          throw Error(
            'Refusing to re-version preserved slot ' +
              id +
              '/' +
              row.slot +
              ' (' +
              existingVersion +
              ' -> ' +
              version +
              ')',
          )
        }
      }
      bySlot.set(row.slot, row)
    }

    const combined = [...bySlot.values()].sort((a, b) => compareSlot(a.slot, b.slot))
    const versionsBySlot = Object.fromEntries(combined.map((r) => [r.slot, extractRowVersion(r)]))
    validatePack(subject, combined, versionsBySlot)
    merged[id] = combined
  }
  return merged
}

export function cardIdUnion(previous, delta) {
  const ids = new Set()
  for (const [packId, rows] of Object.entries(previous ?? {})) {
    if (packId === 'belle' || packId === 'shizuka' || !Array.isArray(rows)) continue
    for (const row of rows) if (row?.slot) ids.add(packId + ':' + row.slot)
  }
  for (const [packId, rows] of Object.entries(delta ?? {})) {
    for (const row of rows) ids.add(packId + ':' + row.slot)
  }
  return ids
}

function checkEdition(manifest, delta, previous) {
  const expectedPacks = [...edition.map((c) => c.id), 'miyabi'].sort()
  if (!isDeepStrictEqual(Object.keys(manifest).sort(), expectedPacks) || manifest.miyabi?.length !== 6) {
    throw Error('Expected the reviewed edition and Miyabi only')
  }
  for (const c of edition) {
    const rows = manifest[c.id]
    const versionsBySlot = Object.fromEntries(rows.map((r) => [r.slot, extractRowVersion(r)]))
    validatePack(c, rows, versionsBySlot)
  }
  for (const [id, rows] of Object.entries(delta)) {
    const bySlot = new Map((manifest[id] ?? []).map((r) => [r.slot, r]))
    for (const row of rows) {
      if (!isDeepStrictEqual(bySlot.get(row.slot), row)) {
        throw Error('Delta row missing or mismatched in manifest: ' + id + '/' + row.slot)
      }
    }
  }
  if (previous) {
    const manifestIds = new Set(
      Object.entries(manifest).flatMap(([packId, rows]) => rows.map((r) => packId + ':' + r.slot)),
    )
    const expectedUnion = cardIdUnion(previous, delta)
    if (!isDeepStrictEqual([...manifestIds].sort(), [...expectedUnion].sort())) {
      throw Error(
        'Manifest card union mismatch: got ' + manifestIds.size + ', expected ' + expectedUnion.size,
      )
    }
  }
  for (const [index, card] of manifest.miyabi.entries()) {
    const slot = String(index + 1).padStart(2, '0')
    const base = '/assets/v3-shadowbox/miyabi/card_' + slot + (slot === '04' ? '_v2_' : '_')
    for (const channel of channels) {
      if (card[channel + 'Src'] !== base + channel + '.webp') throw Error('Unexpected Miyabi layer ' + slot)
    }
  }
}

async function send(url, options = {}) {
  for (let n = 0; n < 5; n++) {
    let res
    try {
      res = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(60000),
        redirect: 'error',
        headers: { 'User-Agent': userAgent, ...options.headers },
      })
    } catch (error) {
      if (n === 4) throw error
    }
    if (res?.ok) return res
    if (res) {
      await res.body?.cancel()
      if ((res.status < 500 && res.status !== 429) || n === 4) throw Error(url + ' HTTP ' + res.status)
    }
    await delay(Math.max(1000 * 2 ** n, Number(res?.headers.get('retry-after') || 0) * 1000))
  }
}

function files(delta) {
  return Object.values(delta)
    .flat()
    .flatMap((row) =>
      channels.map((channel) => {
        const path = row[channel + 'Src'].slice('/assets/'.length)
        return { path, file: 'assets-local/edition12/' + path.slice('v3-shadowbox/'.length) }
      }),
    )
}

async function transfer(delta, task) {
  const list = files(delta)
  let cursor = 0,
    finished = 0,
    bytes = 0,
    failed = false
  async function run() {
    while (cursor < list.length && !failed) {
      const { path, file } = list[cursor++]
      try {
        const data = readFileSync(file)
        if (data.toString('ascii', 0, 4) !== 'RIFF' || data.toString('ascii', 8, 12) !== 'WEBP')
          throw Error(file)
        await task(path, data)
        bytes += data.length
        if (++finished % 84 === 0) console.log(finished + '/' + list.length + ' files')
      } catch (error) {
        failed = true
        throw error
      }
    }
  }
  await Promise.all(Array.from({ length: 6 }, run))
  return { files: finished, bytes }
}

async function prepare(delta, version) {
  const previous = await (await send(site + '/api/manifest')).json()
  const allowReversionSlots = parseUpgradeSlots()
  const merged = combine(previous, delta, version, { allowReversionSlots })
  checkEdition(merged, delta, previous)
  const token = 'Bearer ' + randomBytes(32).toString('base64url')
  const name = 'shadowbox-r2-sync-' + randomBytes(6).toString('hex')
  const env = {
    SLOTS: JSON.stringify(
      Object.fromEntries(Object.entries(delta).map(([id, rows]) => [id, rows.map((r) => r.slot)])),
    ),
    VERSION: version,
    TOKEN_DIGEST: digest(token),
    EXPIRES: String(Date.now() + 2 * 60 * 60 * 1000),
    MANIFEST_DIGEST: digest(JSON.stringify(merged) + '\n'),
  }
  const old = base + 'sync.json'
  if (existsSync(old) && Number(read(old).env.EXPIRES) > Date.now())
    throw Error('A sync session is still open. Close it before preparing another.')
  write(name + '-previous.json', previous)
  write(name + '-manifest.json', merged)
  write('sync.json', {
    name,
    env,
    token,
    ...(allowReversionSlots ? { upgradeSlots: [...allowReversionSlots].sort() } : {}),
  })
  console.log(name, Object.keys(delta).length + ' packs', files(delta).length + ' textures')
}

async function verifyLayerAccessible(path, expectedSha256 = null) {
  const res = await send(site + '/assets/' + path)
  const buf = Buffer.from(await res.arrayBuffer())
  if (
    !res.headers.get('cache-control')?.includes('immutable') ||
    res.headers.get('content-type') !== 'image/webp' ||
    buf.length < 16 ||
    buf.toString('ascii', 0, 4) !== 'RIFF' ||
    buf.toString('ascii', 8, 12) !== 'WEBP'
  ) {
    throw Error('Live asset header/format mismatch: ' + path)
  }
  if (expectedSha256 && digest(buf) !== expectedSha256) {
    throw Error('Live asset checksum mismatch: ' + path)
  }
  return { path, bytes: buf.length, sha256: digest(buf) }
}

async function verifyPreservedAndTargetCards(manifest, targetSlotsByPack = {}) {
  const checks = []
  const mustCheck = [
    ['yor', '01'],
    ['nami', '13'],
    ['miyabi', '01'],
    ['miyabi', '04'],
  ]
  for (const [packId, slot] of mustCheck) {
    const row = (manifest[packId] ?? []).find((r) => r.slot === slot)
    if (!row) continue
    for (const channel of channels) {
      checks.push({ path: row[channel + 'Src'].slice('/assets/'.length), localFile: null })
    }
  }
  for (const [packId, slots] of Object.entries(targetSlotsByPack)) {
    for (const slot of slots) {
      const row = (manifest[packId] ?? []).find((r) => r.slot === slot)
      if (!row) continue
      for (const channel of channels) {
        const path = row[channel + 'Src'].slice('/assets/'.length)
        checks.push({ path, localFile: 'assets-local/edition12/' + path.slice('v3-shadowbox/'.length) })
      }
    }
  }
  const results = []
  for (const item of checks) {
    const expectedSha = item.localFile ? digest(readFileSync(item.localFile)) : null
    results.push(await verifyLayerAccessible(item.path, expectedSha))
  }
  return results
}

async function probe(delta) {
  const { name, env } = read(base + 'sync.json')
  if (!/^shadowbox-r2-sync-[0-9a-f]{12}$/.test(name) || Date.now() >= Number(env.EXPIRES))
    throw Error('Invalid or expired sync session')
  const plannedBytes = readFileSync(base + name + '-manifest.json')
  if (digest(plannedBytes) !== env.MANIFEST_DIGEST) throw Error('Planned manifest digest mismatch')
  const planned = JSON.parse(plannedBytes.toString('utf8'))
  const receipt = read(base + name + '-transfer.json')
  if (receipt.files !== files(delta).length || receipt.manifest !== digest(plannedBytes))
    throw Error('Upload objects before probing live Worker accessibility')

  // Prove under the live Worker + static index that BOTH preserved old 7-layer paths
  // (e.g. yor/01 r12b, nami/13, miyabi) AND new 7-layer paths (e.g. yor/40, yor/100 +
  // first new slot of every updated pack) return 200 image/webp BEFORE switching public manifest.
  const targets = {}
  for (const [packId, rows] of Object.entries(delta)) {
    const picked = new Set([rows[0].slot, rows.at(-1).slot])
    for (const s of ['40', '41', '100']) if (rows.some((r) => r.slot === s)) picked.add(s)
    targets[packId] = [...picked].sort(compareSlot)
  }
  const verified = await verifyPreservedAndTargetCards(planned, targets)
  write(name + '-probe.json', {
    manifest: digest(plannedBytes),
    checkedLayers: verified.length,
    at: new Date().toISOString(),
  })
  console.log('Pre-switch live Worker probe passed:', verified.length, 'layers verified (old + new)')
}

export function assertReadyToMerge({ unchanged, transferReceipt, probeReceipt, expectedFiles, expectedManifestDigest }) {
  if (unchanged) return
  if (!transferReceipt || transferReceipt.files !== expectedFiles || transferReceipt.manifest !== expectedManifestDigest) {
    throw Error('Upload unfinished: upload and verify all new WebP objects first')
  }
  if (!probeReceipt || !probeReceipt.checkedLayers || probeReceipt.manifest !== expectedManifestDigest) {
    throw Error('Live Worker probe required before switching public manifest (run: publish-prints.mjs probe)')
  }
}

async function upload(mode, delta) {
  const { name, env, token, upgradeSlots } = read(base + 'sync.json')
  if (!/^shadowbox-r2-sync-[0-9a-f]{12}$/.test(name) || Date.now() >= Number(env.EXPIRES))
    throw Error('Invalid or expired sync session')
  const endpoint = 'https://' + name + '.zhiweio.workers.dev/'
  const headers = { Authorization: token }
  // Edge compression can weaken the R2 ETag. If-Match requires its strong form.
  const get = () => send(endpoint + key, { headers: { ...headers, 'Accept-Encoding': 'identity' } })
  const before = await get()
  const etag = before.headers.get('etag')
  const current = await before.json()
  const data = readFileSync(base + name + '-manifest.json')
  const allowReversionSlots =
    parseUpgradeSlots() ?? (Array.isArray(upgradeSlots) && upgradeSlots.length ? new Set(upgradeSlots) : null)
  if (
    digest(data) !== env.MANIFEST_DIGEST ||
    !isDeepStrictEqual(combine(current, delta, env.VERSION, { allowReversionSlots }), JSON.parse(data))
  )
    throw Error('Remote manifest or local plan changed')
  const receipt = name + '-transfer.json'
  const probeFile = name + '-probe.json'
  const put = async (path, bytes, extra) => {
    const hash = digest(bytes)
    const result = await (
      await send(endpoint + path, {
        method: 'PUT',
        headers: {
          ...headers,
          'X-Content-SHA256': hash,
          ...extra,
        },
        body: bytes,
      })
    ).json()
    if (result.sha256 !== hash || result.size !== bytes.length) throw Error('Checksum mismatch for ' + path)
  }
  if (mode === 'upload') {
    const checked = await transfer(delta, (path, bytes) => put(path, bytes, { 'Content-Type': 'image/webp' }))
    write(receipt, { ...checked, manifest: digest(data) })
    console.log(checked)
    return
  }
  const unchanged = Object.entries(delta).every(([id, rows]) => {
    const bySlot = new Map((current[id] ?? []).map((r) => [r.slot, r]))
    return rows.every((r) => isDeepStrictEqual(bySlot.get(r.slot), r))
  })
  const transferReceipt = unchanged ? { retained: files(delta).length } : existsSync(base + receipt) ? read(base + receipt) : null
  const probeReceipt = unchanged ? { retained: true } : existsSync(base + probeFile) ? read(base + probeFile) : null
  assertReadyToMerge({
    unchanged,
    transferReceipt,
    probeReceipt,
    expectedFiles: files(delta).length,
    expectedManifestDigest: digest(data),
  })
  if (!isDeepStrictEqual(current, JSON.parse(data))) {
    if (!etag || !/^"[0-9a-f-]+"$/.test(etag)) throw Error('Missing strong manifest ETag')
    if (!isDeepStrictEqual(current, read(base + name + '-previous.json')))
      throw Error('Remote changed. Rebuild the manifest.')
    await put(key, data, { 'Content-Type': 'application/json', 'If-Match': etag })
  }
  if (digest(Buffer.from(await (await get()).arrayBuffer())) !== digest(data))
    throw Error('Manifest readback failed')
  console.log('Manifest confirmed', { transfer: transferReceipt, probe: probeReceipt })
}

async function audit(delta) {
  const health = await (await send(site + '/api/health')).json()
  if (health.status !== 'ok' || !health.r2Ready) throw Error('Unhealthy worker')
  const manifest = await (await send(site + '/api/manifest')).json()
  checkEdition(manifest, delta)
  const direct = await (await send(site + '/assets/' + key)).json()
  if (!isDeepStrictEqual(manifest, direct)) throw Error('Manifest URLs disagree')
  // Verify preserved old cards (incl. yor/01 all 7 r12b layers, nami/13, miyabi/01, miyabi/04)
  const preserved = await verifyPreservedAndTargetCards(manifest)
  // Verify all 1,442 new WebPs
  const checked = await transfer(delta, async (path, data) => {
    await verifyLayerAccessible(path, digest(data))
  })
  write('online-audit.json', {
    checked,
    preservedLayers: preserved.length,
    health,
    packs: Object.keys(delta),
    at: new Date().toISOString(),
  })
  console.log({ ...checked, preservedLayers: preserved.length })
}

async function verifyLive(expectedManifestPath) {
  const health = await (await send(site + '/api/health')).json()
  if (health.status !== 'ok' || !health.r2Ready) throw Error('Unhealthy worker')
  const res = await send(site + '/api/manifest', { headers: { 'Accept-Encoding': 'identity' } })
  const etag = res.headers.get('etag')
  const manifestBytes = Buffer.from(await res.arrayBuffer())
  const manifest = JSON.parse(manifestBytes.toString('utf8'))
  if (expectedManifestPath) {
    const expected = JSON.parse(readFileSync(expectedManifestPath, 'utf8'))
    if (!isDeepStrictEqual(manifest, expected)) throw Error('Live manifest differs from ' + expectedManifestPath)
  }
  const targets = {}
  if (manifest.yor?.some((r) => r.slot === '40')) targets.yor = ['40', '41', '100'].filter((s) => manifest.yor.some((r) => r.slot === s))
  const verified = await verifyPreservedAndTargetCards(manifest, targets)
  console.log({
    status: 'ok',
    etag,
    manifestBytes: manifestBytes.length,
    manifestSha256: digest(manifestBytes),
    totalCards: Object.values(manifest).reduce((n, rows) => n + rows.length, 0),
    verifiedImageLayers: verified.length,
  })
}

async function main([mode, arg]) {
  if (mode === 'verify-live') return verifyLive(arg)
  const delta = read(base + 'delta.json')
  if (mode === 'prepare' && /^[a-z0-9]+$/.test(arg ?? '')) return prepare(delta, arg)
  if (mode === 'probe') return probe(delta)
  if (mode === 'upload' || mode === 'merge') return upload(mode, delta)
  if (mode === 'audit') return audit(delta)
  throw Error(
    'Usage: node scripts/publish-prints.mjs prepare VERSION | upload | probe | merge | audit | verify-live [MANIFEST]',
  )
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) await main(process.argv.slice(2))
