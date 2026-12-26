import printIndex from './printIndex.json' with { type: 'json' };

export const CARD_PREFIX = '/assets/v3-shadowbox/';
export const MANIFEST_KEY = 'v3-shadowbox/manifest.json';
export const MANIFEST_CACHE = 'public, max-age=0, s-maxage=30, must-revalidate';
export const CARD_CHANNELS = ['full', 'far', 'mid', 'near', 'fore', 'lineart', 'text'] as const;
export type CardChannel = (typeof CARD_CHANNELS)[number];

const slotVersions = new Map<string, string>();
const layers = new Set<string>();

export function layerPathsFor(pack: string, slot: string, version: string): string[] {
  const prefix = CARD_PREFIX + pack + '/card_' + slot + '_' + (version ? version + '_' : '');
  return CARD_CHANNELS.map((channel) => prefix + channel + '.webp');
}

function registerCard(pack: string, slot: string, version: string) {
  slotVersions.set(pack + ':' + slot, version);
  for (const pathname of layerPathsFor(pack, slot, version)) layers.add(pathname);
}

for (const edition of printIndex.editions) {
  const versions = (edition as { versions?: string[] }).versions;
  edition.slots.forEach((slot, i) => registerCard(edition.id, slot, versions?.[i] ?? edition.version));
}
for (const slot of ['01', '02', '03', '04', '05', '06']) {
  registerCard('miyabi', slot, slot === '04' ? 'v2' : '');
}

export function activeCardVersion(pack: string, slot: string): string | undefined {
  return slotVersions.get(pack + ':' + slot);
}

export function activeCardPaths(pack: string, slot: string): string[] | null {
  const version = activeCardVersion(pack, slot);
  return version === undefined ? null : layerPathsFor(pack, slot, version);
}

export function isActiveLayer(pathname: string): boolean {
  return layers.has(pathname);
}

export function isCardManifest(pathname: string): boolean {
  return pathname === '/api/manifest' || pathname === '/assets/' + MANIFEST_KEY;
}
