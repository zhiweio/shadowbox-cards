import { test } from 'node:test'
import assert from 'node:assert/strict'
import { designs, subjects, edition, roster, deferred, prompt, spec, plan } from '../scripts/plan-prints.mjs'
import { styles } from '../production/styles.mjs'
import { replaceDeck, validatePack } from '../scripts/stage-prints.mjs'
import { PARALLAX_PACK_CATALOG as catalog } from '../src/lib/parallax-cards/presets/sevenPacksCatalog.ts'
import { cardKey } from '../src/lib/collection.ts'

test('female roster has stable subjects, twelve distinct prints and no duplicate prompts or numbers', () => {
  assert.equal(subjects.filter((s) => s.collection === '原神').length, 26)
  assert.equal(subjects.filter((s) => s.collection === '绝区零').length, 15)
  assert.equal(subjects.length, 44)
  const codes = new Set(),
    words = new Set(),
    titles = new Set(),
    english = new Set()
  for (const subject of subjects) {
    assert.equal(subject.category, 'adult')
    const cards = designs(subject)
    const size = subject.id === 'yor' ? 19 : edition.includes(subject) ? 13 : 12
    assert.equal(cards.length, size)
    assert.equal(new Set(cards.map((card) => card.titleCn)).size, size)
    assert.equal(new Set(cards.map((card) => card.medium)).size, size)
    assert.equal(cards.slice(0, 12).filter((card) => card.rarity === 'CHASE').length, 4)
    for (const [i, c] of cards.entries()) {
      titles.add(c.titleCn)
      english.add(c.titleEn.toUpperCase())
      assert.equal(c.slot, String(i + 1).padStart(2, '0'))
      codes.add(subject.prefix + c.slot)
      const text = prompt(subject, i)
      assert.ok(text.length > 1000)
      assert.doesNotMatch(text, /undefined|\[insert|<fill/i)
      if (subject.id === 'shizuka') assert.match(text, /20|twenty/i)
      words.add(text)
    }
  }
  assert.equal(codes.size, subjects.length * styles.length + 33)
  assert.equal(words.size, subjects.length * styles.length + 33)
  assert.equal(titles.size, 561)
  assert.equal(english.size, 561)
})

test('deferred and excluded names are registered only, never planned or staged', () => {
  assert.equal(roster.length, 145)
  assert.equal(deferred.filter((c) => c.collection === '原神').length, 48)
  assert.equal(deferred.filter((c) => c.collection === '绝区零').length, 37)
  assert.equal(roster.filter((c) => c.category === 'exclude').length, 16)
  for (const subject of roster.filter((c) => c.category !== 'adult')) {
    assert.throws(() => designs(subject), /Outside print edition/)
    assert.throws(() => plan([subject.id]), /Unknown or excluded/)
    assert.throws(() => replaceDeck('', subject.id, ''), /Not a replacement/)
  }
  for (const id of ['belle', 'miyabi']) {
    assert.equal(
      deferred.some((c) => c.id === id),
      true,
    )
  }
  assert.ok(!catalog.belle)
  for (const card of catalog.miyabi.cards) assert.doesNotMatch(card.coverImageSrc, /_r12/)
})

test('staging refuses missing slots, mixed paths and duplicate identities', () => {
  const c = subjects[0]
  const rows = spec(c).cards.map((card) => {
    const row = {
      ...card,
      packId: c.id,
      closeupCrop: { cx: 0.5, cy: 0.3, span: 0.4 },
      coverage: { hero: 0.24 },
    }
    for (const channel of ['full', 'far', 'near', 'mid', 'fore', 'lineart', 'text']) {
      row[channel + 'Src'] =
        '/assets/v3-shadowbox/' + c.id + '/card_' + card.slot + '_test_' + channel + '.webp'
    }
    return row
  })
  validatePack(c, rows, 'test')
  assert.throws(() => validatePack(c, rows.slice(1), 'test'))
  assert.throws(() => validatePack(c, [rows[0], ...rows.slice(0, -1)], 'test'))
  rows[11].nearSrc = rows[0].nearSrc
  assert.throws(() => validatePack(c, rows, 'test'))
})

test('a new edition retains the original collection identity and can be staged repeatedly', () => {
  const a =
    'export const NAMI_ELEVEN_DECK: ParallaxCardItem[] = [\n  {\n    number: 1,\n    coverImageSrc: "old",\n  },\n];'
  const b = '\n  "nami": {\n    group: \'character\',\n    subtitle: "old",\n  },'
  const g = a.replace('"old"', '"new"')
  const current = replaceDeck(a + b, 'nami', g)
  assert.match(current, /collectionKey: "old"/)
  assert.equal(replaceDeck(current, 'nami', g), current)
  assert.equal(cardKey({ collectionKey: 'old', coverImageSrc: 'new' }), 'old')
  const master = new Map(
    Object.values(catalog)
      .filter((p) => p.group === 'character')
      .flatMap((p) => p.cards.map((card) => [card.coverImageSrc, cardKey(card)])),
  )
  for (const deck of Object.values(catalog)) {
    for (const card of deck.cards) assert.equal(cardKey(card), master.get(card.coverImageSrc))
  }
})

test('the cutoff keeps unstarted subjects out, preserves slot IDs and gives every active woman one swimsuit', () => {
  assert.equal(edition.length, 27)
  assert.equal(edition.filter((c) => c.collection === '原神').length, 15)
  const cards = edition.flatMap((c) => spec(c).cards)
  assert.equal(cards.filter((c) => c.slot === '13').length, 27)
  assert.equal(cards.filter((c) => Number(c.slot) > 13).length, 6)
  for (const c of edition) {
    const pack = spec(c).cards
    assert.match(prompt(c, 12), /two-piece string bikini/i)
    assert.equal(
      pack.some((card) => card.slot === '19'),
      c.id === 'yor',
    )
    assert.equal(pack.find((card) => card.slot === '13')?.code, c.prefix + '-13-EX')
    assert.equal(new Set(pack.map((card) => card.slot)).size, pack.length)
  }
  const chasca = spec(edition.find((c) => c.id === 'gi-chasca')).cards
  assert.deepEqual(
    chasca.map((c) => c.slot),
    ['01', '02', '03', '04', '05', '06', '13'],
  )
})
