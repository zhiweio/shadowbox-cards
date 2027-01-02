import index from '../../printIndex.json' with { type: 'json' };
import packMeta from './printPackMeta.json' with { type: 'json' };
import type {
  CardCategory,
  CardFoilFinish,
  CardFxProfile,
  CardRarity,
  PackThemeConfig,
  ParallaxCardItem,
  RipVfxArchetype,
} from '../types';
import type { ParallaxBoosterPackEntry } from './sevenPacksCatalog';

export type PrintPackId = `gi-${string}` | `zzz-${string}`;
type Edition = (typeof index.editions)[number];
export const printEditions = index.editions.filter(
  (item): item is Edition & { id: PrintPackId } => /^(gi|zzz)-/.test(item.id),
);

interface CardMetaRow {
  fx: CardFxProfile;
  foil: CardFoilFinish;
  crop: [number, number, number];
  pal: [string, string, string, string, string, string];
}

interface PackMetaEntry {
  theme: Omit<PackThemeConfig, 'defaultRipVfx'> & { defaultRipVfx: RipVfxArchetype };
  cards: Record<string, CardMetaRow>;
}

const META_BY_PACK = packMeta as unknown as Record<PrintPackId, PackMetaEntry>;

const FOIL_TINT_BY_RARITY: Record<CardRarity, number> = {
  R: 0.35,
  SR: 0.65,
  SSR: 2.85,
  CHASE: 4.75,
};

const FOIL_WEIGHT_BY_RARITY: Record<CardRarity, number> = {
  R: 0.62,
  SR: 0.72,
  SSR: 0.86,
  CHASE: 1.04,
};

const createPrintPack = (edition: (typeof printEditions)[number]): ParallaxBoosterPackEntry => {
  const { id, name, en, slots, prefix, version, titles, titlesEn, media, rarities } = edition;
  const versions = (edition as { versions?: string[] }).versions;
  const categories = (edition as { categories?: CardCategory[] }).categories;
  const meta = META_BY_PACK[id];
  const totalSlots = String(slots.length).padStart(2, '0');
  const cards = slots.map((slot, i): ParallaxCardItem => {
    const rarity = rarities[i] as CardRarity;
    const category: CardCategory = categories?.[i] ?? (slot === '13' ? 'swim' : Number(slot) <= 12 ? 'base' : 'editorial');
    const isChase = rarity === 'CHASE';
    const isPoster = category === 'poster';
    const slotVersion = versions?.[i] ?? version;
    const file = `/assets/v3-shadowbox/${id}/card_${slot}_${slotVersion}_`;
    const slotNum = Number(slot);
    const row = meta.cards[slot];
    const [cx, cy, span] = row.crop;
    const [bgTop, bgMid, bgBottom, accent, accentSecondary, ink] = row.pal;
    return {
      id: `${id}-v3-${slot}`,
      number: slotNum,
      code: prefix + '-' + slot + (isChase ? '-EX' : ''),
      title: titles[i] + ' · ' + titlesEn[i],
      subtitle: [name, media[i], titles[i]].join(' · '),
      series: `${isChase ? 'SECRET CHASE' : en.toUpperCase()} · ${slot}/${totalSlots}`,
      rarity,
      category,
      isChase: isChase || undefined,
      coverImageSrc: file + 'full.webp',
      backgroundImageSrc: file + 'far.webp',
      midgroundImageSrc: file + 'mid.webp',
      foregroundImageSrc: file + 'near.webp',
      extremeForegroundImageSrc: file + 'fore.webp',
      lineartImageSrc: file + 'lineart.webp',
      typographyImageSrc: file + 'text.webp',
      parallaxDepth: isPoster ? 1.55 : 2.25,
      foregroundFit: 'exact',
      fxProfile: row.fx,
      foilFinish: row.foil,
      closeupCrop: { cx, cy, span },
      palette: {
        bgTop,
        bgMid,
        bgBottom,
        accent,
        accentSecondary,
        ink,
        foilTint: FOIL_TINT_BY_RARITY[rarity],
        foilWeight: isPoster ? 0.86 : FOIL_WEIGHT_BY_RARITY[rarity],
      },
    };
  });
  return {
    id,
    group: 'character',
    name,
    shortLabel: name,
    subtitle: `${edition.collection} · ${cards.length} 张 · ${titles.slice(0, 3).join('、')}`,
    cards,
    theme: meta.theme,
  };
};

export const printPacks = Object.fromEntries(
  printEditions.map(edition => [edition.id, createPrintPack(edition)]),
) as Record<PrintPackId, ParallaxBoosterPackEntry>;
