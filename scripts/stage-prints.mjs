import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { edition, prompt, spec, sourceDigest } from './plan-prints.mjs'

const base = 'assets-local'
const archive = base + '/edition12'
const raw = base + '/edition12-raw'
const qa = base + '/edition12-qa'
const catalog = 'src/lib/parallax-cards/presets/sevenPacksCatalog.ts'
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

export function validatePack(c, rows, version) {
  const expected = spec(c).cards
  if (rows.length !== expected.length) throw Error(c.id + ' needs all approved prints')
  for (const [i, row] of rows.entries()) {
    const card = expected[i]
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
}

function inspect(c, version) {
  const dir = archive + '/' + c.id
  const rows = json(dir + '/pack_manifest.json')
  validatePack(c, rows, version)
  const proof = rows.map((r) => {
    const receipt = qa + '/' + c.id + '/qa_card_' + r.slot + '_' + version + '.json'
    const source = raw + '/' + c.id + '/V3-' + r.slot + '.png'
    const words = read(base + '/edition12-prompts/' + c.id + '/' + r.slot + '.txt').trim()
    if (words !== prompt(c, Number(r.slot) - 1)) throw Error(source + ' prompt has changed since production')
    return [hash(readFileSync(source)), hash(words), hash(read(receipt))]
  })
  return {
    rows,
    proof: {
      version,
      slots: rows.map((row) => row.slot),
      source: sourceDigest(c),
      digest: hash(JSON.stringify(proof)),
      originals: proof.map((p) => p[0]),
    },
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
  execFileSync(
    'python3',
    [
      'scripts/process_shadowbox_v3.py',
      '--spec',
      ...ids.map((id) => base + '/specs/' + id + '.json'),
      '--raw-root',
      raw,
      '--out-root',
      archive,
      '--qa-root',
      qa,
      '--version-tag',
      version,
      '--verify',
    ],
    { stdio: 'inherit' },
  )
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
        current.version !== existing?.version)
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
  const manifest = {}
  for (const [c, { rows }] of checked) {
    if (original.has(c.id)) {
      ts = replaceDeck(ts, c.id, read(archive + '/' + c.id + '/catalog_snippet.ts'))
    }
    manifest[c.id] = rows
  }
  const dir = base + '/print12'
  mkdirSync(dir, { recursive: true })
  writeFileSync(dir + '/delta.json', JSON.stringify(manifest) + '\n')
  writeFileSync(catalog, ts)
  const textures = checked.reduce((n, [, { rows }]) => n + rows.length * channels.length, 0)
  console.log(
    ids.length +
      ' packs verified. Upload ' +
      textures +
      ' textures before merging delta.json into the remote manifest.',
  )
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) main(process.argv.slice(2))
