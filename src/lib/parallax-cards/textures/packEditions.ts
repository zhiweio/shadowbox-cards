/**
 * Curated collector booster-pack foil editions: 8 museum-grade metallic packaging
 * stocks with bespoke architectural framing motifs, high-contrast ink systems,
 * and physically differentiated PBR material responses.
 */
import type { ParallaxPackId } from '../presets/sevenPacksCatalog';
import type { PackThemeConfig } from '../types';

export type PackFoilEditionId =
  | 'cobalt-celestial'
  | 'obsidian-urushi'
  | 'crimson-imperial'
  | 'ivory-atelier'
  | 'emerald-jade'
  | 'amethyst-velvet'
  | 'amber-solaris'
  | 'pearl-sakura';

export type PackMotifArchetype =
  | 'astrolabe'
  | 'urushi-wave'
  | 'palace-arch'
  | 'atelier-mat'
  | 'botanical-trellis'
  | 'prism-cathedral'
  | 'solaris-rays'
  | 'sakura-arch';

export interface PackFoilEdition {
  id: PackFoilEditionId;
  labelCn: string;
  motif: PackMotifArchetype;
  /** Primary foil pouch base colour */
  stock: string;
  /** Deeper stock tone for crimp valleys & recessed architectural ribs */
  stockDeep: string;
  /** Metallic hot-foil trim & frame stamping colour */
  trim: string;
  /** Secondary bright specular ink (stars, hairline inner rules) */
  paper: string;
  /** Jewel / wax / hanko focal accent */
  accent: string;
  /** Subtle motif filigree ink drawn over the stock */
  patternInk: string;
  /** Nameplate plaque background (always high contrast with plateInk) */
  plateFill: string;
  /** Nameplate primary CJK title colour */
  plateInk: string;
  /** Nameplate metadata / code colour */
  plateSubInk: string;
  /** Crimp metallic ridge colour */
  crimpRidge: string;
  /** Crimp valley tint */
  crimpValley: string;
  /** Rear folded back-fin base colour */
  backFinHex: string;
  /** Physically differentiated PBR material tuning */
  pbr: {
    baseRough: number;
    baseMetal: number;
    clearcoat: number;
    clearcoatRoughness: number;
    iridescence: number;
    iriMin: number;
    iriMax: number;
    envIntensity: number;
  };
}

export const PACK_FOIL_EDITIONS: Record<PackFoilEditionId, PackFoilEdition> = {
  'cobalt-celestial': {
    id: 'cobalt-celestial',
    labelCn: '星海靛蓝箔',
    motif: 'astrolabe',
    stock: '#1650be',
    stockDeep: '#0e3788',
    trim: '#ffdb83',
    paper: '#f6fbff',
    accent: '#ff635c',
    patternInk: '#d8ecff',
    plateFill: '#103b94',
    plateInk: '#f6fbff',
    plateSubInk: '#ffdb83',
    crimpRidge: '#ffdb83',
    crimpValley: '#123e96',
    backFinHex: '#15449e',
    pbr: {
      baseRough: 104,
      baseMetal: 152,
      clearcoat: 0.52,
      clearcoatRoughness: 0.22,
      iridescence: 0.56,
      iriMin: 160,
      iriMax: 440,
      envIntensity: 1.2,
    },
  },
  'obsidian-urushi': {
    id: 'obsidian-urushi',
    labelCn: '黑曜漆金箔',
    motif: 'urushi-wave',
    stock: '#121622',
    stockDeep: '#090c14',
    trim: '#f3c969',
    paper: '#faf4e6',
    accent: '#e84552',
    patternInk: '#d6b468',
    plateFill: '#0b0e18',
    plateInk: '#faf4e6',
    plateSubInk: '#f3c969',
    crimpRidge: '#f3c969',
    crimpValley: '#111520',
    backFinHex: '#1d2233',
    pbr: {
      baseRough: 138,
      baseMetal: 112,
      clearcoat: 0.68,
      clearcoatRoughness: 0.16,
      iridescence: 0.4,
      iriMin: 180,
      iriMax: 380,
      envIntensity: 1.26,
    },
  },
  'crimson-imperial': {
    id: 'crimson-imperial',
    labelCn: '绯红鎏金箔',
    motif: 'palace-arch',
    stock: '#84182a',
    stockDeep: '#5b0e1b',
    trim: '#f8d88a',
    paper: '#fff7ea',
    accent: '#f0b844',
    patternInk: '#ffdba2',
    plateFill: '#5d0f1d',
    plateInk: '#fff7ea',
    plateSubInk: '#f8d88a',
    crimpRidge: '#f8d88a',
    crimpValley: '#691221',
    backFinHex: '#731627',
    pbr: {
      baseRough: 96,
      baseMetal: 164,
      clearcoat: 0.56,
      clearcoatRoughness: 0.2,
      iridescence: 0.48,
      iriMin: 210,
      iriMax: 470,
      envIntensity: 1.22,
    },
  },
  'ivory-atelier': {
    id: 'ivory-atelier',
    labelCn: '象牙高定箔',
    motif: 'atelier-mat',
    stock: '#f2ebe0',
    stockDeep: '#dfd3c0',
    trim: '#b88934',
    paper: '#fffdf8',
    accent: '#c83b4a',
    patternInk: '#9c7c46',
    plateFill: '#1a2944',
    plateInk: '#fbf6ec',
    plateSubInk: '#f2cf81',
    crimpRidge: '#d8b060',
    crimpValley: '#cabba3',
    backFinHex: '#c9bba4',
    pbr: {
      baseRough: 154,
      baseMetal: 68,
      clearcoat: 0.42,
      clearcoatRoughness: 0.26,
      iridescence: 0.34,
      iriMin: 240,
      iriMax: 420,
      envIntensity: 1.08,
    },
  },
  'emerald-jade': {
    id: 'emerald-jade',
    labelCn: '翠玉鎏青箔',
    motif: 'botanical-trellis',
    stock: '#0d4d46',
    stockDeep: '#083430',
    trim: '#ecd289',
    paper: '#eefcf8',
    accent: '#e86c3a',
    patternInk: '#9be2d5',
    plateFill: '#083732',
    plateInk: '#eefcf8',
    plateSubInk: '#ecd289',
    crimpRidge: '#ecd289',
    crimpValley: '#0a3d38',
    backFinHex: '#0e4740',
    pbr: {
      baseRough: 94,
      baseMetal: 172,
      clearcoat: 0.58,
      clearcoatRoughness: 0.19,
      iridescence: 0.62,
      iriMin: 150,
      iriMax: 460,
      envIntensity: 1.24,
    },
  },
  'amethyst-velvet': {
    id: 'amethyst-velvet',
    labelCn: '暮紫星曜箔',
    motif: 'prism-cathedral',
    stock: '#341d5e',
    stockDeep: '#211140',
    trim: '#e2ecff',
    paper: '#f7f4ff',
    accent: '#f26293',
    patternInk: '#d2bfff',
    plateFill: '#241245',
    plateInk: '#f7f4ff',
    plateSubInk: '#d9e6ff',
    crimpRidge: '#e2ecff',
    crimpValley: '#28154a',
    backFinHex: '#351f5c',
    pbr: {
      baseRough: 78,
      baseMetal: 196,
      clearcoat: 0.62,
      clearcoatRoughness: 0.16,
      iridescence: 0.74,
      iriMin: 140,
      iriMax: 520,
      envIntensity: 1.28,
    },
  },
  'amber-solaris': {
    id: 'amber-solaris',
    labelCn: '琥珀熔金箔',
    motif: 'solaris-rays',
    stock: '#854513',
    stockDeep: '#5b2d0a',
    trim: '#ffe190',
    paper: '#fffaf0',
    accent: '#e84c3d',
    patternInk: '#ffe6a8',
    plateFill: '#4d2408',
    plateInk: '#fffaf0',
    plateSubInk: '#ffe190',
    crimpRidge: '#ffe190',
    crimpValley: '#64320c',
    backFinHex: '#733b11',
    pbr: {
      baseRough: 84,
      baseMetal: 192,
      clearcoat: 0.58,
      clearcoatRoughness: 0.18,
      iridescence: 0.46,
      iriMin: 200,
      iriMax: 430,
      envIntensity: 1.24,
    },
  },
  'pearl-sakura': {
    id: 'pearl-sakura',
    labelCn: '樱瓷霞粉箔',
    motif: 'sakura-arch',
    stock: '#b85d76',
    stockDeep: '#8c3d54',
    trim: '#fae0c2',
    paper: '#fff8fa',
    accent: '#e84c66',
    patternInk: '#ffe7ee',
    plateFill: '#742d44',
    plateInk: '#fff8fa',
    plateSubInk: '#fae0c2',
    crimpRidge: '#fae0c2',
    crimpValley: '#93415a',
    backFinHex: '#9c4a63',
    pbr: {
      baseRough: 100,
      baseMetal: 148,
      clearcoat: 0.54,
      clearcoatRoughness: 0.21,
      iridescence: 0.58,
      iriMin: 190,
      iriMax: 460,
      envIntensity: 1.18,
    },
  },
};

const PACK_EDITION_BY_ID: Partial<Record<ParallaxPackId, PackFoilEditionId>> = {
  // Row 1
  swim: 'cobalt-celestial',
  'zzz-grace': 'amber-solaris',
  'zzz-rina': 'amethyst-velvet',
  'zzz-yanagi': 'obsidian-urushi',
  // Row 2
  'zzz-pulchra': 'crimson-imperial',
  'zzz-yixuan': 'ivory-atelier',
  'gi-anastasya': 'cobalt-celestial',
  'gi-danica': 'emerald-jade',
  // Row 3
  'gi-nicole': 'pearl-sakura',
  'gi-zibai': 'obsidian-urushi',
  'gi-nefer': 'emerald-jade',
  'gi-lauma': 'ivory-atelier',
  // Row 4
  'gi-mavuika': 'crimson-imperial',
  'gi-chasca': 'amethyst-velvet',
  'gi-xilonen': 'amber-solaris',
  'gi-clorinde': 'obsidian-urushi',
  // Row 5
  'gi-dehya': 'amber-solaris',
  'gi-yelan': 'cobalt-celestial',
  'gi-yae-miko': 'pearl-sakura',
  'gi-raiden-shogun': 'amethyst-velvet',
  // Row 6
  'gi-jean': 'ivory-atelier',
  celestial: 'cobalt-celestial',
  'leg-couture': 'crimson-imperial',
  'all-new-21': 'emerald-jade',
  // Row 7
  'all-new-chase': 'amber-solaris',
  'latest-duo': 'ivory-atelier',
  shizuka: 'pearl-sakura',
  nami: 'cobalt-celestial',
  // Row 8
  miyabi: 'obsidian-urushi',
  yor: 'crimson-imperial',
  janedoe: 'amethyst-velvet',
  evelyn: 'amber-solaris',
  // Row 9
  zhuyuan: 'cobalt-celestial',
  trigger: 'emerald-jade',
  'all-chase': 'crimson-imperial',
  'all-noir': 'obsidian-urushi',
  // Row 10
  'all-pure': 'ivory-atelier',
};

const EDITION_CYCLE: readonly PackFoilEditionId[] = [
  'cobalt-celestial',
  'obsidian-urushi',
  'crimson-imperial',
  'ivory-atelier',
  'emerald-jade',
  'amethyst-velvet',
  'amber-solaris',
  'pearl-sakura',
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Resolve the curated foil packaging edition for a pack ID or theme config. */
export function resolvePackFoilEdition(
  packId?: ParallaxPackId | string,
  theme?: PackThemeConfig,
): PackFoilEdition {
  if (packId && packId in PACK_EDITION_BY_ID) {
    const id = PACK_EDITION_BY_ID[packId as ParallaxPackId]!;
    return PACK_FOIL_EDITIONS[id];
  }
  const key = packId || theme?.sealBadge || theme?.seriesCode || theme?.cnSeriesLabel || 'celestial';
  const id = EDITION_CYCLE[hashString(key) % EDITION_CYCLE.length];
  return PACK_FOIL_EDITIONS[id];
}
