import { cardKey } from './collection';
import type { CardFoilFinish, ParallaxCardItem } from './parallax-cards/types';

export const foilSamples: Record<CardFoilFinish, string> = {
  enamel: 'linear-gradient(130deg,#4b5999,#82cdf5,#e8ffff,#84bcf6,#7476c9)',
  prism: 'conic-gradient(from 40deg at 35% 44%,#669eff,#ebf9ff,#db73ff,#f7e0e2,#9edfff,#7572ed,#669eff)',
  sparkle: 'radial-gradient(white 15%,transparent 22%) 0 0/4px 4px,linear-gradient(115deg,#f09dca,#ffdcda,#bc66bc)',
  qcsr: 'repeating-conic-gradient(at 50% 50%,#fffa,#84bfff33 10%,transparent 15%) 0 0/12px 12px,linear-gradient(120deg,#f086bd,#fff497,#77deb9,#e68bed)',
  starlight: 'radial-gradient(circle at 70% 30%,#fff 2%,#effbff55 6%,transparent 35%),repeating-linear-gradient(136deg,#635bce,#d4dbff,#6957db 26%)',
  cosmos: 'radial-gradient(#ffd9a988 20%,transparent 37%) 0 0/9px 9px,linear-gradient(135deg,#150f4d,#9050b3,#fcaf9b)',
  etch: 'repeating-linear-gradient(35deg,#fff5 1px,transparent 1px 4px),linear-gradient(110deg,#678781,#e3ffd8,#46a9ab)',
  'brushed-gold': 'repeating-linear-gradient(0deg,#fff3 1px,transparent 1px 3px),linear-gradient(125deg,#c38831,#ffe3a4,#fff6c9,#c98c43)',
  rainbow: 'linear-gradient(120deg,#fc8883,#fbca59,#eeff90,#77dcb3,#99ddff,#aa99ff,#ff9af8)',
  'chase-engraved': 'repeating-conic-gradient(from 14deg at 30% 80%,#eba15c 3deg,#fff9cd 5deg,#ad5a2a 10deg)',
  'ink-split': 'radial-gradient(#152443 16%,transparent 23%) 0 0/5px 5px,linear-gradient(132deg,#5961bb,#f0f1fe 48%,#f89a98 52%,#e4647e)',
};

const finishes = new Map<string, CardFoilFinish | null>();

export function getFinish(card: ParallaxCardItem): CardFoilFinish | null {
  const id = cardKey(card);
  if (finishes.has(id)) return finishes.get(id) ?? null;
  try {
    const value = localStorage.getItem('shadowbox.foil.' + id);
    return value && Object.hasOwn(foilSamples, value) ? value as CardFoilFinish : null;
  } catch { return null; }
}

export function saveFinish(card: ParallaxCardItem, foil: CardFoilFinish | null) {
  const id = cardKey(card);
  const key = 'shadowbox.foil.' + id;
  finishes.set(id, foil);
  try {
    if (foil) localStorage.setItem(key, foil);
    else localStorage.removeItem(key);
    return true;
  } catch { return false; }
}
