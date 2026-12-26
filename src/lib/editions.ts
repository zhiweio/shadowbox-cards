import {
  ENRICHED_PACKS, filterAndSortPacks, getEnrichedPack, UNIQUE_MASTER_CARDS,
  type PackFilterKind, type PackSortKind,
} from './parallax-cards/presets/packRegistry';
import type { ParallaxPackId } from './parallax-cards/presets/sevenPacksCatalog';
import type { ParallaxCardItem } from './parallax-cards/types';

const titles: Partial<Record<ParallaxPackId, [string, string]>> = {
  'leg-couture': ['丝绒高定', 'Silk Couture'],
  'all-new-21': ['万象新风', 'Kaleidoscope'],
  'all-new-chase': ['鎏金幻境', 'Gilded Visions'],
  'latest-duo': ['橘海樱音', 'Sea & Sakura'],
  'all-chase': ['绚彩奇境', 'Chroma'],
  'all-noir': ['暗夜绯华', 'Velvet Nocturne'],
  'all-pure': ['晨光初照', 'First Light'],
};

export const editionName = (id: ParallaxPackId) =>
  titles[id]?.[0] ?? getEnrichedPack(id).meta.subjectCn;

export const editionEnglish = (id: ParallaxPackId) =>
  titles[id]?.[1] ?? getEnrichedPack(id).meta.subjectEn;

export function matchEditions(query: string) {
  const term = query.trim().toLowerCase();
  return ENRICHED_PACKS.filter(({ id }) =>
    editionName(id).includes(term) || editionEnglish(id).toLowerCase().includes(term));
}

export function searchPacks(query: string, group: PackFilterKind, order: PackSortKind) {
  const packs = filterAndSortPacks('', group, order);
  if (order === 'name') {
    packs.sort((a, b) => editionName(a.id).localeCompare(editionName(b.id), 'zh-Hans-CN'));
  }
  if (!query.trim()) return packs;
  const names = new Set(matchEditions(query));
  const matches = new Set([...filterAndSortPacks(query, group, order), ...names]);
  const results = packs.filter(pack => matches.has(pack));
  if (order === 'latest') {
    const rank = (pack: typeof results[number]) => names.has(pack) ? 0 : pack.group === 'character' ? 1 : 2;
    results.sort((a, b) => rank(a) - rank(b));
  }
  return results;
}

const characters = new Map(UNIQUE_MASTER_CARDS.map(entry => [entry.card.coverImageSrc, entry]));

export function characterFor(card: ParallaxCardItem) {
  const entry = characters.get(card.coverImageSrc);
  return {
    cn: entry?.characterCn ?? card.title.split('·')[0].trim(),
    en: entry?.characterEn ?? card.code,
    id: entry?.packId,
  };
}
