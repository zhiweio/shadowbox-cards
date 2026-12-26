import { writeFileSync, readFileSync, existsSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { edition, findDesign, spec, sourceDigest } from './plan-prints.mjs'
import { slotVersion } from './stage-prints.mjs'

const editions = []
for (const c of edition) {
  const receipt = 'production/reviews/' + c.id + '.json'
  if (!existsSync(receipt)) continue
  const proof = JSON.parse(readFileSync(receipt, 'utf8'))
  const { version, originals, slots, source } = proof
  const cards = spec(c).cards
  if (
    source !== sourceDigest(c) ||
    !isDeepStrictEqual(
      slots,
      cards.map((r) => r.slot),
    ) ||
    originals.length !== slots.length ||
    !/^[a-z0-9]+$/.test(version)
  )
    throw Error('Renew review: ' + receipt)
  const rows = slots.map((slot) => findDesign(c, slot))
  const versions = slots.map((slot) => {
    const v = slotVersion(proof, slot)
    if (!v || !/^[a-z0-9]+$/.test(v)) throw Error('Invalid slot version in ' + receipt + '/' + slot)
    return v
  })
  editions.push({
    id: c.id,
    name: c.cn,
    en: c.en,
    collection: c.collection,
    prefix: c.prefix,
    version,
    versions,
    slots,
    categories: rows.map((row) => row.category),
    titles: rows.map((row) => row.titleCn),
    titlesEn: rows.map((row) => row.titleEn),
    media: rows.map((row) => row.medium),
    rarities: rows.map((row) => row.rarity),
  })
}
if (editions.length === 0) throw Error('No approved prints')
writeFileSync('src/lib/printIndex.json', JSON.stringify({ editions }, null, 2) + '\n')
console.log(
  editions.length + ' editions, ' + editions.reduce((sum, c) => sum + c.slots.length, 0) + ' prints',
)
