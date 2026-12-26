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

export function combine(previous, delta, version) {
  if (!previous?.yor?.length || !previous?.miyabi?.length || !Object.keys(delta).length)
    throw Error('Incomplete source manifest')
  const merged = { ...previous }
  delete merged.belle
  for (const [id, rows] of Object.entries(delta)) {
    const subject = edition.find((c) => c.id === id)
    if (!subject) throw Error('Unknown pack ' + id)
    const expectedCount = spec(subject).cards.length
    const isFullReplacement = rows.length === expectedCount
    validatePack(subject, rows, version, { partial: !isFullReplacement })

    const prevRows = Array.isArray(previous[id]) ? previous[id] : []
    const prevBySlot = new Map(prevRows.filter((row) => row?.slot).map((row) => [row.slot, row]))
    for (const row of rows) {
      const existing = prevBySlot.get(row.slot)
      if (existing?.fullSrc?.includes('_' + version + '_') && !isDeepStrictEqual(existing, row)) {
        throw Error('Use a new immutable version for ' + id + '/' + row.slot)
      }
    }

    if (isFullReplacement) {
      if (
        prevRows.some((row) => row?.fullSrc?.includes('_' + version + '_')) &&
        !isDeepStrictEqual(prevRows, rows)
      ) {
        throw Error('Use a new immutable version for ' + id)
      }
      merged[id] = rows
    } else {
      const bySlot = new Map(prevBySlot)
      for (const row of rows) bySlot.set(row.slot, row)
      const combined = [...bySlot.values()].sort((a, b) => compareSlot(a.slot, b.slot))
      const versionsBySlot = Object.fromEntries(combined.map((r) => [r.slot, extractRowVersion(r)]))
      validatePack(subject, combined, versionsBySlot)
      merged[id] = combined
    }
  }
  return merged
}

export function cardIdUnion(previous, delta) {
  const ids = new Set()
  for (const [packId, rows] of Object.entries(previous ?? {})) {
    if (packId === 'belle' || !Array.isArray(rows)) continue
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
  const merged = combine(previous, delta, version)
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
  write('sync.json', { name, env, token })
  console.log(name, Object.keys(delta).length + ' packs', files(delta).length + ' textures')
}

async function upload(mode, delta) {
  const { name, env, token } = read(base + 'sync.json')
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
  if (
    digest(data) !== env.MANIFEST_DIGEST ||
    !isDeepStrictEqual(combine(current, delta, env.VERSION), JSON.parse(data))
  )
    throw Error('Remote manifest or local plan changed')
  const receipt = name + '-transfer.json'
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
  const proof = unchanged ? { retained: files(delta).length } : read(base + receipt)
  if (!unchanged && (proof.files !== files(delta).length || proof.manifest !== digest(data)))
    throw Error('Upload unfinished')
  if (!isDeepStrictEqual(current, JSON.parse(data))) {
    if (!etag || !/^"[0-9a-f-]+"$/.test(etag)) throw Error('Missing strong manifest ETag')
    if (!isDeepStrictEqual(current, read(base + name + '-previous.json')))
      throw Error('Remote changed. Rebuild the manifest.')
    await put(key, data, { 'Content-Type': 'application/json', 'If-Match': etag })
  }
  if (digest(Buffer.from(await (await get()).arrayBuffer())) !== digest(data))
    throw Error('Manifest readback failed')
  console.log('Manifest confirmed', proof)
}

async function audit(delta) {
  const health = await (await send(site + '/api/health')).json()
  if (health.status !== 'ok' || !health.r2Ready) throw Error('Unhealthy worker')
  const manifest = await (await send(site + '/api/manifest')).json()
  checkEdition(manifest, delta)
  const direct = await (await send(site + '/assets/' + key)).json()
  if (!isDeepStrictEqual(manifest, direct)) throw Error('Manifest URLs disagree')
  const checked = await transfer(delta, async (path, data) => {
    const res = await send(site + '/assets/' + path)
    if (
      !res.headers.get('cache-control')?.includes('immutable') ||
      res.headers.get('content-type') !== 'image/webp' ||
      digest(Buffer.from(await res.arrayBuffer())) !== digest(data)
    )
      throw Error('Live asset mismatch: ' + path)
  })
  write('online-audit.json', { checked, health, packs: Object.keys(delta), at: new Date().toISOString() })
  console.log(checked)
}

async function main([mode, version]) {
  const delta = read(base + 'delta.json')
  if (mode === 'prepare' && /^[a-z0-9]+$/.test(version ?? '')) return prepare(delta, version)
  if (mode === 'upload' || mode === 'merge') return upload(mode, delta)
  if (mode === 'audit') return audit(delta)
  throw Error('Usage: node scripts/publish-prints.mjs prepare VERSION | upload | merge | audit')
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) await main(process.argv.slice(2))
