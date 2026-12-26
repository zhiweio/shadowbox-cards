import { useSyncExternalStore } from 'react';
import { cardKey } from './collection.ts';
import {
  ALL_CARD_BACKS,
  ATELIER_CARD_BACKS,
  CARD_BACK_EDITIONS,
  COLLECTOR_RARE_CARD_BACKS,
  isCardBackId,
  resolveDefaultCardBack,
  type CardBackEdition,
  type CardBackId,
} from './parallax-cards/textures/cardBackEditions.ts';
import type { ParallaxCardItem } from './parallax-cards/types';

export {
  ALL_CARD_BACKS,
  ATELIER_CARD_BACKS,
  CARD_BACK_EDITIONS,
  COLLECTOR_RARE_CARD_BACKS,
  isCardBackId,
  resolveDefaultCardBack,
};
export type { CardBackEdition, CardBackId };

const overrides = new Map<string, CardBackId | null>();
const listeners = new Set<() => void>();
let version = 0;

function notify() {
  version += 1;
  listeners.forEach((listener) => listener());
}

function onStorage(event: StorageEvent) {
  if (event.key === null || event.key.startsWith('shadowbox.back.')) {
    overrides.clear();
    notify();
  }
}

function subscribe(listener: () => void) {
  if (!listeners.size && typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size && typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

function getVersion() {
  return version;
}

export function getCardBackOverride(card: ParallaxCardItem): CardBackId | null {
  const id = cardKey(card);
  if (overrides.has(id)) return overrides.get(id) ?? null;
  try {
    const raw = localStorage.getItem('shadowbox.back.' + id);
    const parsed = isCardBackId(raw) ? raw : null;
    overrides.set(id, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export function saveCardBackOverride(card: ParallaxCardItem, backId: CardBackId | null): boolean {
  const id = cardKey(card);
  const storageKey = 'shadowbox.back.' + id;
  overrides.set(id, backId);
  let persisted = true;
  try {
    if (backId) localStorage.setItem(storageKey, backId);
    else localStorage.removeItem(storageKey);
  } catch {
    persisted = false;
  }
  notify();
  return persisted;
}

export function resolveCardBack(
  card: ParallaxCardItem,
  explicitOverride?: CardBackId | null,
): CardBackEdition {
  const id = explicitOverride !== undefined ? explicitOverride : getCardBackOverride(card);
  if (id && isCardBackId(id)) return CARD_BACK_EDITIONS[id];
  return resolveDefaultCardBack(card);
}

export function useCardBackOverride(card: ParallaxCardItem): CardBackId | null {
  useSyncExternalStore(subscribe, getVersion, getVersion);
  return getCardBackOverride(card);
}

export function useCardBack(
  card: ParallaxCardItem,
  explicitOverride?: CardBackId | null,
): CardBackEdition {
  useSyncExternalStore(subscribe, getVersion, getVersion);
  return resolveCardBack(card, explicitOverride);
}
