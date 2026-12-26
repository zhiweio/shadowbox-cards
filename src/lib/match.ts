import { cardKey } from './collection.ts';
import type { ParallaxCardItem } from './parallax-cards/types';

export const pairCounts = [4, 6, 8] as const;
export type PairCount = typeof pairCounts[number];
export type MatchMode = PairCount | 'daily';

export interface MatchRound {
  pairs: PairCount;
  day?: string;
  board: ParallaxCardItem[];
  open: number[];
  matched: ReadonlySet<ParallaxCardItem>;
  moves: number;
  streak: number;
  longest: number;
}

interface Inventory {
  owned: ReadonlySet<string>;
  favorites: ReadonlySet<string>;
}

export function localDay(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function dailyRandom(day: string) {
  let state = Number(day.replaceAll('-', ''));
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffle<T>(items: T[], random = Math.random) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function firstWish(cards: ParallaxCardItem[], { owned, favorites }: Inventory) {
  const missing = cards.filter(card => !owned.has(cardKey(card)));
  return missing.find(card => favorites.has(cardKey(card))) ?? missing[0];
}

export function dealRound(cards: readonly ParallaxCardItem[], mode: MatchMode, inventory: Inventory, date = new Date()): MatchRound {
  const day = mode === 'daily' ? localDay(date) : undefined;
  const pairs = mode === 'daily' ? 6 : mode;
  const random = day ? dailyRandom(day) : Math.random;
  const pool = [...new Map(cards.map(card => [cardKey(card), card])).values()];
  // Use the same artwork order in every locale, regardless of the active pack or collection.
  if (day) pool.sort((a, b) => cardKey(a) < cardKey(b) ? -1 : 1);
  shuffle(pool, random);
  if (pool.length < pairs) throw new RangeError('卡牌数量不足');
  const sample = pool.slice(0, pairs);
  const wish = !day && firstWish(pool, inventory);
  if (wish && !sample.includes(wish)) sample[0] = wish;
  return {
    pairs, day,
    board: shuffle([...sample, ...sample], random),
    open: [],
    matched: new Set(),
    moves: 0,
    streak: 0,
    longest: 0,
  };
}

export function flipCard(round: MatchRound, index: number): MatchRound {
  const { board, matched, open } = round;
  const card = board[index];
  if (!card || matched.has(card)) return round;
  // Leave misses visible for as long as the player needs. Their next pick starts a fresh move.
  if (open.length !== 1) return { ...round, open: [index] };
  if (open[0] === index) return round;
  const moves = round.moves + 1;
  if (board[open[0]] !== card) return { ...round, moves, open: [open[0], index], streak: 0 };
  const streak = round.streak + 1;
  return {
    ...round, moves, streak, open: [],
    matched: new Set(matched).add(card),
    longest: Math.max(round.longest, streak),
  };
}

export function prizeFor(round: MatchRound, inventory: Inventory, catalog?: readonly ParallaxCardItem[]) {
  if (round.matched.size !== round.pairs) return undefined;
  if (round.day) {
    if (personalBest(round.pairs, round.day)) return undefined;
    return firstWish(shuffle([...(catalog ?? round.matched)]), inventory);
  }
  return firstWish(shuffle([...round.matched]), inventory);
}

const bestMoves = new Map<string, number>();

function recordKey(pairs: PairCount, day?: string) {
  return day ? `shadowbox.match.daily.${day}` : `shadowbox.match.${pairs}`;
}

export function personalBest(pairs: PairCount, day?: string) {
  const key = recordKey(pairs, day);
  const local = bestMoves.get(key);
  try {
    const stored = Number(window.localStorage.getItem(key));
    if (Number.isSafeInteger(stored) && stored >= pairs) return Math.min(local ?? stored, stored);
  } catch {
    // The session still tracks personal bests when storage is disabled.
  }
  return local;
}

export function recordWin(round: MatchRound) {
  if (round.matched.size !== round.pairs) return false;
  const { pairs, moves, day } = round;
  const key = recordKey(pairs, day);
  const previous = personalBest(pairs, day);
  if (previous && moves >= previous) return false;
  bestMoves.set(key, moves);
  try {
    window.localStorage.setItem(key, String(moves));
  } catch {
    return true;
  }
  return true;
}
