import { cardKey } from './collection';
import { FOIL_CRAFT_OPTIONS, type CardFoilFinish, type ParallaxCardItem } from './parallax-cards/types';

export const foilOptions = [{ id: null, label: '原卡工艺' }, ...FOIL_CRAFT_OPTIONS];

function tile(ink: string, pattern: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 16 16">
    <path fill="${ink}" d="M0 0H16V16H0Z"/>${pattern}</svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

export const foilArtwork: Record<CardFoilFinish, string> = {
  enamel: tile('#217adf', '<path fill="#fffdbd" d="M8 1Q8 8 15 8Q8 8 8 15Q8 8 1 8Q8 8 8 1"/><circle cx="2" cy="2" r="1" fill="#8feaff"/>'),
  qcsr: tile('#ffe59a', '<path fill="#ff7963" d="M0 8 8 0 16 8 8 16Z"/><path fill="#fff5dc" d="M3 8 8 3 13 8 8 13Z"/><path fill="#138bdd" d="M5 8 8 5 11 8 8 11Z"/>'),
  starlight: tile('#1851bd', '<path stroke="#86ddff" stroke-width=".7" d="M8 0V16M0 8H16M0 0 16 16M16 0 0 16"/><path fill="#fff9d0" d="M8 0 9 7 16 8 9 9 8 16 7 9 0 8 7 7Z"/>'),
  cosmos: tile('#f35f53', '<circle cx="5" cy="5" r="4" fill="#fff0b8"/><circle cx="12" cy="12" r="2.5" fill="#ffc172"/>'),
  etch: tile('#a9f4fa', '<path fill="none" stroke="#158db3" d="M-4 0 4 8 12 0M4 0 12 8 20 0M-4 8 4 16 12 8M4 8 12 16 20 8"/>'),
  'brushed-gold': tile('#f3b639', '<path stroke="#fff6be" d="M0 2H16M0 7H9M12 7H16M0 11H16M5 14H16"/><path stroke="#dc8d26" d="M0 4H4M7 4H16M0 9H16"/>'),
  rainbow: tile('#ff7160', '<path fill="#ffd365" d="M0 0H5L0 5ZM0 16 16 0V5L5 16Z"/><path fill="#89f3d5" d="M5 0H9L0 9V5ZM5 16 16 5V9L9 16Z"/><path fill="#2c97e9" d="M9 0H12L0 12V9ZM9 16 16 9V12L12 16Z"/>'),
  'chase-engraved': tile('#f28531', '<path fill="#fff3af" d="M8 8 0 0H3ZM8 8 7 0H9ZM8 8 13 0H16ZM8 8 16 5V8ZM8 8 16 11V14ZM8 8 12 16H9ZM8 8 7 16H4ZM8 8 0 14V11ZM8 8 0 8V5Z"/>'),
  'ink-split': tile('#fff6d7', '<path fill="#174f9c" d="M0 15 15 0H11L0 11ZM16 3 3 16H0L16 0Z"/><path fill="#ff6c62" d="M0 0H5L0 5ZM5 16 16 5V10L10 16Z"/>'),
  prism: tile('#1492e6', '<path fill="#efffff" d="M0 0H8V8ZM8 8H16V16Z"/><path fill="#6de1fc" d="M0 0V8H8ZM8 8V16H16Z"/><path fill="#ffda71" d="M16 0H8V8ZM8 8H0V16Z"/>'),
  sparkle: tile('#0caaa7', '<path fill="#fff0ac" d="M4 0 7 4 4 8 1 4ZM12 8 15 12 12 16 9 12Z"/><path fill="#b1ffef" d="M11 1 13 3 11 5 9 3ZM4 10 6 12 4 14 2 12Z"/>'),
};

export const foilSamples = Object.fromEntries(
  FOIL_CRAFT_OPTIONS.map(({ id }) => [id, `url("${foilArtwork[id]}") center / 16px 16px repeat`]),
) as Record<CardFoilFinish, string>;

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
