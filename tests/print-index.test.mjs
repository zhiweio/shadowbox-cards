import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { compareSlot, edition, findDesign, plan, sourceDigest, spec, subjects } from '../scripts/plan-prints.mjs'
import { slotVersion } from '../scripts/stage-prints.mjs'
import { cardKey } from '../src/lib/collection.ts'
import { PARALLAX_PACK_CATALOG as catalog } from '../src/lib/parallax-cards/presets/sevenPacksCatalog.ts'
import { CHARACTER_PACKS, UNIQUE_MASTER_CARDS, filterMasterCards } from '../src/lib/parallax-cards/presets/packRegistry.ts'

const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const { editions } = read('src/lib/printIndex.json')

test('every published plate has an approved source, framing and distinct original', () => {
  const reviewed = readdirSync('production/reviews')
    .filter((s) => s.endsWith('.json'))
    .sort()
  assert.deepEqual(reviewed, edition.map((c) => c.id + '.json').sort())
  assert.deepEqual(
    editions.map((c) => c.id),
    edition.map((c) => c.id),
  )
  const seen = new Set()
  for (const c of edition) {
    const index = editions.find((row) => row.id === c.id)
    const proof = read('production/reviews/' + c.id + '.json')
    const cards = spec(c).cards
    const slots = cards.map((card) => card.slot)
    const artwork = slots.map((slot) => findDesign(c, slot))
    assert.equal(proof.source, sourceDigest(c), c.id)
    assert.match(proof.digest, /^[a-f0-9]{64}$/)
    assert.equal(proof.version, index.version)
    assert.deepEqual(proof.slots, slots)
    assert.deepEqual(index.slots, slots)
    assert.equal(index.prefix, c.prefix)
    assert.equal(index.name, c.cn)
    for (const [field, key] of Object.entries({
      titles: 'titleCn',
      titlesEn: 'titleEn',
      media: 'medium',
      rarities: 'rarity',
    })) {
      assert.deepEqual(
        index[field],
        artwork.map((card) => card[key]),
        c.id + ' ' + field,
      )
    }
    assert.deepEqual(Object.keys(read('production/frames/' + c.id + '.json')).sort(compareSlot), slots)
    assert.equal(proof.originals.length, cards.length)
    for (const [i, card] of cards.entries()) {
      assert.ok(card.closeupCrop?.span > 0 && card.replaceFore && card.foreContours.length, card.code)
      const digest = proof.originals[i]
      assert.match(digest, /^[a-f0-9]{64}$/)
      assert.ok(!seen.has(digest), 'Repeated source for ' + card.code)
      seen.add(digest)
    }
  }
  const expectedEditionTotal = edition.reduce((n, c) => n + spec(c).cards.length, 0)
  assert.equal(seen.size, expectedEditionTotal)
  const suspended = subjects.filter((c) => !edition.includes(c))
  assert.equal(suspended.length, 17)
  for (const c of suspended) assert.throws(() => plan([c.id]), /Unknown or excluded/)
})

test('all 26 gallery packs use the seven reviewed layers and keep earlier collection identities', () => {
  const reprints = ['nami', 'yor', 'janedoe', 'evelyn', 'zhuyuan', 'trigger']
  const previousV2 = new Set([
    'yor/04',
    'yor/05',
    'yor/06',
    'janedoe/05',
    'evelyn/06',
    'zhuyuan/04',
    'zhuyuan/05',
  ])
  const channels = {
    cover: 'full',
    background: 'far',
    midground: 'mid',
    foreground: 'near',
    extremeForeground: 'fore',
    lineart: 'lineart',
    typography: 'text',
  }
  for (const c of edition) {
    const pack = catalog[c.id]
    const cards = spec(c).cards
    const index = editions.find((e) => e.id === c.id)
    assert.equal(pack.cards.length, cards.length)
    for (const [i, card] of pack.cards.entries()) {
      const { slot, code, rarity } = cards[i]
      assert.equal(card.number, Number(slot))
      assert.equal(card.code, code)
      assert.equal(card.rarity, rarity)
      assert.equal(card.parallaxDepth, card.category === 'poster' ? 1.55 : 2.25, card.code)
      assert.equal(card.foregroundFit, 'exact', card.code)
      assert.ok(card.foilFinish && card.fxProfile, card.code)
      assert.ok(card.closeupCrop?.span > 0, card.code)
      assert.ok(card.palette.foilWeight > 0, card.code)
      const base = '/assets/v3-shadowbox/' + c.id + '/card_' + slot + '_'
      const ver = index.versions?.[i] ?? index.version
      for (const [field, name] of Object.entries(channels)) {
        assert.equal(card[field + 'ImageSrc'], base + ver + '_' + name + '.webp')
      }
      if (reprints.includes(c.id) && card.number <= 6) {
        assert.equal(cardKey(card), base + (previousV2.has(c.id + '/' + slot) ? 'v2_' : '') + 'full.webp')
      }
    }
  }
  assert.equal(catalog.yor.cards[catalog.yor.theme.coverCardIndex].number, 16)
  for (const pack of Object.values(catalog)) {
    assert.ok(pack.cards[pack.theme.coverCardIndex], pack.id)
    assert.ok(pack.theme.sealBadge && pack.theme.hankoChar && pack.theme.cnSeriesLabel, pack.id)
    assert.ok(pack.theme.accentRose && pack.theme.slabSeriesLabel && pack.theme.defaultRipVfx, pack.id)
    assert.equal(new Set(pack.cards.map(cardKey)).size, pack.cards.length)
    for (const index of pack.theme.coverEditions) assert.ok(pack.cards[index], pack.id)
  }
})

test('gallery, search, packs and vault have all active 3D interactive cards and explicit swim anthology', () => {
  const expectedTotal = edition.reduce((n, c) => n + spec(c).cards.length, 0) + 6
  const expectedGenshin = edition
    .filter((c) => c.collection === '原神')
    .reduce((n, c) => n + spec(c).cards.length, 0)
  assert.equal(CHARACTER_PACKS.length, 27)
  assert.equal(UNIQUE_MASTER_CARDS.length, expectedTotal)
  assert.equal(expectedTotal, 557)
  assert.equal(new Set(UNIQUE_MASTER_CARDS.map(({ card }) => cardKey(card))).size, expectedTotal)
  assert.equal(catalog.yor.cards.length, 101)
  assert.equal(catalog.yor.cards.at(-1).number, 101)
  assert.equal(catalog.yor.cards.at(-1).code, 'YC-101-EX')
  assert.equal(filterMasterCards('原神', 'ALL').length, expectedGenshin)
  assert.equal(filterMasterCards('夜兰', 'ALL').length, 19)
  assert.equal(filterMasterCards('星见雅', 'ALL').length, 6)
  assert.equal(catalog.poster.cards.length, 12)
  assert.ok(catalog.poster.cards.every((card) => card.category === 'poster'))
  assert.ok(catalog.poster.cards.every((card) => card.parallaxDepth === 1.55))
  assert.ok(catalog.poster.cards.every((card) => card.coverImageSrc.endsWith('_r14a_full.webp')))
  assert.equal(catalog.swim.cards.length, 26 * 6)
  assert.ok(catalog.swim.cards.every((card) => card.category === 'swim'))
  // Verify Yor 40-44 and all 25 other expanded characters' 14-18 are in the swim anthology
  const swimCodes = new Set(catalog.swim.cards.map((card) => card.code))
  for (const n of [13, 40, 41, 42, 43, 44]) {
    assert.ok(swimCodes.has('YC-' + String(n).padStart(2, '0') + '-EX'), 'Yor swim ' + n)
  }
  for (const c of edition) {
    if (c.id === 'yor') continue
    for (const n of [13, 14, 15, 16, 17, 18]) {
      assert.ok(swimCodes.has(c.prefix + '-' + String(n).padStart(2, '0') + '-EX'), c.id + ' swim ' + n)
    }
  }
  assert.ok(!catalog.belle)
  assert.ok(!catalog.shizuka)
  assert.ok(!catalog['latest-duo'])
  for (const pack of Object.values(catalog)) for (const card of pack.cards) {
    assert.match(card.coverImageSrc, /(_r12b_full|_r13a_full|_r14a_full|\/miyabi\/card_0[1-6](_v2)?_full)\.webp$/)
    assert.equal(card.parallaxDepth, card.category === 'poster' ? 1.55 : 2.25, card.code)
    assert.ok(card.foilFinish && card.closeupCrop && card.palette.foilWeight > 0, card.code)
  }
})
