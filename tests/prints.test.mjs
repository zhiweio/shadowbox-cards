import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildDesigns,
  compareSlot,
  designs,
  findDesign,
  formatSlot,
  subjects,
  edition,
  roster,
  deferred,
  prompt,
  promptFromDesign,
  spec,
  plan,
} from '../scripts/plan-prints.mjs'
import { styles } from '../production/styles.mjs'
import { replaceDeck, validatePack } from '../scripts/stage-prints.mjs'
import { PARALLAX_PACK_CATALOG as catalog } from '../src/lib/parallax-cards/presets/sevenPacksCatalog.ts'
import { cardKey } from '../src/lib/collection.ts'

test('female roster has stable subjects, twelve distinct prints and no duplicate prompts or numbers', () => {
  assert.equal(subjects.filter((s) => s.collection === '原神').length, 26)
  assert.equal(subjects.filter((s) => s.collection === '绝区零').length, 15)
  assert.equal(subjects.length, 43)
  const codes = new Set(),
    words = new Set(),
    titles = new Set(),
    english = new Set()
  const posterPackIds = new Set([
    'gi-yelan', 'gi-lauma', 'gi-raiden-shogun', 'yor', 'nami', 'gi-yae-miko',
    'gi-mavuika', 'gi-clorinde', 'evelyn', 'janedoe', 'zhuyuan', 'zzz-yanagi',
  ])
  for (const subject of subjects) {
    assert.equal(subject.category, 'adult')
    const cards = designs(subject)
    const size =
      subject.id === 'yor'
        ? 101
        : edition.includes(subject)
          ? (posterPackIds.has(subject.id) ? 19 : 18)
          : 12
    assert.equal(cards.length, size, subject.id)
    assert.equal(new Set(cards.map((card) => card.titleCn)).size, size)
    assert.equal(new Set(cards.map((card) => card.medium)).size, size)
    assert.equal(cards.slice(0, 12).filter((card) => card.rarity === 'CHASE').length, 4)
    for (const [i, c] of cards.entries()) {
      titles.add(c.titleCn)
      english.add(c.titleEn.toUpperCase())
      assert.equal(c.slot, String(i + 1).padStart(2, '0'))
      codes.add(subject.prefix + c.slot)
      const text = prompt(subject, c.slot)
      assert.ok(text.length > 1000)
      assert.doesNotMatch(text, /undefined|\[insert|<fill/i)
      words.add(text)
    }
  }
  const totalDesigns = subjects.reduce((sum, s) => sum + designs(s).length, 0)
  assert.equal(totalDesigns, subjects.length * styles.length + 32 + 206 + 12)
  assert.equal(codes.size, totalDesigns)
  assert.equal(words.size, totalDesigns)
  assert.equal(titles.size, totalDesigns)
  assert.equal(english.size, totalDesigns)
})

test('deferred and excluded names are registered only, never planned or staged', () => {
  assert.equal(roster.length, 144)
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
  assert.ok(!catalog.shizuka)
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

test('the cutoff keeps unstarted subjects out, preserves slot IDs and classifies swimsuits via explicit metadata', () => {
  assert.equal(edition.length, 26)
  assert.equal(edition.filter((c) => c.collection === '原神').length, 15)
  const cards = edition.flatMap((c) => spec(c).cards)
  assert.equal(cards.length, 551)
  assert.equal(cards.filter((c) => c.slot === '13').length, 26)
  for (const c of edition) {
    const pack = spec(c).cards
    const swimSlots = designs(c)
      .filter((d) => d.category === 'swim')
      .map((d) => d.slot)
    assert.match(prompt(c, '13'), /two-piece string bikini/i)
    assert.equal(findDesign(c, '13').category, 'swim')
    if (c.id === 'yor') {
      assert.equal(pack.length, 101)
      assert.deepEqual(swimSlots, ['13', '40', '41', '42', '43', '44'])
      assert.equal(pack.at(-1)?.slot, '101')
      assert.equal(pack.at(-1)?.code, 'YC-101-EX')
    } else {
      assert.deepEqual(swimSlots, ['13', '14', '15', '16', '17', '18'])
    }
    assert.equal(pack.find((card) => card.slot === '13')?.code, c.prefix + '-13-EX')
    assert.equal(new Set(pack.map((card) => card.slot)).size, pack.length)
  }
  const chasca = spec(edition.find((c) => c.id === 'gi-chasca')).cards
  assert.deepEqual(
    chasca.map((c) => c.slot),
    ['01', '02', '03', '04', '05', '06', '13', '14', '15', '16', '17', '18'],
  )
})

test('slot mapping uses stable numeric slot keys across 13, 40, 99, 100, middle gaps, and old card 01', () => {
  const yor = edition.find((c) => c.id === 'yor')
  // Reject positional numeric index passed to prompt()
  assert.throws(() => prompt(yor, 0), /canonical slot string/)
  assert.throws(() => prompt(yor, 12), /canonical slot string/)
  assert.equal(formatSlot(1), '01')
  assert.equal(formatSlot('13'), '13')
  assert.equal(formatSlot(100), '100')
  assert.deepEqual(['100', '13', '99', '40', '01'].sort(compareSlot), ['01', '13', '40', '99', '100'])

  // Build synthetic designs with slots 01..12, 13 (swim), 40 (swim), middle gap (missing 41..98), 99, 100
  const baseDir = Object.fromEntries(
    Array.from({ length: 12 }, (_, idx) => {
      const s = String(idx + 1).padStart(2, '0')
      return [s, ['基础标题' + s, 'Base Title ' + s, String(idx + 1).padStart(2, '0'), 'A'.repeat(110)]]
    }),
  )
  const extra = {
    100: { titleCn: '终刻荆棘', titleEn: 'The Thorn at Last Light', medium: 'Custom Oil 100', category: 'editorial' },
    40: { titleCn: '漆红浪雕', titleEn: 'The Vermilion Wave', medium: 'Custom Lacquer 40', category: 'swim' },
    13: { titleCn: '珊瑚红假日', titleEn: 'The Coral Key', medium: 'Custom Film 13', category: 'swim' },
    99: { titleCn: '红窗画幅', titleEn: 'A Panel of Red Light', medium: 'Custom Paint 99', category: 'editorial' },
  }
  const fakePrompts = {
    13: 'PROMPT_FOR_SLOT_13_SWIM',
    40: 'PROMPT_FOR_SLOT_40_SWIM',
    99: 'PROMPT_FOR_SLOT_99_EDITORIAL',
    100: 'PROMPT_FOR_SLOT_100_EDITORIAL',
  }
  const built = buildDesigns(yor, baseDir, extra, (slot) => slot in fakePrompts)
  const bySlot = new Map(built.map((d) => [d.slot, d]))

  // Display order is numeric (not lexicographic where "100" would precede "13")
  assert.deepEqual(
    built.slice(12).map((d) => d.slot),
    ['13', '40', '99', '100'],
  )
  // Explicit swim metadata covers both 13 and 40, while 99 and 100 are editorial and 01 is base
  assert.equal(bySlot.get('01').category, 'base')
  assert.equal(bySlot.get('13').category, 'swim')
  assert.equal(bySlot.get('40').category, 'swim')
  assert.equal(bySlot.get('99').category, 'editorial')
  assert.equal(bySlot.get('100').category, 'editorial')
  assert.equal(bySlot.get('40').rarity, 'CHASE')
  assert.equal(bySlot.get('100').rarity, 'CHASE')

  // Stable slot-key prompt resolution works even with a middle gap (missing 14..39 and 41..98)
  for (const slot of ['13', '40', '99', '100']) {
    const resolved = promptFromDesign(yor, bySlot.get(slot), (s) => fakePrompts[s] ?? null)
    assert.equal(resolved, fakePrompts[slot])
  }

  // Old card 01 retains its stable original collectionKey and deep-link identity
  const yor01 = catalog.yor.cards.find((c) => c.number === 1)
  assert.ok(yor01)
  assert.equal(yor01.code, 'YC-01')
  assert.equal(cardKey(yor01), '/assets/v3-shadowbox/yor/card_01_full.webp')

  // replaceDeck preserves card 01 collectionKey alongside 3-digit card 100
  const before =
    'export const YOR_ELEVEN_DECK: ParallaxCardItem[] = [\n' +
    '  {\n    number: 1,\n    collectionKey: "/assets/v3-shadowbox/yor/card_01_full.webp",\n    coverImageSrc: "/assets/v3-shadowbox/yor/card_01_r12b_full.webp",\n  },\n];' +
    '\n  "yor": {\n    group: \'character\',\n    subtitle: "old",\n  },'
  const after =
    'export const YOR_ELEVEN_DECK: ParallaxCardItem[] = [\n' +
    '  {\n    number: 1,\n    coverImageSrc: "/assets/v3-shadowbox/yor/card_01_r12b_full.webp",\n  },\n' +
    '  {\n    number: 100,\n    coverImageSrc: "/assets/v3-shadowbox/yor/card_100_r13a_full.webp",\n  },\n];'
  const replaced = replaceDeck(before, 'yor', after)
  assert.match(replaced, /number: 1,\n    collectionKey: "\/assets\/v3-shadowbox\/yor\/card_01_full\.webp",/)
  assert.match(replaced, /number: 100,/)
})

test('poster category defaults to CHASE, editorial-light typography, 1.55 depth, and supports per-entry overrides', () => {
  const yelan = edition.find((c) => c.id === 'gi-yelan')
  const baseDir = Object.fromEntries(
    Array.from({ length: 12 }, (_, idx) => {
      const s = String(idx + 1).padStart(2, '0')
      return [s, ['基础标题' + s, 'Base Title ' + s, String(idx + 1).padStart(2, '0'), 'A'.repeat(110)]]
    }),
  )
  const extra = {
    19: {
      titleCn: '星轨手记',
      titleEn: 'Celestial Diary',
      medium: 'Editorial astronomical poster',
      category: 'poster',
      styleIndex: 8,
      foilFinish: 'starlight',
      fxProfile: 'star-prism',
      accentSecondary: '#5cd6f5',
    },
    20: {
      titleCn: '植物档案',
      titleEn: 'Botanical Archive',
      medium: 'Editorial botanical herbarium plate',
      category: 'poster',
      styleIndex: 2,
      typographyTheme: 'dark',
      parallaxDepth: 1.75,
    },
  }
  const built = buildDesigns(yelan, baseDir, extra, (slot) => slot === '19' || slot === '20')
  const bySlot = new Map(built.map((d) => [d.slot, d]))
  const p19 = bySlot.get('19')
  const p20 = bySlot.get('20')
  assert.equal(p19.category, 'poster')
  assert.equal(p19.rarity, 'CHASE')
  assert.equal(p19.foil, 'starlight')
  assert.equal(p19.fx, 'star-prism')
  assert.equal(p19.accent, '#5cd6f5')
  assert.equal(p19.typographyTheme, 'editorial-light')
  assert.equal(p19.parallaxDepth, 1.55)

  assert.equal(p20.category, 'poster')
  assert.equal(p20.rarity, 'CHASE')
  assert.equal(p20.foil, styles[2].foil)
  assert.equal(p20.fx, styles[2].fx)
  assert.equal(p20.accent, styles[2].accent)
  assert.equal(p20.typographyTheme, 'dark')
  assert.equal(p20.parallaxDepth, 1.75)

  assert.equal(bySlot.get('01').typographyTheme, undefined)
  assert.equal(bySlot.get('01').parallaxDepth, undefined)
})
