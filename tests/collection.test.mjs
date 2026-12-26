import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { PARALLAX_PACK_CATALOG } from '../src/lib/parallax-cards/presets/sevenPacksCatalog.ts';

let instance = 0;
const loadCollection = () => import(`../src/lib/collection.ts?test=${++instance}`);
const originalWindow = globalThis.window;
afterEach(() => {
  if (originalWindow === undefined) delete globalThis.window;
  else globalThis.window = originalWindow;
});

function getState({ useCollection }) {
  let state;
  function Reader() {
    state = useCollection();
    return null;
  }
  renderToString(createElement(Reader));
  return state;
}

test('every real pack makes progress until complete, including shared artwork', async () => {
  const { cardKey, collectPack, drawPack } = await loadCollection();
  const owned = new Set();
  let opened = 0;
  for (const { cards } of Object.values(PARALLAX_PACK_CATALOG)) {
    const before = [...cards];
    for (let i = 0; i <= cards.length; i++) {
      const draw = drawPack(cards);
      assert.equal(draw.length, 3);
      assert.equal(new Set(draw.map(cardKey)).size, 3);
      assert.ok(draw.every(card => cards.includes(card)));
      const missing = cards.some(card => !owned.has(cardKey(card)));
      const result = collectPack(draw);
      assert.equal(result.opened, ++opened);
      assert.deepEqual(result.newCards, draw.filter(card => !owned.has(cardKey(card))));
      assert.equal(result.newCards.length > 0, missing);
      draw.forEach(card => owned.add(cardKey(card)));
      if (!missing) break;
    }
    assert.ok(cards.every(card => owned.has(cardKey(card))));
    assert.deepEqual(cards, before);
  }
});

test('small packs, duplicates and absent storage retain session progress', async () => {
  globalThis.window = { get localStorage() { throw new Error('disabled'); } };
  const api = await loadCollection();
  const card = { id: 'one', coverImageSrc: '/1.webp' };
  const alias = { ...card, id: 'variant' };
  const other = { id: 'two' };
  assert.equal(api.cardKey(other), 'two');
  assert.deepEqual(api.drawPack([]), []);
  assert.equal(api.collectPack([]).opened, 0);
  assert.equal(api.drawPack([card, alias, other]).length, 2);
  assert.deepEqual(api.collectPack([card, alias]).newCards, [card]);
  assert.deepEqual(api.collectPack([alias]).newCards, []);
  getState(api).toggleFavorite(alias);
  assert.ok(getState(api).favorites.has(api.cardKey(card)));
  assert.equal(getState(api).persistent, false);
});

test('saved progress and hearts survive refresh, damaged data and quota failures', async () => {
  let saved = 'invalid json';
  globalThis.window = {
    localStorage: {
      getItem: () => saved,
      setItem: (_, value) => { saved = value; },
    },
  };
  const api = await loadCollection();
  const card = { id: 'one' };
  getState(api).toggleFavorite(card);
  api.collectPack([card]);
  const refreshed = await loadCollection();
  const state = getState(refreshed);
  assert.equal(state.opened, 1);
  assert.ok(state.favorites.has('one'));
  assert.ok(state.owned.has('one'));
  window.localStorage.setItem = () => { throw new Error('full'); };
  state.toggleFavorite(card);
  assert.equal(getState(refreshed).favorites.size, 0);
  assert.equal(getState(refreshed).persistent, false);
  saved = '{"owned":[1, "", "two", null], "opened":-2, "favorites":{}}';
  const repaired = getState(await loadCollection());
  assert.equal(repaired.opened, 0);
  assert.deepEqual([...repaired.owned], ['two']);
  assert.equal(repaired.favorites.size, 0);
});

test('uncollected favorites receive three tickets and lose the bonus once obtained', async t => {
  const api = await loadCollection();
  const pool = ['A', 'B', 'C', 'D'].map(id => ({ id }));
  getState(api).toggleFavorite(pool[0]);
  const random = t.mock.method(Math, 'random');
  const count = () => {
    let hits = 0;
    for (let i = 0; i < 12; i++) {
      random.mock.mockImplementation(() => (i + 0.5) / 12);
      if (api.drawPack(pool)[0].id === 'A') hits++;
    }
    return hits;
  };
  assert.equal(count(), 6);
  api.collectPack([pool[0]]);
  assert.equal(count(), 3);
});
