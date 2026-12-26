import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { designs, edition, plan, sourceDigest, spec, subjects } from '../scripts/plan-prints.mjs'
import { cardKey } from '../src/lib/collection.ts'
import { PARALLAX_PACK_CATALOG as catalog } from '../src/lib/parallax-cards/presets/sevenPacksCatalog.ts'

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
    const artwork = slots.map((slot) => designs(c)[Number(slot) - 1])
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
    assert.deepEqual(Object.keys(read('production/frames/' + c.id + '.json')).sort(), slots)
    assert.equal(proof.originals.length, cards.length)
    for (const [i, card] of cards.entries()) {
      assert.ok(card.closeupCrop?.span > 0 && card.replaceFore && card.foreContours.length, card.code)
      const digest = proof.originals[i]
      assert.match(digest, /^[a-f0-9]{64}$/)
      assert.ok(!seen.has(digest), 'Repeated source for ' + card.code)
      seen.add(digest)
    }
  }
  assert.equal(seen.size, 346)
  const suspended = subjects.filter((c) => !edition.includes(c))
  assert.equal(suspended.length, 17)
  for (const c of suspended) assert.throws(() => plan([c.id]), /Unknown or excluded/)
})

test('the seven replacement packs preserve existing collections and use all seven reviewed layers', () => {
  const reprints = ['nami', 'shizuka', 'yor', 'janedoe', 'evelyn', 'zhuyuan', 'trigger']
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
    if (!reprints.includes(c.id)) {
      assert.equal(catalog[c.id], undefined)
      continue
    }
    const pack = catalog[c.id]
    const cards = spec(c).cards
    const index = editions.find((e) => e.id === c.id)
    assert.equal(pack.cards.length, cards.length)
    for (const [i, card] of pack.cards.entries()) {
      const { slot, code, rarity } = cards[i]
      assert.equal(card.number, Number(slot))
      assert.equal(card.code, code)
      assert.equal(card.rarity, rarity)
      const base = '/assets/v3-shadowbox/' + c.id + '/card_' + slot + '_'
      for (const [field, name] of Object.entries(channels)) {
        assert.equal(card[field + 'ImageSrc'], base + index.version + '_' + name + '.webp')
      }
      if (card.number <= (c.id === 'shizuka' ? 3 : 6)) {
        assert.equal(cardKey(card), base + (previousV2.has(c.id + '/' + slot) ? 'v2_' : '') + 'full.webp')
      }
    }
  }
  assert.equal(catalog.yor.cards[catalog.yor.theme.coverCardIndex].number, 16)
  for (const pack of Object.values(catalog)) {
    assert.ok(pack.cards[pack.theme.coverCardIndex], pack.id)
    assert.equal(new Set(pack.cards.map(cardKey)).size, pack.cards.length)
    for (const index of pack.theme.coverEditions) assert.ok(pack.cards[index], pack.id)
  }
})
