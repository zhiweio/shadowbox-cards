/**
 * Curated Collector Card Back Editions:
 * - 8 Atelier Standard Editions (`atelier`): museum-grade graphic print & hot-foil designs
 * - 4 Vault Collector Rare Editions (`collector-rare`): elaborate guilloché, cloisonné,
 *   mother-of-pearl prism, and cosmic orrery masterpieces with dedicated GLSL3 optical shaders.
 *
 * All surface inks are strict flat graphic colours (zero CSS/SVG/Canvas gradients);
 * optical metallic luster, relief bevels, iridescence, and starlight come from real-time shaders
 * and crisp architectural layering.
 */

import type { ParallaxCardItem } from '../types';

export type AtelierCardBackId =
  | 'celestial-astrolabe'
  | 'kyoto-urushi'
  | 'velvet-crimson'
  | 'ivory-atelier'
  | 'celadon-jade'
  | 'amethyst-cathedral'
  | 'solaris-deco'
  | 'sakura-porcelain';

export type CollectorRareCardBackId =
  | 'rare-eclipse-orrery'
  | 'rare-imperial-phoenix'
  | 'rare-prism-seraph'
  | 'rare-astral-sovereign';

export type CardBackId = AtelierCardBackId | CollectorRareCardBackId;

export type CardBackTier = 'atelier' | 'collector-rare';

export type CardBackRareBadge = '珍藏限定' | '秘稀典藏' | '曜世珍稀' | '神话绝版';

export interface CardBackPalette {
  /** Primary card stock background colour */
  stock: string;
  /** Deeper stock tone for inset arches, shadow facets, & architectural recesses */
  stockDeep: string;
  /** Subtle tonal pattern colour on the stock */
  stockPattern: string;
  /** Primary metallic hot-foil stamping ink */
  foil: string;
  /** Brighter specular highlight foil ink */
  foilBright: string;
  /** Softer hairline filigree ink */
  foilMuted: string;
  /** Gem / lacquer / enamel accent */
  gem: string;
  /** Bright gem sparkle core */
  gemLight: string;
  /** Nameplate / cartouche fill (always high contrast with plateInk) */
  plateBg: string;
  /** Primary title ink on nameplate */
  plateInk: string;
  /** Secondary metadata / code ink on nameplate */
  plateSub: string;
  /** High-contrast ink for header / hallmark typography drawn directly on the card stock */
  stockInk: string;
  /** Crisp border / rim stroke accent */
  rimStroke: string;
}

export interface CardBackShaderStyle {
  /** 0 = standard atelier foil, 1 = eclipse orrery, 2 = imperial phoenix, 3 = prism seraph, 4 = astral sovereign */
  rareMode: 0 | 1 | 2 | 3 | 4;
  /** Primary metallic reflection tint (hex) */
  foilTintA: string;
  /** Secondary shifting metallic reflection tint (hex) */
  foilTintB: string;
  /** SDF metallic double-rim base tint (hex) */
  rimMetal: string;
  /** SDF rim groove dark ink (hex) */
  rimGroove: string;
  /** Extruded physical card edge metallic colour (hex) */
  edgeHex: number;
  /** Spectral iridescence weight on foil & optical inlays (0..1.4) */
  iridescence: number;
  /** Foil specular brilliance multiplier (0.5..1.6) */
  foilSheen: number;
  /** Micro-emboss relief normal lighting intensity (0.3..1.4) */
  reliefStrength: number;
  /** Paper / silk / lacquer surface grain weight (0..1) */
  stockGrain: number;
  /** Guilloché concentric diffraction density */
  guillocheFreq: number;
  /** Optional starlight diamond glint weight (0..1) */
  starlight: number;
}

export interface CardBackEdition {
  id: CardBackId;
  tier: CardBackTier;
  labelCn: string;
  labelEn: string;
  taglineCn: string;
  rareBadge?: CardBackRareBadge;
  rareCode?: string;
  palette: CardBackPalette;
  shader: CardBackShaderStyle;
}

export const CARD_BACK_EDITIONS: Record<CardBackId, CardBackEdition> = {
  /* -------------------------------------------------------------------------
   * 8 ATELIER STANDARD EDITIONS (典藏常驻款)
   * ----------------------------------------------------------------------- */
  'celestial-astrolabe': {
    id: 'celestial-astrolabe',
    tier: 'atelier',
    labelCn: '星海星盘',
    labelEn: 'Celestial Astrolabe',
    taglineCn: '皇家靛蓝 · 精雕黄铜星仪',
    palette: {
      stock: '#1650be',
      stockDeep: '#0d3484',
      stockPattern: '#2b6ae0',
      foil: '#ffdb83',
      foilBright: '#fff4cf',
      foilMuted: '#c9e8ff',
      gem: '#68d6ff',
      gemLight: '#f6fbff',
      plateBg: '#0f3a90',
      plateInk: '#f6fbff',
      plateSub: '#ffdb83',
      stockInk: '#ffdb83',
      rimStroke: '#ffdb83',
    },
    shader: {
      rareMode: 0,
      foilTintA: '#ffe18c',
      foilTintB: '#8ee2ff',
      rimMetal: '#f5d98a',
      rimGroove: '#0b255c',
      edgeHex: 0xd6c086,
      iridescence: 0.42,
      foilSheen: 0.96,
      reliefStrength: 0.85,
      stockGrain: 0.22,
      guillocheFreq: 260,
      starlight: 0.12,
    },
  },
  'kyoto-urushi': {
    id: 'kyoto-urushi',
    tier: 'atelier',
    labelCn: '漆金青海',
    labelEn: 'Kyoto Urushi',
    taglineCn: '黑曜大漆 · 莳绘青海波纹',
    palette: {
      stock: '#111521',
      stockDeep: '#090c14',
      stockPattern: '#283046',
      foil: '#f0c464',
      foilBright: '#fff1c6',
      foilMuted: '#b8944a',
      gem: '#d93a49',
      gemLight: '#ff969e',
      plateBg: '#0b0e17',
      plateInk: '#faf3e4',
      plateSub: '#f0c464',
      stockInk: '#f0c464',
      rimStroke: '#f0c464',
    },
    shader: {
      rareMode: 0,
      foilTintA: '#ffd473',
      foilTintB: '#ff8a6b',
      rimMetal: '#e8bf62',
      rimGroove: '#07090f',
      edgeHex: 0xd8b45c,
      iridescence: 0.28,
      foilSheen: 1.08,
      reliefStrength: 0.98,
      stockGrain: 0.14,
      guillocheFreq: 310,
      starlight: 0.08,
    },
  },
  'velvet-crimson': {
    id: 'velvet-crimson',
    tier: 'atelier',
    labelCn: '绯绒宫殿',
    labelEn: 'Imperial Velvet',
    taglineCn: '宫廷酒红 · 巴洛克香槟鎏金',
    palette: {
      stock: '#761426',
      stockDeep: '#4d0a17',
      stockPattern: '#942136',
      foil: '#f7d688',
      foilBright: '#fff5d8',
      foilMuted: '#dfa97c',
      gem: '#f0b844',
      gemLight: '#fff7e5',
      plateBg: '#530c1a',
      plateInk: '#fff7ea',
      plateSub: '#f7d688',
      stockInk: '#f7d688',
      rimStroke: '#f7d688',
    },
    shader: {
      rareMode: 0,
      foilTintA: '#fce097',
      foilTintB: '#ffb394',
      rimMetal: '#efd082',
      rimGroove: '#360711',
      edgeHex: 0xdfb970,
      iridescence: 0.3,
      foilSheen: 1.02,
      reliefStrength: 0.92,
      stockGrain: 0.36,
      guillocheFreq: 280,
      starlight: 0.08,
    },
  },
  'ivory-atelier': {
    id: 'ivory-atelier',
    tier: 'atelier',
    labelCn: '象牙高定',
    labelEn: 'Ivory Atelier',
    taglineCn: '棉纸压凹 · 古铜藏青藏书票',
    palette: {
      stock: '#f2ebe0',
      stockDeep: '#e2d6c3',
      stockPattern: '#c7b59a',
      foil: '#a87a2a',
      foilBright: '#d6ac56',
      foilMuted: '#687996',
      gem: '#c43748',
      gemLight: '#fffdf8',
      plateBg: '#192a47',
      plateInk: '#fbf6ec',
      plateSub: '#f2cf81',
      stockInk: '#192a47',
      rimStroke: '#b88934',
    },
    shader: {
      rareMode: 0,
      foilTintA: '#e0b760',
      foilTintB: '#9ebce8',
      rimMetal: '#c8a35a',
      rimGroove: '#213352',
      edgeHex: 0xcab07d,
      iridescence: 0.24,
      foilSheen: 0.86,
      reliefStrength: 1.05,
      stockGrain: 0.48,
      guillocheFreq: 240,
      starlight: 0.06,
    },
  },
  'celadon-jade': {
    id: 'celadon-jade',
    tier: 'atelier',
    labelCn: '翠玉镂窗',
    labelEn: 'Celadon Cloisonné',
    taglineCn: '孔雀翠玉 · 景泰蓝莲花镂阁',
    palette: {
      stock: '#0d4a44',
      stockDeep: '#07312d',
      stockPattern: '#1a665d',
      foil: '#ecd187',
      foilBright: '#fff7d6',
      foilMuted: '#88d6c8',
      gem: '#e86d3b',
      gemLight: '#eefcf8',
      plateBg: '#073530',
      plateInk: '#eefcf8',
      plateSub: '#ecd187',
      stockInk: '#ecd187',
      rimStroke: '#ecd187',
    },
    shader: {
      rareMode: 0,
      foilTintA: '#f5dc93',
      foilTintB: '#7bf0dc',
      rimMetal: '#e4ca82',
      rimGroove: '#062623',
      edgeHex: 0xc8c38c,
      iridescence: 0.48,
      foilSheen: 1.0,
      reliefStrength: 0.9,
      stockGrain: 0.2,
      guillocheFreq: 295,
      starlight: 0.14,
    },
  },
  'amethyst-cathedral': {
    id: 'amethyst-cathedral',
    tier: 'atelier',
    labelCn: '暮紫尖塔',
    labelEn: 'Amethyst Cathedral',
    taglineCn: '暮紫丝绒 · 哥特白金玫瑰窗',
    palette: {
      stock: '#2f1957',
      stockDeep: '#1d0e3a',
      stockPattern: '#4a2b82',
      foil: '#dfeaff',
      foilBright: '#ffffff',
      foilMuted: '#b79eff',
      gem: '#f26293',
      gemLight: '#ffe8f2',
      plateBg: '#201040',
      plateInk: '#f7f4ff',
      plateSub: '#d9e6ff',
      stockInk: '#dfeaff',
      rimStroke: '#dfeaff',
    },
    shader: {
      rareMode: 0,
      foilTintA: '#e4eeff',
      foilTintB: '#d1a8ff',
      rimMetal: '#d7e2f5',
      rimGroove: '#170a30',
      edgeHex: 0xc2cde0,
      iridescence: 0.56,
      foilSheen: 1.06,
      reliefStrength: 0.9,
      stockGrain: 0.24,
      guillocheFreq: 320,
      starlight: 0.18,
    },
  },
  'solaris-deco': {
    id: 'solaris-deco',
    tier: 'atelier',
    labelCn: '琥珀曜金',
    labelEn: 'Solaris Art Deco',
    taglineCn: '熔金琥珀 · 装饰艺术放射日轮',
    palette: {
      stock: '#783c10',
      stockDeep: '#4b2307',
      stockPattern: '#9c541d',
      foil: '#ffe08c',
      foilBright: '#fff8de',
      foilMuted: '#eab268',
      gem: '#e6503a',
      gemLight: '#fffaf0',
      plateBg: '#462006',
      plateInk: '#fffaf0',
      plateSub: '#ffe08c',
      stockInk: '#ffe08c',
      rimStroke: '#ffe08c',
    },
    shader: {
      rareMode: 0,
      foilTintA: '#ffe596',
      foilTintB: '#ffac63',
      rimMetal: '#f5d278',
      rimGroove: '#341604',
      edgeHex: 0xe0b560,
      iridescence: 0.34,
      foilSheen: 1.12,
      reliefStrength: 0.96,
      stockGrain: 0.18,
      guillocheFreq: 340,
      starlight: 0.12,
    },
  },
  'sakura-porcelain': {
    id: 'sakura-porcelain',
    tier: 'atelier',
    labelCn: '樱瓷霞染',
    labelEn: 'Sakura Porcelain',
    taglineCn: '釉彩霞粉 · 七宝纹樱瓣玫瑰金',
    palette: {
      stock: '#a34a66',
      stockDeep: '#762e46',
      stockPattern: '#bf6581',
      foil: '#fae0c2',
      foilBright: '#fff7ee',
      foilMuted: '#f4c0d0',
      gem: '#ffd79a',
      gemLight: '#fff8fa',
      plateBg: '#6c283e',
      plateInk: '#fff8fa',
      plateSub: '#fae0c2',
      stockInk: '#fff7ee',
      rimStroke: '#fae0c2',
    },
    shader: {
      rareMode: 0,
      foilTintA: '#fde3c8',
      foilTintB: '#ffb8d4',
      rimMetal: '#f0ccb6',
      rimGroove: '#4d1a2c',
      edgeHex: 0xdfb8b0,
      iridescence: 0.44,
      foilSheen: 0.96,
      reliefStrength: 0.86,
      stockGrain: 0.16,
      guillocheFreq: 270,
      starlight: 0.14,
    },
  },

  /* -------------------------------------------------------------------------
   * 4 VAULT COLLECTOR RARE EDITIONS (珍藏稀有版)
   * ----------------------------------------------------------------------- */
  'rare-eclipse-orrery': {
    id: 'rare-eclipse-orrery',
    tier: 'collector-rare',
    labelCn: '日蚀星仪',
    labelEn: 'Eclipse Orrery',
    taglineCn: '黑曜石天体仪 · 八相月轮与24K日冕',
    rareBadge: '珍藏限定',
    rareCode: 'LTD · I',
    palette: {
      stock: '#090c14',
      stockDeep: '#04060b',
      stockPattern: '#1b2236',
      foil: '#ffd978',
      foilBright: '#fff8dc',
      foilMuted: '#b8944b',
      gem: '#ff4e5c',
      gemLight: '#fff2cf',
      plateBg: '#06080f',
      plateInk: '#fff7e4',
      plateSub: '#ffd978',
      stockInk: '#ffd978',
      rimStroke: '#ffd978',
    },
    shader: {
      rareMode: 1,
      foilTintA: '#ffe285',
      foilTintB: '#ff7d61',
      rimMetal: '#ffd875',
      rimGroove: '#06080f',
      edgeHex: 0xf2c968,
      iridescence: 0.62,
      foilSheen: 1.38,
      reliefStrength: 1.24,
      stockGrain: 0.12,
      guillocheFreq: 420,
      starlight: 0.44,
    },
  },
  'rare-imperial-phoenix': {
    id: 'rare-imperial-phoenix',
    tier: 'collector-rare',
    labelCn: '金凤御玺',
    labelEn: 'Imperial Phoenix',
    taglineCn: '朱砂回纹御框 · 点翠鎏金凤羽',
    rareBadge: '秘稀典藏',
    rareCode: 'SEC · II',
    palette: {
      stock: '#660c1d',
      stockDeep: '#3c0510',
      stockPattern: '#87182c',
      foil: '#ffe184',
      foilBright: '#fffbe0',
      foilMuted: '#d9a455',
      gem: '#2fd4c6',
      gemLight: '#aefaf2',
      plateBg: '#420612',
      plateInk: '#fff8eb',
      plateSub: '#ffe184',
      stockInk: '#ffe184',
      rimStroke: '#ffe184',
    },
    shader: {
      rareMode: 2,
      foilTintA: '#ffe894',
      foilTintB: '#48f2df',
      rimMetal: '#ffde82',
      rimGroove: '#2d040c',
      edgeHex: 0xf0c766,
      iridescence: 0.78,
      foilSheen: 1.42,
      reliefStrength: 1.28,
      stockGrain: 0.24,
      guillocheFreq: 390,
      starlight: 0.36,
    },
  },
  'rare-prism-seraph': {
    id: 'rare-prism-seraph',
    tier: 'collector-rare',
    labelCn: '白金棱镜',
    labelEn: 'Seraphim Prism',
    taglineCn: '贝母珠光棱格 · 十二芒星钻镶嵌',
    rareBadge: '曜世珍稀',
    rareCode: 'PRM · III',
    palette: {
      stock: '#eef4fc',
      stockDeep: '#d5e4f7',
      stockPattern: '#b9d1ef',
      foil: '#d4a33c',
      foilBright: '#ffffff',
      foilMuted: '#4e74b5',
      gem: '#5ad8ff',
      gemLight: '#ffffff',
      plateBg: '#142c5c',
      plateInk: '#f8fbff',
      plateSub: '#ffe294',
      stockInk: '#142c5c',
      rimStroke: '#d4a33c',
    },
    shader: {
      rareMode: 3,
      foilTintA: '#fff0b8',
      foilTintB: '#8ee8ff',
      rimMetal: '#eef5ff',
      rimGroove: '#1d3b75',
      edgeHex: 0xe6eefc,
      iridescence: 1.05,
      foilSheen: 1.32,
      reliefStrength: 1.18,
      stockGrain: 0.18,
      guillocheFreq: 360,
      starlight: 0.72,
    },
  },
  'rare-astral-sovereign': {
    id: 'rare-astral-sovereign',
    tier: 'collector-rare',
    labelCn: '星穹神谕',
    labelEn: 'Astral Sovereign',
    taglineCn: '深空星图十二芒 · 极光棱彩神谕',
    rareBadge: '神话绝版',
    rareCode: 'MYT · IV',
    palette: {
      stock: '#0d1433',
      stockDeep: '#060a1f',
      stockPattern: '#1f2d66',
      foil: '#ffe492',
      foilBright: '#ffffff',
      foilMuted: '#88b4ff',
      gem: '#c384ff',
      gemLight: '#7ceeff',
      plateBg: '#080d24',
      plateInk: '#f8fbff',
      plateSub: '#ffe492',
      stockInk: '#ffe492',
      rimStroke: '#ffe492',
    },
    shader: {
      rareMode: 4,
      foilTintA: '#ffe89c',
      foilTintB: '#8aeaff',
      rimMetal: '#f5dc90',
      rimGroove: '#060a1f',
      edgeHex: 0xe8c982,
      iridescence: 1.25,
      foilSheen: 1.48,
      reliefStrength: 1.3,
      stockGrain: 0.1,
      guillocheFreq: 450,
      starlight: 0.85,
    },
  },
};

export const ATELIER_CARD_BACKS: readonly CardBackEdition[] = [
  CARD_BACK_EDITIONS['celestial-astrolabe'],
  CARD_BACK_EDITIONS['kyoto-urushi'],
  CARD_BACK_EDITIONS['velvet-crimson'],
  CARD_BACK_EDITIONS['ivory-atelier'],
  CARD_BACK_EDITIONS['celadon-jade'],
  CARD_BACK_EDITIONS['amethyst-cathedral'],
  CARD_BACK_EDITIONS['solaris-deco'],
  CARD_BACK_EDITIONS['sakura-porcelain'],
];

export const COLLECTOR_RARE_CARD_BACKS: readonly CardBackEdition[] = [
  CARD_BACK_EDITIONS['rare-eclipse-orrery'],
  CARD_BACK_EDITIONS['rare-imperial-phoenix'],
  CARD_BACK_EDITIONS['rare-prism-seraph'],
  CARD_BACK_EDITIONS['rare-astral-sovereign'],
];

export const ALL_CARD_BACKS: readonly CardBackEdition[] = [
  ...COLLECTOR_RARE_CARD_BACKS,
  ...ATELIER_CARD_BACKS,
];

export function isCardBackId(value: unknown): value is CardBackId {
  return typeof value === 'string' && Object.hasOwn(CARD_BACK_EDITIONS, value);
}

function fnv1a(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : '1650be';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) * 0.5;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: (h * 60) % 360, s, l };
}

/**
 * Deterministic, colour-harmonious curated default card back resolver across all 352 cards.
 * - CHASE cards receive one of the 4 exclusive Collector Rare editions (`collector-rare`),
 *   matched to the artwork's palette mood while preserving rich variety across adjacent cards.
 * - SR / SSR / R cards receive one of the 8 Atelier Standard editions (`atelier`),
 *   harmonised to their palette & motif so every pack feels alive and collectible.
 */
export function resolveDefaultCardBack(card: ParallaxCardItem): CardBackEdition {
  if (card.cardBackId && isCardBackId(card.cardBackId)) {
    return CARD_BACK_EDITIONS[card.cardBackId];
  }

  const key = card.collectionKey || card.coverImageSrc || card.id;
  const hash = fnv1a(key);
  const accentHsl = hexToHsl(card.palette?.accent ?? '#1650be');
  const bgHsl = hexToHsl(card.palette?.bgTop ?? '#1650be');
  const isChase = card.rarity === 'CHASE' || Boolean(card.isChase);

  if (isChase) {
    // Pair palette mood with deterministic artwork hash so the same print always keeps its back
    // across theme packs & character packs while all 4 Collector Rare backs shine evenly.
    let pool: readonly CollectorRareCardBackId[];
    if (bgHsl.l > 0.76) {
      pool = ['rare-prism-seraph', 'rare-astral-sovereign', 'rare-prism-seraph', 'rare-eclipse-orrery'];
    } else if (accentHsl.h < 24 || accentHsl.h >= 342) {
      pool = ['rare-imperial-phoenix', 'rare-eclipse-orrery', 'rare-imperial-phoenix', 'rare-prism-seraph'];
    } else if (accentHsl.h >= 24 && accentHsl.h < 75) {
      pool = ['rare-eclipse-orrery', 'rare-imperial-phoenix', 'rare-prism-seraph', 'rare-astral-sovereign'];
    } else if (accentHsl.h >= 150 && accentHsl.h < 235) {
      pool = ['rare-astral-sovereign', 'rare-prism-seraph', 'rare-eclipse-orrery', 'rare-astral-sovereign'];
    } else {
      pool = ['rare-astral-sovereign', 'rare-eclipse-orrery', 'rare-prism-seraph', 'rare-imperial-phoenix'];
    }
    const id = pool[hash % pool.length];
    return CARD_BACK_EDITIONS[id];
  }

  // Standard SR / SSR / R cards: all 8 Atelier editions harmonised to hue & tone with balanced spread
  let pool: readonly AtelierCardBackId[];
  if (accentHsl.h < 18 || accentHsl.h >= 345) {
    pool = ['velvet-crimson', 'sakura-porcelain', 'kyoto-urushi', 'velvet-crimson', 'ivory-atelier'];
  } else if (accentHsl.h >= 18 && accentHsl.h < 58) {
    pool = ['solaris-deco', 'ivory-atelier', 'kyoto-urushi', 'solaris-deco', 'velvet-crimson'];
  } else if (accentHsl.h >= 58 && accentHsl.h < 178) {
    pool = ['celadon-jade', 'celestial-astrolabe', 'ivory-atelier', 'celadon-jade', 'kyoto-urushi'];
  } else if (accentHsl.h >= 178 && accentHsl.h < 238) {
    pool = ['celestial-astrolabe', 'celadon-jade', 'ivory-atelier', 'celestial-astrolabe', 'kyoto-urushi'];
  } else if (accentHsl.h >= 238 && accentHsl.h < 304) {
    pool = ['amethyst-cathedral', 'celestial-astrolabe', 'sakura-porcelain', 'amethyst-cathedral', 'kyoto-urushi'];
  } else {
    pool = ['sakura-porcelain', 'velvet-crimson', 'amethyst-cathedral', 'sakura-porcelain', 'ivory-atelier'];
  }
  // High-key pale backgrounds gently favour porcelain/ivory/celadon, while noir favours urushi/cathedral
  if (bgHsl.l > 0.84 && hash % 3 === 0) {
    const airy: readonly AtelierCardBackId[] = ['ivory-atelier', 'sakura-porcelain', 'celadon-jade'];
    return CARD_BACK_EDITIONS[airy[(hash >>> 3) % airy.length]];
  }
  if (bgHsl.l < 0.16 && hash % 3 === 0) {
    const noir: readonly AtelierCardBackId[] = ['kyoto-urushi', 'amethyst-cathedral', 'velvet-crimson'];
    return CARD_BACK_EDITIONS[noir[(hash >>> 3) % noir.length]];
  }
  const id = pool[hash % pool.length];
  return CARD_BACK_EDITIONS[id];
}

/**
 * Picks one uniform card back for a MatchRoom board so all unrevealed tiles remain fair
 * while daily challenges and fresh rounds cycle through all 12 luxury card back designs.
 */
export function resolveMatchBoardCardBack(seed: string): CardBackEdition {
  const idx = fnv1a('match-board:' + seed) % ALL_CARD_BACKS.length;
  return ALL_CARD_BACKS[idx];
}
