import printIndex from './printIndex.json' with { type: 'json' };

export const CARD_PREFIX = '/assets/v3-shadowbox/';
export const MANIFEST_KEY = 'v3-shadowbox/manifest.json';
export const MANIFEST_CACHE = 'public, max-age=0, s-maxage=30, must-revalidate';

const channels = ['full', 'far', 'mid', 'near', 'fore', 'lineart', 'text'];
const layers = new Set<string>();

function addCard(pack: string, slot: string, version: string) {
  const prefix = CARD_PREFIX + pack + '/card_' + slot + '_' + (version ? version + '_' : '');
  for (const channel of channels) layers.add(prefix + channel + '.webp');
}

for (const edition of printIndex.editions) {
  const versions = (edition as { versions?: string[] }).versions;
  edition.slots.forEach((slot, i) => addCard(edition.id, slot, versions?.[i] ?? edition.version));
}
for (const slot of ['01', '02', '03', '04', '05', '06']) {
  addCard('miyabi', slot, slot === '04' ? 'v2' : '');
}

export function isActiveLayer(pathname: string): boolean {
  return layers.has(pathname);
}

export function isCardManifest(pathname: string): boolean {
  return pathname === '/api/manifest' || pathname === '/assets/' + MANIFEST_KEY;
}
