import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { initialBeat, initialVfx, readRoute, writeRoute } from '../src/lib/navigation.ts';
import { PARALLAX_PACK_CATALOG as catalog } from '../src/lib/parallax-cards/presets/sevenPacksCatalog.ts';

function visit(path) {
  globalThis.location = new URL(path, 'https://example.test/');
  const update = (state, _, url) => {
    globalThis.history.state = state;
    globalThis.location = new URL(url);
  };
  globalThis.history = { state: null, replaceState: update, pushState: update };
  globalThis.window = { history: globalThis.history };
  return readRoute();
}

test('home preloads the actual lead artwork and unknown routes land safely', () => {
  const home = visit('/');
  const markup = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(markup.includes(catalog[home.pack].cards[home.index].coverImageSrc));
  assert.deepEqual(visit('/?pack=__proto__&card=bad&view=unknown'), home);
  assert.deepEqual(visit('/?pack=constructor&mode=x'), home);
  assert.equal(visit('/?pack=hoshimi').pack, 'miyabi');
  assert.equal(visit('/?pack=new21').pack, 'all-new-21');
  assert.equal(visit('/?pack=chase').pack, 'all-chase');
  assert.equal(visit('/#library').page, 'library');
});

test('every card deep-links to the correct print and preserves the wall behind it', () => {
  for (const [pack, { cards }] of Object.entries(catalog)) {
    const start = visit('/?mode=grid&theme=obsidian&pack=' + pack);
    for (const [index, card] of cards.entries()) {
      const route = { ...start, index, inspecting: true };
      writeRoute(route, false);
      assert.deepEqual(readRoute(), route);
      assert.equal(history.state.inspection, true);
      assert.equal(location.searchParams.get('theme'), 'obsidian');
      assert.equal(location.searchParams.get('card'), card.code);
      writeRoute(route, true);
      assert.equal(history.state.inspection, true);
    }
  }
  const direct = visit('/?mode=single&pack=miyabi');
  writeRoute({ ...direct, index: 1 }, true);
  assert.equal(history.state.inspection, false);
  assert.equal(readRoute().index, 1);
});

test('album filters and challenge flags stay on their own views', () => {
  const route = visit('/?view=match&daily=1&pack=belle');
  writeRoute({ ...route, page: 'vault', album: 'owned' }, false);
  assert.equal(location.searchParams.has('daily'), false);
  assert.equal(readRoute().album, 'owned');
  for (const album of ['all', 'favorites', 'packs']) {
    writeRoute({ ...readRoute(), album }, true);
    assert.equal(readRoute().album, album);
  }
  writeRoute({ ...readRoute(), page: 'cards' }, false);
  assert.equal(location.searchParams.has('filter'), false);
  assert.equal(visit('/?view=vault&filter=bad').album, 'all');
});

test('new character and swimsuit links work across gallery, pack opening and craft atelier', () => {
  const last = visit('/?pack=gi-chasca&card=13');
  assert.equal(last.page, 'cards');
  assert.equal(last.index, 6);
  // Direct link to old card 01 and 3-digit card 100 by slot and by code
  const yor01 = visit('/?pack=yor&card=01');
  assert.equal(yor01.pack, 'yor');
  assert.equal(yor01.index, 0);
  assert.equal(catalog.yor.cards[yor01.index].code, 'YC-01');
  assert.equal(visit('/?pack=yor&card=YC-01').index, 0);
  const yor100 = visit('/?pack=yor&card=100');
  assert.equal(yor100.pack, 'yor');
  assert.equal(yor100.index, 99);
  assert.equal(catalog.yor.cards[yor100.index].code, 'YC-100-EX');
  assert.equal(visit('/?pack=yor&card=YC-100-EX').index, 99);
  assert.equal(visit('/?pack=gi-chasca&view=pack').page, 'pack');
  assert.equal(visit('/?pack=zzz-rina&view=library').page, 'library');
  assert.equal(visit('/?pack=swim&view=pack').page, 'pack');
  assert.equal(visit('/?pack=poster&view=pack').page, 'pack');
  assert.equal(visit('/?pack=editorial').pack, 'poster');
  const posterYelan = visit('/?pack=poster&role=gi-yelan&card=19');
  assert.equal(catalog.poster.cards[posterYelan.index].id, 'gi-yelan-v3-19');
  const posterYor = visit('/?pack=poster&card=yor:101');
  assert.equal(catalog.poster.cards[posterYor.index].code, 'YC-101-EX');
  assert.equal(visit('/?pack=belle').pack, 'celestial');
  assert.equal(visit('/?pack=shizuka').pack, 'celestial');
  assert.equal(visit('/?pack=doraemon').pack, 'celestial');
  assert.equal(visit('/?pack=latest-duo').pack, 'celestial');
  assert.equal(visit('/?pack=nami-shizuka').pack, 'celestial');

  // Swim anthology locates strictly by (role, slot) and supports 13, 40, 41 direct links & 40 <-> 41 adjacency
  const swim13 = visit('/?pack=swim&role=yor&card=13');
  const swim40 = visit('/?pack=swim&role=yor&card=40');
  const swim41 = visit('/?pack=swim&role=yor&card=41');
  assert.equal(catalog.swim.cards[swim13.index].code, 'YC-13-EX');
  assert.equal(catalog.swim.cards[swim40.index].code, 'YC-40-EX');
  assert.equal(catalog.swim.cards[swim41.index].code, 'YC-41-EX');
  assert.equal(swim40.index, swim13.index + 1);
  assert.equal(swim41.index, swim40.index + 1);
  assert.equal(visit('/?pack=swim&card=yor:40').index, swim40.index);
  assert.equal(visit('/?pack=swim&card=YC-41-EX').index, swim41.index);
  // Disambiguate shared slot 13 across different characters by role, and clear stale role on navigation
  const namiSwim13 = visit('/?pack=swim&role=nami&card=13');
  assert.equal(catalog.swim.cards[namiSwim13.index].code, 'NM-13-EX');
  assert.notEqual(namiSwim13.index, swim13.index);
  writeRoute({ ...swim40, index: namiSwim13.index }, true);
  assert.equal(location.searchParams.has('role'), false);
  assert.equal(readRoute().index, namiSwim13.index);
});

test('demo shortcuts work without carrying demo state into the next game', () => {
  const route = visit('/?view=pack&beat=4&vfx=crystal');
  assert.equal(initialBeat(), 'slab');
  assert.equal(initialVfx(route.pack), 'crystal');
  writeRoute({ ...route, page: 'cards' }, false);
  assert.equal(initialBeat(), 'sealed');
  assert.equal(location.searchParams.has('vfx'), false);
});
