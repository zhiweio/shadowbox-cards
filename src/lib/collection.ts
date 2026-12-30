import { useSyncExternalStore } from 'react';
import type { ParallaxCardItem } from './parallax-cards/types';

interface Collection {
  owned: ReadonlySet<string>;
  favorites: ReadonlySet<string>;
  opened: number;
  persistent: boolean;
}

const storageKey = 'shadowbox.collection.v1';
const listeners = new Set<() => void>();

// A theme pack and a character pack can assign different IDs to the same artwork.
export function cardKey(card: ParallaxCardItem): string {
  return card.collectionKey || card.coverImageSrc || card.id;
}

function keys(value: unknown): Set<string> {
  return new Set(Array.isArray(value) ? value.filter(item => typeof item === 'string' && item) : []);
}

function readCollection(): Collection {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(storageKey);
  } catch {
    return { owned: new Set(), favorites: new Set(), opened: 0, persistent: false };
  }

  try {
    const data = JSON.parse(raw ?? '{}');
    return {
      owned: keys(data?.owned),
      favorites: keys(data?.favorites),
      opened: Number.isSafeInteger(data?.opened) && data.opened > 0 ? data.opened : 0,
      persistent: true,
    };
  } catch {
    return { owned: new Set(), favorites: new Set(), opened: 0, persistent: true };
  }
}

let collection = readCollection();

function publish(next: Collection) {
  collection = next;
  listeners.forEach(notify => notify());
}

function save(next: Collection) {
  let persistent = true;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify({
      owned: [...next.owned],
      favorites: [...next.favorites],
      opened: next.opened,
    }));
  } catch {
    persistent = false;
  }
  publish({ ...next, persistent });
  return persistent;
}

function syncTab(event: StorageEvent) {
  if (event.key === storageKey || event.key === null) publish(readCollection());
}

function subscribe(notify: () => void) {
  if (!listeners.size) {
    // Other tabs can open packs while this one is on a page without a subscriber.
    if (collection.persistent) collection = readCollection();
    window.addEventListener('storage', syncTab);
  }
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
    if (!listeners.size) window.removeEventListener('storage', syncTab);
  };
}

function toggleFavorite(card: ParallaxCardItem) {
  const key = cardKey(card);
  const favorites = new Set(collection.favorites);
  if (!favorites.delete(key)) favorites.add(key);
  return save({ ...collection, favorites });
}

function snapshot() {
  return collection;
}

export function useCollection() {
  return { ...useSyncExternalStore(subscribe, snapshot, snapshot), toggleFavorite };
}

export function drawPack(cards: readonly ParallaxCardItem[]): ParallaxCardItem[] {
  const pool = new Map(cards.map(card => [cardKey(card), card]));
  const draw: ParallaxCardItem[] = [];
  const { owned, favorites } = collection;

  // Only constrain the last draw if the first two missed every uncollected card.
  while (pool.size && draw.length < 3) {
    const remaining = [...pool.keys()];
    const missing = remaining.filter(key => !owned.has(key));
    const guarantee = draw.length === 2 && missing.length && draw.every(card => owned.has(cardKey(card)));
    const wishes = missing.filter(key => favorites.has(key));
    const tickets = [...(guarantee ? missing : remaining), ...wishes, ...wishes];
    const key = tickets[Math.floor(Math.random() * tickets.length)];
    draw.push(pool.get(key)!);
    pool.delete(key);
  }
  return draw;
}

export function collectPack(cards: readonly ParallaxCardItem[]) {
  const newCards: ParallaxCardItem[] = [];
  if (!cards.length) return { newCards, opened: collection.opened };
  const owned = new Set(collection.owned);
  for (const card of cards) {
    const key = cardKey(card);
    if (owned.has(key)) continue;
    newCards.push(card);
    owned.add(key);
  }
  const opened = collection.opened + 1;
  save({ ...collection, owned, opened });
  return { newCards, opened };
}

export function collectCard(card: ParallaxCardItem): boolean {
  const key = cardKey(card);
  if (collection.owned.has(key)) return false;
  save({ ...collection, owned: new Set(collection.owned).add(key) });
  return true;
}
