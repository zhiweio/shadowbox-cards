import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { compareSlot, edition, formatSlot } from './plan-prints.mjs'

const SOURCES = [
  'assets-local/dot-originals/2026-12-26/yor/all-100.json',
  'assets-local/dot-originals/2026-12-26/swim-v2/all-index.json',
]
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')
const cleanLabel = (text) => String(text).replace(/[\u200b\u200c\u200d\ufeff]/g, '').trim()

export function loadAndVerifyImport(sources = SOURCES) {
  const allowedRoles = new Set(edition.map((c) => c.id))
  const frozenRoles = new Set(['shizuka', 'miyabi'])
  const merged = new Map()

  for (const sourcePath of sources) {
    const rows = JSON.parse(readFileSync(sourcePath, 'utf8'))
    if (!Array.isArray(rows)) throw Error('Expected JSON array in ' + sourcePath)
    for (const row of rows) {
      if (row?.status !== 'ok') continue
      if (row.category !== 'editorial' && row.category !== 'swim') continue
      const role = row.role
      const slot = formatSlot(row.slot)
      if (!allowedRoles.has(role) || frozenRoles.has(role)) {
        throw Error('Disallowed or frozen role in import: ' + role + '/' + slot)
      }
      const key = role + ':' + slot
      if (merged.has(key)) {
        const prev = merged.get(key)
        for (const field of ['png', 'prompt', 'sha256', 'prompt_sha256', 'category', 'title', 'title_en', 'medium']) {
          if (prev[field] !== row[field]) {
            throw Error(
              'Conflict across indexes for ' + key + ' on ' + field + ': ' + JSON.stringify(prev[field]) + ' vs ' + JSON.stringify(row[field]),
            )
          }
        }
        prev.sources.push(sourcePath)
      } else {
        merged.set(key, { ...row, slot, sources: [sourcePath] })
      }
    }
  }

  // Load existing reviewed originals to guarantee zero duplicate artwork across batches
  const existingOriginals = new Map()
  for (const c of edition) {
    const revPath = 'production/reviews/' + c.id + '.json'
    if (!existsSync(revPath)) continue
    const rev = JSON.parse(readFileSync(revPath, 'utf8'))
    for (let i = 0; i < (rev.slots?.length ?? 0); i++) {
      existingOriginals.set(rev.originals[i], c.id + '/' + rev.slots[i])
    }
  }

  const seenPngHashes = new Map()
  const verified = []
  const ordered = [...merged.values()].sort(
    (a, b) => a.role.localeCompare(b.role) || compareSlot(a.slot, b.slot),
  )

  for (const entry of ordered) {
    const label = entry.role + '/' + entry.slot
    if (!entry.png || !existsSync(entry.png)) throw Error('Missing PNG for ' + label + ': ' + entry.png)
    if (!entry.prompt || !existsSync(entry.prompt)) throw Error('Missing prompt for ' + label + ': ' + entry.prompt)

    const pngBytes = readFileSync(entry.png)
    if (pngBytes.length < 8 || !pngBytes.subarray(0, 8).equals(PNG_MAGIC)) {
      throw Error('Invalid PNG header for ' + label)
    }
    const pngHash = sha256(pngBytes)
    if (pngHash !== entry.sha256) {
      throw Error('PNG SHA-256 mismatch for ' + label + ': got ' + pngHash + ', expected ' + entry.sha256)
    }
    if (seenPngHashes.has(pngHash)) {
      throw Error('Duplicate PNG within import: ' + label + ' duplicates ' + seenPngHashes.get(pngHash))
    }
    if (existingOriginals.has(pngHash)) {
      throw Error('PNG duplicates already-reviewed card: ' + label + ' matches ' + existingOriginals.get(pngHash))
    }
    seenPngHashes.set(pngHash, label)

    const promptBytes = readFileSync(entry.prompt)
    const promptHash = sha256(promptBytes)
    if (promptHash !== entry.prompt_sha256) {
      throw Error('Prompt SHA-256 mismatch for ' + label + ': got ' + promptHash + ', expected ' + entry.prompt_sha256)
    }
    const promptText = promptBytes.toString('utf8')
    if (promptText.trim().length < 1000) throw Error('Prompt unexpectedly short for ' + label)

    const titleCn = cleanLabel(entry.title)
    const titleEn = cleanLabel(entry.title_en)
    const medium = cleanLabel(entry.medium)
    if (!titleCn || !titleEn || !medium) throw Error('Missing title/medium for ' + label)

    verified.push({
      role: entry.role,
      slot: entry.slot,
      category: entry.category,
      titleCn,
      titleEn,
      medium,
      png: entry.png,
      prompt: entry.prompt,
      sha256: pngHash,
      promptSha256: promptHash,
      promptText,
      sources: entry.sources,
      ...(titleEn !== entry.title_en ? { rawTitleEn: entry.title_en } : {}),
    })
  }

  return verified
}

function main() {
  const verified = loadAndVerifyImport()
  const specialsPath = 'production/specials.json'
  const specials = JSON.parse(readFileSync(specialsPath, 'utf8'))

  let copiedPngs = 0
  let reusedPngs = 0
  let writtenPrompts = 0

  for (const item of verified) {
    const packSpecials = (specials[item.role] ??= {})
    const existing = packSpecials[item.slot]
    if (existing) {
      if (
        Array.isArray(existing) ||
        existing.provenance?.sha256 !== item.sha256 ||
        existing.provenance?.promptSha256 !== item.promptSha256
      ) {
        throw Error('Refusing to overwrite existing slot ' + item.role + '/' + item.slot)
      }
    }

    packSpecials[item.slot] = {
      titleCn: item.titleCn,
      titleEn: item.titleEn,
      medium: item.medium,
      category: item.category,
      provenance: {
        sources: item.sources,
        png: item.png,
        prompt: item.prompt,
        sha256: item.sha256,
        promptSha256: item.promptSha256,
        ...(item.rawTitleEn ? { rawTitleEn: item.rawTitleEn } : {}),
      },
    }

    // Write prompt to production/prompts/<role>/<slot>.txt
    const promptDir = 'production/prompts/' + item.role
    mkdirSync(promptDir, { recursive: true })
    const promptDest = promptDir + '/' + item.slot + '.txt'
    writeFileSync(promptDest, item.promptText)
    if (sha256(readFileSync(promptDest)) !== item.promptSha256) {
      throw Error('Prompt write verification failed for ' + item.role + '/' + item.slot)
    }
    writtenPrompts++

    // Copy PNG into assets-local/edition12-raw/<role>/V3-<slot>.png without altering originals
    const rawDir = 'assets-local/edition12-raw/' + item.role
    mkdirSync(rawDir, { recursive: true })
    const rawDest = rawDir + '/V3-' + item.slot + '.png'
    if (existsSync(rawDest)) {
      const existingHash = sha256(readFileSync(rawDest))
      if (existingHash !== item.sha256) {
        throw Error('Refusing to overwrite mismatched raw PNG at ' + rawDest)
      }
      reusedPngs++
    } else {
      copyFileSync(item.png, rawDest)
      if (sha256(readFileSync(rawDest)) !== item.sha256) {
        throw Error('Raw PNG copy verification failed at ' + rawDest)
      }
      copiedPngs++
    }
  }

  // Sort every pack's keys numerically for clean deterministic JSON output
  const sortedSpecials = {}
  for (const [role, entries] of Object.entries(specials)) {
    sortedSpecials[role] = Object.fromEntries(
      Object.entries(entries).sort(([a], [b]) => compareSlot(a, b)),
    )
  }
  writeFileSync(specialsPath, JSON.stringify(sortedSpecials, null, 2) + '\n')

  const editorialCount = verified.filter((x) => x.category === 'editorial').length
  const swimCount = verified.filter((x) => x.category === 'swim').length
  const roles = new Set(verified.map((x) => x.role))
  console.log(
    JSON.stringify(
      {
        imported: verified.length,
        editorial: editorialCount,
        swim: swimCount,
        roles: roles.size,
        copiedPngs,
        reusedPngs,
        writtenPrompts,
      },
      null,
      2,
    ),
  )
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) main()
