import index from '../../printIndex.json' with { type: 'json' };
import type { CardRarity, ParallaxCardItem } from '../types';
import type { ParallaxBoosterPackEntry } from './sevenPacksCatalog';

export type PrintPackId = `gi-${string}` | `zzz-${string}`;
type Edition = (typeof index.editions)[number];
export const printEditions = index.editions.filter(
  (item): item is Edition & { id: PrintPackId } => /^(gi|zzz)-/.test(item.id),
);

const createPrintPack = (edition: (typeof printEditions)[number]): ParallaxBoosterPackEntry => {
  const { id, name, en, slots, prefix, version, titles, titlesEn, media, rarities } = edition;
  const cards = slots.map((slot, i): ParallaxCardItem => {
    const rarity = rarities[i] as CardRarity;
    const isChase = rarity === 'CHASE';
    const file = `/assets/v3-shadowbox/${id}/card_${slot}_${version}_`;
    return {
      id: id + '-' + slot,
      printOnly: true,
      number: Number(slot),
      code: prefix + '-' + slot + (isChase ? '-EX' : ''),
      title: titles[i] + ' · ' + titlesEn[i],
      subtitle: [name, media[i], titles[i]].join(' · '),
      series: en + ' · ' + slot,
      rarity,
      isChase,
      coverImageSrc: file + 'full.webp',
      backgroundImageSrc: file + 'far.webp',
      midgroundImageSrc: file + 'mid.webp',
      foregroundImageSrc: file + 'near.webp',
      extremeForegroundImageSrc: file + 'fore.webp',
      lineartImageSrc: file + 'lineart.webp',
      typographyImageSrc: file + 'text.webp',
      fxProfile: 'golden-foil',
      palette: {
        bgTop: '#edf3ff', bgMid: '#deebff', bgBottom: '#17335b', ink: '#17243c',
        accent: '#ead4a7', accentSecondary: '#fdf6e9', foilTint: 0, foilWeight: 0,
      },
    };
  });
  const covers = cards.flatMap((card, i) => card.isChase ? [i] : []);
  return {
    id, group: 'character', name, shortLabel: name,
    subtitle: `${edition.collection} · ${cards.length} 张 · ${titles.slice(0, 3).join('、')}`,
    cards,
    printOnly: true,
    theme: { coverCardIndex: covers[0] ?? 0, coverEditions: covers, seriesCode: prefix },
  };
};

export const printPacks = Object.fromEntries(
  printEditions.map(edition => [edition.id, createPrintPack(edition)]),
) as Record<PrintPackId, ParallaxBoosterPackEntry>;
