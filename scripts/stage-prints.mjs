import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compareSlot, edition, prompt, spec, sourceDigest } from './plan-prints.mjs'

const base = 'assets-local'
const archive = base + '/edition12'
const raw = base + '/edition12-raw'
const qa = base + '/edition12-qa'
const catalog = 'src/lib/parallax-cards/presets/sevenPacksCatalog.ts'
const packMetaFile = 'src/lib/parallax-cards/presets/printPackMeta.json'
const reviews = 'production/reviews'
const channels = ['full', 'far', 'mid', 'near', 'fore', 'lineart', 'text']
const read = (file) => readFileSync(file, 'utf8')
const json = (path) => JSON.parse(read(path))
const hash = (content) => createHash('sha256').update(content).digest('hex')
const original = new Set(['nami', 'shizuka', 'yor', 'trigger', 'evelyn', 'janedoe', 'zhuyuan'])
const item = (id) => {
  const c = edition.find((c) => c.id === id)
  if (!c) throw Error('Unknown subject ' + id)
  return c
}

export function extractRowVersion(row) {
  const m = row?.fullSrc?.match(/^\/assets\/v3-shadowbox\/[a-z0-9-]+\/card_(?:[0-9]{2,3})_([a-z0-9]+)_full\.webp$/)
  return m?.[1] ?? null
}

export function slotVersion(proof, slot) {
  return proof?.versions?.[slot] ?? proof?.version
}

export function validatePack(c, rows, versionOrMap, { partial = false } = {}) {
  const expected = spec(c).cards
  const expectedBySlot = new Map(expected.map((card) => [card.slot, card]))
  if (!Array.isArray(rows) || !rows.length) throw Error(c.id + ' has no print rows')
  if (!partial && rows.length !== expected.length) throw Error(c.id + ' needs all approved prints')
  const seen = new Set()
  let prevSlotNum = 0
  for (const row of rows) {
    const card = expectedBySlot.get(row.slot)
    if (!card) throw Error(c.id + '/' + row.slot + ' is not an approved slot')
    if (seen.has(row.slot)) throw Error(c.id + '/' + row.slot + ' duplicate slot')
    seen.add(row.slot)
    const slotNum = Number(row.slot)
    if (slotNum <= prevSlotNum) throw Error(c.id + '/' + row.slot + ' slots out of numeric order')
    prevSlotNum = slotNum
    const version = typeof versionOrMap === 'string' ? versionOrMap : versionOrMap?.[row.slot]
    if (!version || !/^[a-z0-9]+$/.test(version)) throw Error(c.id + '/' + card.slot + ' missing valid version')
    const path = '/assets/v3-shadowbox/' + c.id + '/card_' + card.slot + '_' + version + '_'
    if (
      row.packId !== c.id ||
      [
        'code',
        'slot',
        'titleCn',
        'titleEn',
        'rarity',
        'subtitle',
        'fxProfile',
        'foilFinish',
        'accent',
        'accentSecondary',
      ].some((field) => row[field] !== card[field])
    ) {
      throw Error(c.id + '/' + card.slot + ' does not match its specification')
    }
    if (channels.some((channel) => row[channel + 'Src'] !== path + channel + '.webp')) {
      throw Error(c.id + '/' + card.slot + ' inconsistent layer path')
    }
    if (
      ![row.closeupCrop?.cx, row.closeupCrop?.cy, row.closeupCrop?.span, row.coverage?.hero].every(
        (n) => n > 0 && n < 1,
      )
    ) {
      throw Error(c.id + '/' + card.slot + ' invalid crop or empty silhouette')
    }
  }
  if (!partial && seen.size !== expected.length) throw Error(c.id + ' needs all approved prints')
}

function inspect(c, targetVersion) {
  const dir = archive + '/' + c.id
  const rows = json(dir + '/pack_manifest.json')
  const receiptFile = reviews + '/' + c.id + '.json'
  const previousProof = existsSync(receiptFile) ? json(receiptFile) : null
  const prevOriginalsBySlot = new Map(
    (previousProof?.slots ?? []).map((slot, i) => [slot, previousProof.originals?.[i]]),
  )

  const versionsBySlot = {}
  for (const row of rows) {
    const ver = extractRowVersion(row)
    if (!ver) throw Error(c.id + '/' + row.slot + ' missing version in fullSrc')
    if (ver !== targetVersion) {
      const prevVer = slotVersion(previousProof, row.slot)
      if (!prevVer || prevVer !== ver) {
        throw Error(c.id + '/' + row.slot + ' unexpected version ' + ver + ' (expected ' + targetVersion + ')')
      }
    }
    versionsBySlot[row.slot] = ver
  }
  validatePack(c, rows, versionsBySlot)

  const proof = rows.map((r) => {
    const ver = versionsBySlot[r.slot]
    const receiptPath = qa + '/' + c.id + '/qa_card_' + r.slot + '_' + ver + '.json'
    const receiptText = read(receiptPath)
    const source = raw + '/' + c.id + '/V3-' + r.slot + '.png'
    const sourceHash = hash(readFileSync(source))
    const words = read(base + '/edition12-prompts/' + c.id + '/' + r.slot + '.txt').trim()
    if (words !== prompt(c, r.slot)) throw Error(source + ' prompt has changed since production')
    if (ver !== targetVersion) {
      // Verify preserved earlier-version WebPs and QA strip still match their recorded hashes.
      const prevHash = prevOriginalsBySlot.get(r.slot)
      if (prevHash && prevHash !== sourceHash)
        throw Error(c.id + '/' + r.slot + ' preserved original hash changed')
      const receiptObj = JSON.parse(receiptText)
      for (const [filename, expectedDigest] of Object.entries(receiptObj.files ?? {})) {
        const filePath = filename.startsWith('qa_') ? qa + '/' + c.id + '/' + filename : dir + '/' + filename
        if (!existsSync(filePath) || hash(readFileSync(filePath)) !== expectedDigest) {
          throw Error(c.id + '/' + r.slot + ' preserved file mismatch: ' + filename)
        }
      }
    }
    return [sourceHash, hash(words), hash(receiptText)]
  })

  const uniqueVersions = new Set(Object.values(versionsBySlot))
  const reviewProof = {
    version: targetVersion,
    ...(uniqueVersions.size > 1 ? { versions: versionsBySlot } : {}),
    slots: rows.map((row) => row.slot),
    source: sourceDigest(c),
    digest: hash(JSON.stringify(proof)),
    originals: proof.map((p) => p[0]),
  }
  return {
    rows,
    targetRows: rows.filter((r) => versionsBySlot[r.slot] === targetVersion),
    versionsBySlot,
    proof: reviewProof,
  }
}

export function replaceDeck(source, id, generated) {
  if (!original.has(id)) throw Error('Not a replacement deck: ' + id)
  const key = id.toUpperCase() + '_ELEVEN_DECK'
  const start = 'export const ' + key + ': ParallaxCardItem[] = ['
  const index = source.indexOf(start)
  const stop = source.indexOf('\n];', index)
  if (index < 0 || stop < index || !generated.includes(start)) throw Error('Missing deck ' + id)
  const previous = source.slice(index, stop)
  const identities = new Map()
  for (const block of previous.split('\n  {').slice(1)) {
    const slot = block.match(/number: (\d+),/)?.[1]
    const url = block.match(/collectionKey: "([^"]+)"/)?.[1] ?? block.match(/coverImageSrc: "([^"]+)"/)?.[1]
    if (!slot || !url) throw Error('Missing collection identity in ' + id)
    identities.set(slot, url)
  }
  const replacement = generated
    .slice(generated.indexOf(start))
    .trim()
    .replace(/    number: (\d+),/g, (line, n) => {
      const url = identities.get(n)
      return url && !generated.includes('coverImageSrc: "' + url + '"')
        ? line + '\n    collectionKey: "' + url + '",'
        : line
    })
  const updated = source.slice(0, index) + replacement + source.slice(stop + 3)
  const keyStart = updated.indexOf('  "' + id + '": {')
  const sub = updated.indexOf('    subtitle: ', keyStart)
  const end = updated.indexOf('\n', sub)
  if (keyStart < 0 || sub < 0 || end < 0 || !updated.slice(keyStart, sub).includes("group: 'character'"))
    throw Error('Missing pack ' + id)
  const cards = spec(item(id)).cards
  const preview = [cards[0], cards[4], cards.at(-1)].map((card) => card.titleCn).join('、')
  return (
    updated.slice(0, sub) +
    '    subtitle: ' +
    JSON.stringify(preview + '等 ' + cards.length + ' 幅作品') +
    ',' +
    updated.slice(end)
  )
}

function updatePackMeta(packMeta, id, rows) {
  const entry = packMeta[id]
  if (!entry) return
  const cards = {}
  for (const row of [...rows].sort((a, b) => compareSlot(a.slot, b.slot))) {
    const sp = row.sampledPalette
    cards[row.slot] = {
      fx: row.fxProfile,
      foil: row.foilFinish,
      crop: [row.closeupCrop.cx, row.closeupCrop.cy, row.closeupCrop.span],
      pal: [sp.bgTop, sp.bgMid, sp.bgBottom, row.accent, row.accentSecondary, sp.ink],
    }
  }
  entry.cards = cards
}

function main(args) {
  const [mode, version, ...ids] = args
  if (
    !['review', 'stage'].includes(mode) ||
    !/^[a-z0-9]+$/.test(version) ||
    !ids.length ||
    new Set(ids).size !== ids.length
  ) {
    throw Error('Usage: node scripts/stage-prints.mjs review|stage VERSION PACK [PACK ...]')
  }
  const selected = ids.map(item)
  for (const c of selected) {
    const rows = json(archive + '/' + c.id + '/pack_manifest.json')
    const targetSlots = rows.filter((r) => extractRowVersion(r) === version).map((r) => r.slot)
    if (!targetSlots.length) throw Error(c.id + ' has no slots rendered with version ' + version)
    const verifyArgs = [
      'scripts/process_shadowbox_v3.py',
      '--spec',
      base + '/specs/' + c.id + '.json',
      '--raw-root',
      raw,
      '--out-root',
      archive,
      '--qa-root',
      qa,
      '--version-tag',
      version,
      '--verify',
    ]
    if (targetSlots.length < rows.length) verifyArgs.push('--only', targetSlots.join(','))
    execFileSync('python3', verifyArgs, { stdio: 'inherit' })
  }
  const checked = selected.map((c) => [c, inspect(c, version)])
  const originals = new Set()
  for (const c of edition) {
    const receipt = reviews + '/' + c.id + '.json'
    const current = checked.find(([entry]) => entry.id === c.id)?.[1].proof
    const existing = existsSync(receipt) ? json(receipt) : undefined
    if (
      current &&
      mode === 'stage' &&
      (current.digest !== existing?.digest ||
        current.source !== existing?.source ||
        current.version !== existing?.version ||
        JSON.stringify(current.versions ?? null) !== JSON.stringify(existing?.versions ?? null))
    )
      throw Error(c.id + ' still requires visual review')
    for (const h of (current ?? existing)?.originals ?? []) {
      if (originals.has(h)) throw Error('Duplicate original in ' + c.id)
      originals.add(h)
    }
  }
  if (mode === 'review') {
    mkdirSync(reviews, { recursive: true })
    for (const [c, { proof }] of checked)
      writeFileSync(reviews + '/' + c.id + '.json', JSON.stringify(proof, null, 2) + '\n')
    return
  }
  let ts = read(catalog)
  const packMeta = json(packMetaFile)
  const manifest = {}
  for (const [c, { rows, targetRows }] of checked) {
    if (original.has(c.id)) {
      ts = replaceDeck(ts, c.id, read(archive + '/' + c.id + '/catalog_snippet.ts'))
    } else {
      updatePackMeta(packMeta, c.id, rows)
    }
    manifest[c.id] = targetRows
  }
  const dir = base + '/print12'
  mkdirSync(dir, { recursive: true })
  writeFileSync(dir + '/delta.json', JSON.stringify(manifest) + '\n')
  writeFileSync(catalog, ts)
  writeFileSync(packMetaFile, JSON.stringify(packMeta, null, 2) + '\n')
  const cards = checked.reduce((n, [, { targetRows }]) => n + targetRows.length, 0)
  const textures = cards * channels.length
  console.log(
    ids.length +
      ' packs verified (' +
      cards +
      ' new/updated cards). Upload ' +
      textures +
      ' textures before merging delta.json into the remote manifest.',
  )
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) main(process.argv.slice(2))
