import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PARALLAX_PACK_CATALOG } from '../src/lib/parallax-cards/presets/sevenPacksCatalog.ts';
import { cardKey, collectCard, collectPack } from '../src/lib/collection.ts';
import { dealRound, flipCard, localDay, pairCounts, personalBest, prizeFor, recordWin } from '../src/lib/match.ts';

const cards = Object.values(PARALLAX_PACK_CATALOG).flatMap(pack => pack.cards);
const all = new Set(cards.map(cardKey));
const none = { owned: new Set(), favorites: new Set() };

function finish(round) {
  for (const card of new Set(round.board)) {
    if (round.matched.has(card)) continue;
    round = flipCard(round, round.board.indexOf(card));
    round = flipCard(round, round.board.lastIndexOf(card));
  }
  return round;
}

test('all sizes start hidden with exactly two copies of each unique illustration', () => {
  for (const pairs of pairCounts) {
    const round = dealRound(cards, pairs, none);
    assert.deepEqual(round.open, []);
    assert.equal(round.moves, 0);
    assert.equal(round.matched.size, 0);
    const keys = round.board.map(cardKey);
    assert.equal(keys.length, pairs * 2);
    assert.equal(new Set(keys).size, pairs);
    for (const key of keys) assert.equal(keys.filter(other => other === key).length, 2);
  }
});

test('each match takes a move, repeated picks are ignored and a miss resets only the current streak', () => {
  let round = dealRound(cards, 4, none);
  const [a, b, c, d] = new Set(round.board);
  const first = card => round.board.indexOf(card);
  const second = card => round.board.lastIndexOf(card);
  round = flipCard(round, first(a));
  assert.equal(round.moves, 0);
  assert.equal(flipCard(round, first(a)), round);
  round = flipCard(round, second(a));
  assert.equal(flipCard(round, first(a)), round);
  round = flipCard(flipCard(round, first(b)), second(b));
  assert.equal(round.streak, 2);
  round = flipCard(flipCard(round, first(c)), first(d));
  assert.deepEqual(round.open, [first(c), first(d)]);
  assert.equal(round.streak, 0);
  assert.equal(round.longest, 2);
  assert.equal(round.moves, 3);
  assert.equal(recordWin(round), false);
  assert.equal(prizeFor(round, none), undefined);
  round = flipCard(round, first(c));
  assert.deepEqual(round.open, [first(c)]);
  round = finish(flipCard(round, second(c)));
  assert.equal(round.matched.size, 4);
  assert.equal(round.moves, 5);
  assert.equal(flipCard(round, 0), round);
});

test('an uncollected wish is in the deal and awarded on completion, without opening a pack', () => {
  const key = cardKey(cards[0]);
  const inventory = { owned: new Set(), favorites: new Set([key]) };
  const round = finish(dealRound(cards, 6, inventory));
  const prize = prizeFor(round, inventory);
  assert.ok(round.matched.has(prize));
  assert.equal(cardKey(prize), key);
  assert.equal(collectCard(prize), true);
  assert.equal(collectCard(prize), false);
  assert.equal(collectPack([]).opened, 0);
  assert.deepEqual(collectPack([prize]), { newCards: [], opened: 1 });
});

test('last missing card is guaranteed, then completed collections can still improve a best', () => {
  const owned = new Set(all);
  owned.delete(cardKey(cards[1]));
  const inventory = { ...none, owned };
  const won = finish(dealRound(cards, 8, inventory));
  assert.equal(cardKey(prizeFor(won, inventory)), cardKey(cards[1]));
  assert.equal(prizeFor(won, { ...none, owned: all }), undefined);
  assert.equal(recordWin({ ...won, moves: 13 }), true);
  assert.equal(recordWin(won), true);
  assert.equal(recordWin(won), false);
  assert.equal(recordWin({ ...won, moves: 9 }), false);
  assert.equal(personalBest(8), 8);
  assert.equal(personalBest(6), undefined);
});

test('daily deals use the local calendar and ignore ownership, wishes and catalog order', () => {
  const morning = new Date(2028, 1, 29, 0, 1);
  const night = new Date(2028, 1, 29, 23, 59);
  assert.equal(localDay(morning), '2028-02-29');
  assert.equal(localDay(night), '2028-02-29');
  const game = dealRound(cards, 'daily', none, morning);
  assert.equal(game.pairs, 6);
  assert.equal(game.day, localDay(morning));
  assert.equal(game.board.length, 12);
  assert.equal(new Set(game.board.map(cardKey)).size, 6);
  const other = dealRound([...cards].reverse(), 'daily', { owned: all, favorites: all }, night);
  assert.deepEqual(other.board.map(cardKey), game.board.map(cardKey));
  const tomorrow = dealRound(cards, 'daily', none, new Date(2028, 2, 1));
  assert.notDeepEqual(tomorrow.board.map(cardKey), game.board.map(cardKey));
});

test('first daily win can award a wish outside the puzzle, replays improve only that day’s record', async () => {
  const storage = new Map();
  globalThis.window = { localStorage: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  } };
  try {
    const date = new Date(2026, 11, 31);
    const daily = dealRound(cards, 'daily', none, date);
    const missing = new Set(all);
    const owned = new Set(daily.board.map(cardKey));
    for (const key of owned) missing.delete(key);
    const [wish] = missing;
    const inventory = { owned, favorites: new Set([wish]) };
    const win = { ...finish(daily), moves: 11 };
    assert.equal(prizeFor(daily, inventory, cards), undefined);
    assert.equal(cardKey(prizeFor(win, inventory, cards)), wish);
    assert.equal(recordWin(win), true);
    assert.equal(personalBest(6), undefined);

    const refreshed = await import('../src/lib/match.ts?daily-reload');
    assert.equal(refreshed.personalBest(6, daily.day), 11);
    assert.equal(refreshed.prizeFor(win, inventory, cards), undefined);
    assert.equal(refreshed.recordWin({ ...win, moves: 8 }), true);
    assert.equal(refreshed.recordWin({ ...win, moves: 10 }), false);
    assert.equal(personalBest(6, daily.day), 8);
    assert.equal(personalBest(6, '2027-01-01'), undefined);
    const next = finish(dealRound(cards, 'daily', none, new Date(2027, 0, 1)));
    assert.equal(cardKey(prizeFor(next, inventory, cards)), wish);
    assert.equal(prizeFor(next, { ...none, owned: all }, cards), undefined);
    assert.equal(recordWin(next), true);
    assert.equal(personalBest(6, next.day), 6);
    assert.equal(personalBest(6, daily.day), 8);
  } finally {
    delete globalThis.window;
  }
});

test('daily wins also prevent duplicate rewards for the session without storage', () => {
  const win = finish(dealRound(cards, 'daily', none, new Date(2027, 8, 24)));
  assert.ok(prizeFor(win, none, cards));
  assert.equal(recordWin(win), true);
  assert.equal(prizeFor(win, none, cards), undefined);
  assert.equal(personalBest(6, win.day), 6);
});
