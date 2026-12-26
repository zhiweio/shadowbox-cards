/**
 * Scalable Pack Registry & Archive Index
 * Designed to grow smoothly from 10 packs to 200+ daily character drops
 * without changing any UI component.
 */

import {
  PARALLAX_PACK_CATALOG,
  PARALLAX_PACK_IDS,
  type ParallaxBoosterPackEntry,
  type ParallaxPackId,
} from './sevenPacksCatalog.ts';
import { printEditions, type PrintPackId } from './printPacks.ts';
import type { CardRarity, ParallaxCardItem } from '../types';

export interface PackCatalogMeta {
  /** Monotonic release sequence (higher = newer drop) */
  dropOrder: number;
  /** Short edition code displayed in museum typography */
  editionCode: string;
  /** ISO release date (YYYY-MM-DD) for daily character packs */
  releasedAt: string;
  /** Character / collection title in Chinese */
  subjectCn: string;
  /** Character / collection title in English */
  subjectEn: string;
  /** Source universe / collection shelf */
  collection: string;
  /** Extra search tokens (aliases, codes, themes) */
  keywords: string[];
  /** Highlighted in the Vault latest drop spotlight */
  isLatestDrop?: boolean;
}

export interface EnrichedPackEntry extends ParallaxBoosterPackEntry {
  meta: PackCatalogMeta;
  /** Up to 3 representative cover image paths for fanned Vault previews */
  previewCovers: string[];
  /** Primary chase/cover card for hero thumbnails */
  coverCard: ParallaxCardItem;
}

export interface MasterCardRecord {
  card: ParallaxCardItem;
  packId: ParallaxPackId;
  packName: string;
  characterCn: string;
  characterEn: string;
  collection: string;
}

const PACK_META_BY_ID: Record<ParallaxPackId, PackCatalogMeta> = {
  ...Object.fromEntries(printEditions.map((e, i) => [e.id, {
    dropOrder: 150 - i,
    editionCode: e.prefix,
    releasedAt: '2026-12-26',
    subjectCn: e.name,
    subjectEn: e.en,
    collection: e.collection,
    keywords: [e.collection === '原神' ? 'genshin impact' : 'zzz zenless zone zero', ...e.media],
  }])) as Record<PrintPackId, PackCatalogMeta>,
  swim: {
    dropOrder: 160,
    editionCode: 'S13',
    releasedAt: '2026-12-26',
    subjectCn: '泳装特典',
    subjectEn: 'Summer Collection',
    collection: '主题合集',
    keywords: ['泳衣', '比基尼', '海边', 'bikini', 'swimsuit'],
    isLatestDrop: true,
  },
  celestial: {
    dropOrder: 114,
    editionCode: 'C05',
    releasedAt: '2026-12-26',
    subjectCn: '星海巡礼',
    subjectEn: 'Celestial Odyssey',
    collection: '主题合集',
    keywords: ['星空', '巡礼', 'celestial', 'odyssey', '星见雅', '娜美', '约尔', '朱鸢', '静香', '伊芙琳', '扳机', '简杜'],
  },
  'leg-couture': {
    dropOrder: 113,
    editionCode: 'N03',
    releasedAt: '2026-12-26',
    subjectCn: '丝绒腿线高定 12 卡',
    subjectEn: 'Silk & Legline Couture 12',
    collection: '新卡首展',
    keywords: ['leg', 'legs', 'silk', 'stockings', 'hosiery', '腿控', '光腿', '大长腿', '黑丝', '白丝', '竖纹', '油亮丝', '蕾丝', '酒红丝', '紫丝', '丝袜', '高定'],
  },
  'all-new-21': {
    dropOrder: 112,
    editionCode: 'N02',
    releasedAt: '2026-12-26',
    subjectCn: '七角色新风格 21 卡',
    subjectEn: '21 New Styles Master Exhibition',
    collection: '新卡首展',
    keywords: ['new21', '21', 'all-new', 'expansion', '新风格', '满墙', '全风格', '假面', '电波', '滑轮', '风筝', '夜曲'],
  },
  'all-new-chase': {
    dropOrder: 111,
    editionCode: 'C04',
    releasedAt: '2026-12-26',
    subjectCn: '鎏金新隐藏 7 连',
    subjectEn: 'Grand Chase II Anthology',
    collection: '主题合集',
    keywords: ['new-chase', 'chase2', 'gold', '鎏金', '新隐藏', '金锁', '星渡', '风筝', '甜点', '银弦', '逐灯'],
  },
  'latest-duo': {
    dropOrder: 110,
    editionCode: 'N01',
    releasedAt: '2026-12-26',
    subjectCn: '娜美 × 静香',
    subjectEn: 'Nami & Shizuka Showcase',
    collection: '新卡首展',
    keywords: ['latest', 'new', 'duo', 'nami', 'shizuka', 'one piece', 'doraemon', '娜美', '静香', '海贼王', '哆啦A梦', '新卡', '首展'],
  },
  'all-chase': {
    dropOrder: 100,
    editionCode: 'C01',
    releasedAt: '2026-12-26',
    subjectCn: '绚彩奇境',
    subjectEn: 'Chroma Anthology',
    collection: '主题合集',
    keywords: ['chase', 'all', 'chroma', '绚彩', '隐藏款', '全员', '合集'],
  },
  'all-noir': {
    dropOrder: 99,
    editionCode: 'C02',
    releasedAt: '2026-12-26',
    subjectCn: '暗夜绯华',
    subjectEn: 'Noir Couture Anthology',
    collection: '主题合集',
    keywords: ['noir', 'black', 'velvet', 'patent', '暗夜', '黑丝', '漆皮', '星穹', '全员', '合集'],
  },
  'all-pure': {
    dropOrder: 98,
    editionCode: 'C03',
    releasedAt: '2026-12-26',
    subjectCn: '晨光初照',
    subjectEn: 'Morning Daylight Anthology',
    collection: '主题合集',
    keywords: ['pure', 'ivory', 'white', 'morning', 'watercolor', '晨光', '水彩', '纯白', '全员', '合集'],
  },
  shizuka: {
    dropOrder: 109,
    editionCode: 'D09',
    releasedAt: '2026-12-26',
    subjectCn: '静香',
    subjectEn: 'Shizuka Minamoto',
    collection: '哆啦A梦',
    keywords: ['shizuka', 'minamoto', 'doraemon', 'violin', 'sakura', 'anywhere door', '静香', '源静香', '哆啦A梦', '任意门', '樱音'],
  },
  nami: {
    dropOrder: 108,
    editionCode: 'D08',
    releasedAt: '2026-12-26',
    subjectCn: '娜美',
    subjectEn: 'Nami',
    collection: '海贼王',
    keywords: ['nami', 'one piece', 'onepiece', 'straw hat', 'navigator', 'clima-tact', '娜美', '海贼王', '航海王', '天候棒', '橘海'],
  },
  miyabi: {
    dropOrder: 107,
    editionCode: 'D07',
    releasedAt: '2026-12-26',
    subjectCn: '星见雅',
    subjectEn: 'Hoshimi Miyabi',
    collection: '绝区零',
    keywords: ['miyabi', 'hoshimi', 'section 6', 'frosted blade', '星见雅', '对空六课', '霜刃', '狐'],
  },
  yor: {
    dropOrder: 106,
    editionCode: 'D06',
    releasedAt: '2026-12-25',
    subjectCn: '约尔',
    subjectEn: 'Yor Forger',
    collection: '间谍过家家',
    keywords: ['yor', 'forger', 'thorn princess', '约尔', '荆棘公主', '荆棘'],
  },
  janedoe: {
    dropOrder: 105,
    editionCode: 'D05',
    releasedAt: '2026-12-24',
    subjectCn: '简·杜',
    subjectEn: 'Jane Doe',
    collection: '绝区零',
    keywords: ['jane', 'doe', 'janedoe', 'velvet decoy', '简', '简杜', '迷鼠'],
  },
  evelyn: {
    dropOrder: 104,
    editionCode: 'D04',
    releasedAt: '2026-12-23',
    subjectCn: '伊芙琳',
    subjectEn: 'Evelyn Chevalier',
    collection: '绝区零',
    keywords: ['evelyn', 'lyra', 'nocturne', '伊芙琳', '天琴'],
  },
  zhuyuan: {
    dropOrder: 103,
    editionCode: 'D03',
    releasedAt: '2026-12-22',
    subjectCn: '朱鸢',
    subjectEn: 'Zhu Yuan',
    collection: '绝区零',
    keywords: ['zhuyuan', 'zhu yuan', 'patrol', '朱鸢', '治安官', '新艾利都'],
  },
  trigger: {
    dropOrder: 102,
    editionCode: 'D02',
    releasedAt: '2026-12-21',
    subjectCn: '扳机',
    subjectEn: 'Trigger',
    collection: '绝区零',
    keywords: ['trigger', 'obol', 'visor', 'sniper', '扳机', '奥波勒斯', '狙击'],
  },

};

function resolvePreviewCovers(entry: ParallaxBoosterPackEntry): string[] {
  const cards = entry.cards;
  if (cards.length === 0) return [];
  if (cards.length <= 3) {
    // Place the cover/chase card in the center slot [left, center, right]
    const coverIdx = Math.min(entry.theme.coverCardIndex ?? cards.length - 1, cards.length - 1);
    const center = cards[coverIdx];
    const others = cards.filter((_, idx) => idx !== coverIdx);
    const ordered = [others[0] ?? center, center, others[1] ?? others[0] ?? center];
    return ordered.map((c) => c.coverImageSrc ?? c.backgroundImageSrc ?? '').filter(Boolean);
  }
  const coverIdx = Math.min(entry.theme.coverCardIndex ?? cards.length - 1, cards.length - 1);
  const leftIdx = (coverIdx + cards.length - 2) % cards.length;
  const rightIdx = (coverIdx + 2) % cards.length;
  return [cards[leftIdx], cards[coverIdx], cards[rightIdx]]
    .map((c) => c.coverImageSrc ?? c.backgroundImageSrc ?? '')
    .filter(Boolean);
}

export const ENRICHED_PACKS: ReadonlyArray<EnrichedPackEntry> = PARALLAX_PACK_IDS.map((id) => {
  const entry = PARALLAX_PACK_CATALOG[id];
  const meta = PACK_META_BY_ID[id];
  const coverIdx = Math.min(entry.theme.coverCardIndex ?? entry.cards.length - 1, entry.cards.length - 1);
  return {
    ...entry,
    meta,
    previewCovers: resolvePreviewCovers(entry),
    coverCard: entry.cards[coverIdx] ?? entry.cards[0],
  };
});

export const CHARACTER_PACKS: ReadonlyArray<EnrichedPackEntry> = ENRICHED_PACKS.filter(
  (p) => p.group === 'character',
).sort((a, b) => b.meta.dropOrder - a.meta.dropOrder);

export const THEME_PACKS: ReadonlyArray<EnrichedPackEntry> = ENRICHED_PACKS.filter(
  (p) => p.group === 'theme',
);

export const LATEST_DROP_PACK: EnrichedPackEntry =
  ENRICHED_PACKS.find((p) => p.meta.isLatestDrop) ?? CHARACTER_PACKS[0] ?? ENRICHED_PACKS[0];

/** Deduplicated archive of all unique master cards across every character pack */
export const UNIQUE_MASTER_CARDS: ReadonlyArray<MasterCardRecord> = (() => {
  const seen = new Set<string>();
  const records: MasterCardRecord[] = [];
  // Prefer character packs as canonical source for each unique card
  const ordered = [...CHARACTER_PACKS, ...THEME_PACKS];
  for (const pack of ordered) {
    for (const card of pack.cards) {
      const dedupeKey = card.coverImageSrc ?? card.id;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      records.push({
        card,
        packId: pack.id,
        packName: pack.name,
        characterCn: pack.meta.subjectCn,
        characterEn: pack.meta.subjectEn,
        collection: pack.meta.collection,
      });
    }
  }
  return records;
})();

export function getEnrichedPack(id: ParallaxPackId): EnrichedPackEntry {
  return ENRICHED_PACKS.find((p) => p.id === id) ?? ENRICHED_PACKS[0];
}

export type PackFilterKind = 'all' | 'character' | 'theme';
export type PackSortKind = 'latest' | 'name' | 'cards';

export function filterAndSortPacks(
  query: string,
  filter: PackFilterKind,
  sort: PackSortKind,
): EnrichedPackEntry[] {
  const q = query.trim().toLowerCase();
  const filtered = ENRICHED_PACKS.filter((pack) => {
    if (filter !== 'all' && pack.group !== filter) return false;
    if (!q) return true;
    const haystack = [
      pack.id,
      pack.name,
      pack.shortLabel,
      pack.subtitle,
      pack.meta.subjectCn,
      pack.meta.subjectEn,
      pack.meta.collection,
      pack.meta.editionCode,
      ...pack.meta.keywords,
      ...pack.cards.map((c) => `${c.code} ${c.title} ${c.subtitle ?? ''}`),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  const sorted = [...filtered];
  if (sort === 'latest') {
    sorted.sort((a, b) => b.meta.dropOrder - a.meta.dropOrder);
  } else if (sort === 'name') {
    sorted.sort((a, b) => a.meta.subjectCn.localeCompare(b.meta.subjectCn, 'zh-Hans-CN'));
  } else if (sort === 'cards') {
    sorted.sort((a, b) => b.cards.length - a.cards.length || b.meta.dropOrder - a.meta.dropOrder);
  }
  return sorted;
}

export function filterMasterCards(
  query: string,
  rarity: 'ALL' | CardRarity,
): MasterCardRecord[] {
  const q = query.trim().toLowerCase();
  return UNIQUE_MASTER_CARDS.filter((rec) => {
    if (rarity !== 'ALL' && rec.card.rarity !== rarity) return false;
    if (!q) return true;
    const haystack = [
      rec.card.code,
      rec.card.title,
      rec.card.subtitle ?? '',
      rec.card.series,
      rec.card.rarity,
      rec.characterCn,
      rec.characterEn,
      rec.packName,
      rec.collection,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}
