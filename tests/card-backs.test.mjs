import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  ALL_CARD_BACKS,
  ATELIER_CARD_BACKS,
  CARD_BACK_EDITIONS,
  COLLECTOR_RARE_CARD_BACKS,
  isCardBackId,
  resolveDefaultCardBack,
  resolveMatchBoardCardBack,
} from '../src/lib/parallax-cards/textures/cardBackEditions.ts';
import { getCardBackSvgUrl } from '../src/lib/parallax-cards/textures/cardBackArt.ts';
import {
  PARALLAX_PACK_CATALOG,
} from '../src/lib/parallax-cards/presets/sevenPacksCatalog.ts';
import { UNIQUE_MASTER_CARDS } from '../src/lib/parallax-cards/presets/packRegistry.ts';

const originalLocalStorage = globalThis.localStorage;
afterEach(() => {
  if (originalLocalStorage === undefined) delete globalThis.localStorage;
  else globalThis.localStorage = originalLocalStorage;
});

test('12 curated card backs split cleanly into 8 Atelier and 4 Collector Rare editions', () => {
  assert.equal(ATELIER_CARD_BACKS.length, 8);
  assert.equal(COLLECTOR_RARE_CARD_BACKS.length, 4);
  assert.equal(ALL_CARD_BACKS.length, 12);
  assert.equal(Object.keys(CARD_BACK_EDITIONS).length, 12);

  for (const ed of ATELIER_CARD_BACKS) {
    assert.equal(ed.tier, 'atelier');
    assert.equal(ed.shader.rareMode, 0);
    assert.equal(ed.rareBadge, undefined);
  }
  const rareModes = new Set();
  for (const ed of COLLECTOR_RARE_CARD_BACKS) {
    assert.equal(ed.tier, 'collector-rare');
    assert.ok(ed.rareBadge && ed.rareCode, ed.id);
    assert.ok(ed.shader.rareMode >= 1 && ed.shader.rareMode <= 4, ed.id);
    rareModes.add(ed.shader.rareMode);
  }
  assert.equal(rareModes.size, 4);
});

test('every card back produces a valid, flat-ink pure-vector SVG data URL', () => {
  const gradientPattern = /<(?:linear|radial)Gradient\b|(?:linear|radial|conic)-gradient\s*\(/i;
  for (const ed of ALL_CARD_BACKS) {
    const url = getCardBackSvgUrl(ed.id);
    assert.ok(url.startsWith('data:image/svg+xml,'), ed.id);
    const decoded = decodeURIComponent(url.slice('data:image/svg+xml,'.length));
    assert.ok(decoded.startsWith('<svg ') && decoded.endsWith('</svg>'), ed.id);
    assert.doesNotMatch(decoded, gradientPattern, ed.id);
    assert.equal(getCardBackSvgUrl(ed.id), url, 'cached URL should be referentially stable');
  }
});

test('all 352 unique cards resolve balanced defaults with Collector Rare reserved for CHASE', () => {
  const counts = new Map();
  for (const { card } of UNIQUE_MASTER_CARDS) {
    const edition = resolveDefaultCardBack(card);
    assert.ok(isCardBackId(edition.id));
    if (card.rarity === 'CHASE' || card.isChase) {
      assert.equal(edition.tier, 'collector-rare', card.code);
    } else {
      assert.equal(edition.tier, 'atelier', card.code);
    }
    counts.set(edition.id, (counts.get(edition.id) ?? 0) + 1);
  }
  // Every single one of the 12 designs should appear across the catalog
  for (const ed of ALL_CARD_BACKS) {
    assert.ok((counts.get(ed.id) ?? 0) > 0, `Expected ${ed.id} to appear in default assignments`);
  }

  // Shared artwork across theme pack and character pack resolves identically
  const celestialMiyabi = PARALLAX_PACK_CATALOG.celestial.cards[0];
  const miyabiCard = PARALLAX_PACK_CATALOG.miyabi.cards.find((c) => c.code === celestialMiyabi.code);
  assert.ok(miyabiCard);
  assert.equal(resolveDefaultCardBack(celestialMiyabi).id, resolveDefaultCardBack(miyabiCard).id);
});

test('match board resolver is deterministic and uses valid editions', () => {
  const dayA = resolveMatchBoardCardBack('daily-2026-12-26');
  const dayA2 = resolveMatchBoardCardBack('daily-2026-12-26');
  assert.equal(dayA.id, dayA2.id);
  assert.ok(isCardBackId(dayA.id));
  const seen = new Set(Array.from({ length: 48 }, (_, i) => resolveMatchBoardCardBack(`free-6-${i}`).id));
  assert.ok(seen.size >= 8, `Expected varied match board backs, got ${seen.size}`);
});

test('per-card back overrides persist, validate, and clear safely', async () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
  };
  const api = await import('../src/lib/cardBacks.ts?test-override');
  const sample = PARALLAX_PACK_CATALOG.yor.cards[0];
  assert.equal(api.getCardBackOverride(sample), null);
  assert.equal(api.saveCardBackOverride(sample, 'rare-imperial-phoenix'), true);
  assert.equal(api.getCardBackOverride(sample), 'rare-imperial-phoenix');
  assert.equal(api.resolveCardBack(sample).id, 'rare-imperial-phoenix');
  assert.equal(api.saveCardBackOverride(sample, null), true);
  assert.equal(api.getCardBackOverride(sample), null);
  assert.equal(api.resolveCardBack(sample).id, resolveDefaultCardBack(sample).id);
});
