/**
 * @parallax-cards/ui — Public TypeScript Types
 * Reusable 3D WebGL Parallax Card Gallery, Deformable Foil Booster Pack,
 * 6 Pluggable 3D Rip VFX Schemes, 11 Real-Time Foil Crafts, Optical Loupe,
 * 3D/2D Toggle, Fake-out Upgrade, Laser Grading & Graded Acrylic Slab Library.
 */

import type { CardBackId } from './textures/cardBackEditions';

export type CardRarity = 'R' | 'SR' | 'SSR' | 'CHASE';

export type CardCategory = 'base' | 'editorial' | 'swim' | 'poster';

export type StudioThemeMode = 'gallery' | 'obsidian';

export type CardRenderMode = '3d' | '2d';

export type RipVfxArchetype =
  | 'classic'
  | 'slash'
  | 'lightning'
  | 'voxel'
  | 'crystal'
  | 'vortex';

export type CardFxProfile =
  | 'neon-sweep'
  | 'alley-confetti'
  | 'sky-motes'
  | 'vault-sparks'
  | 'ember-landing'
  | 'dragon-aura'
  | 'glass-clock'
  | 'star-prism'
  | 'golden-foil'
  | 'blossom-parade'
  | 'ash-spire';

export type CardFoilFinish =
  | 'enamel'
  | 'prism'
  | 'brushed-gold'
  | 'sparkle'
  | 'chase-engraved'
  | 'starlight'
  | 'cosmos'
  | 'qcsr'
  | 'etch'
  | 'rainbow'
  | 'ink-split';

export type PackBeat = 'sealed' | 'silver-mouth' | 'stack' | 'inspect' | 'slab';

export interface RipVfxMeta {
  id: RipVfxArchetype;
  icon: string;
  label: string;
  en: string;
  accent: string;
  hint: string;
}

export const RIP_VFX_OPTIONS: ReadonlyArray<RipVfxMeta> = [
  {
    id: 'slash',
    icon: 'slash',
    label: '居合斩裂',
    en: 'Iaido Slash',
    accent: '#e6335f',
    hint: '31° 弧形刃光切开包体并沿斜线错位滑离',
  },
  {
    id: 'lightning',
    icon: 'lightning',
    label: '雷击召唤',
    en: 'Fractal Lightning',
    accent: '#46c8f5',
    hint: '三道分形电弧劈落并触发角色剪影闪现',
  },
  {
    id: 'voxel',
    icon: 'voxel',
    label: '体素重组',
    en: '352 Voxel Matrix',
    accent: '#7c8cff',
    hint: '352 块色彩体素爆裂重组并逐行扫描还原',
  },
  {
    id: 'crystal',
    icon: 'crystal',
    label: '封印碎裂',
    en: 'Crystal Shatter',
    accent: '#e0ad42',
    hint: '十字裂隙扩展后 72 面黑金棱晶四向崩解',
  },
  {
    id: 'vortex',
    icon: 'vortex',
    label: '维度星门',
    en: 'Singularity Gate',
    accent: '#8cbef8',
    hint: '六道螺旋向心坍缩后释放八射线星尘脉冲',
  },
  {
    id: 'classic',
    icon: 'classic',
    label: '经典银口',
    en: 'Classic Silver',
    accent: '#d93860',
    hint: '物理压纹撕条卷曲剥离，手动抽出银色内口闪卡',
  },
];

export interface FoilCraftMeta {
  id: CardFoilFinish;
  label: string;
  en: string;
}

export const FOIL_CRAFT_OPTIONS: ReadonlyArray<FoilCraftMeta> = [
  { id: 'enamel', label: '珐琅星闪', en: 'Enamel Holo' },
  { id: 'qcsr', label: '25th 彩钻', en: 'Quarter Century' },
  { id: 'starlight', label: '星芒镭射', en: 'Starlight Laser' },
  { id: 'cosmos', label: '复古圆斑', en: 'Cosmos Orbs' },
  { id: 'etch', label: 'SAR 微蚀刻', en: 'SAR Micro-Etch' },
  { id: 'brushed-gold', label: '拉丝鎏金', en: 'Brushed 24K' },
  { id: 'rainbow', label: '彩虹秘稀', en: 'Secret Rainbow' },
  { id: 'chase-engraved', label: '径向微雕', en: 'Radial Chase' },
  { id: 'ink-split', label: '水墨彩绘', en: 'Comic Ink Split' },
  { id: 'prism', label: '棱镜折光', en: 'Prism' },
  { id: 'sparkle', label: '碎钻闪粉', en: 'Sparkle' },
];

export interface CloseupCropRect {
  /** Normalized center X (0..1) of the closeup focal anchor */
  cx: number;
  /** Normalized center Y (0..1) of the closeup focal anchor (top-down UV: 0 = top, 1 = bottom) */
  cy: number;
  /** Zoom factor of closeup crop (e.g. 0.42 shows ~42% width of card) */
  span: number;
}

export interface CardPalette {
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  accent: string;
  accentSecondary: string;
  ink: string;
  foilTint: number;
  foilWeight: number;
}

export interface ParallaxCardItem {
  id: string;
  /** First published cover URL, shared by subsequent printings and anthology copies. */
  collectionKey?: string;
  number: number;
  code: string;
  title: string;
  subtitle?: string;
  series: string;
  rarity: CardRarity;
  category?: CardCategory;
  isChase?: boolean;
  foregroundImageSrc?: string;
  backgroundImageSrc?: string;
  midgroundImageSrc?: string;
  /** Plane 4 (Z = +0.52): Extreme near foreground framing (petals, ink arcs, ribbons, crystal shards) */
  extremeForegroundImageSrc?: string;
  /** Face-protected 24K gold foil lineart contour mask registered 1:1 to foregroundImageSrc */
  lineartImageSrc?: string;
  /** Plane 5 (Z = 0.00): Zero-parallax luxury museum/TCG gold-foil surface glass typography */
  typographyImageSrc?: string;
  /** Multiplies 3D shadowbox depth shift (1.0 = legacy 2-layer, 2.25 = true 5-plane shadowbox) */
  parallaxDepth?: number;
  coverImageSrc?: string;
  foregroundFit?: 'exact' | 'contain-figure';
  fxProfile: CardFxProfile;
  foilFinish?: CardFoilFinish;
  /** Optional explicit curated collector card back edition ID */
  cardBackId?: CardBackId;
  closeupCrop?: CloseupCropRect;
  palette: CardPalette;
  sceneMotif?:
    | 'corridor'
    | 'alley'
    | 'mecha'
    | 'heist'
    | 'fire-bloom'
    | 'dragon'
    | 'hour-lab'
    | 'morningstar'
    | 'golden-bird'
    | 'procession'
    | 'ash-spire';
}

export interface PackThemeConfig {
  coverCardIndex?: number;
  /** Curated card indices for the Beat 1 multi-edition cover carousel (`‹ / ›`) */
  coverEditions?: number[];
  seriesCode?: string;
  accentRose?: string;
  inkColor?: string;
  slabSeriesLabel?: string;
  /** Short uppercase badge rendered on 3D wax seal & voxel chrome title (e.g. 'DECOY', 'FROST') */
  sealBadge?: string;
  /** Single CJK seal character for Urushi lacquer Hanko stamp (e.g. '棘', '雅', '魅') */
  hankoChar?: string;
  /** Spaced CJK series title for foil pack banners (e.g. '霜 刃 狐 影') */
  cnSeriesLabel?: string;
  defaultRipVfx?: RipVfxArchetype;
}

export interface TiltVector {
  x: number;
  y: number;
}

export interface ParallaxCardGridProps {
  cards: ParallaxCardItem[];
  flippedIds?: ReadonlySet<string>;
  defaultFlippedIds?: string[];
  onFlipChange?: (card: ParallaxCardItem, flipped: boolean) => void;
  onInspectCard?: (card: ParallaxCardItem) => void;
  /** Whether primary click on a card opens inspect/spotlight or flips in place (default 'flip') */
  primaryClickAction?: 'flip' | 'inspect';
  studioTheme?: StudioThemeMode;
  renderMode?: CardRenderMode;
  showTypography?: boolean;
  foilOverride?: CardFoilFinish | null;
  soundEnabled?: boolean;
  gyroEnabled?: boolean;
  enableInspectAction?: boolean;
  className?: string;
}

export interface ParallaxPackExperienceProps {
  packId?: string;
  cards: ParallaxCardItem[];
  packTheme?: PackThemeConfig;
  /** Standalone foil wrapper. The host owns the draw and post-tear interaction. */
  wrapper?: {
    controlsRef: { current: { open: () => void; reset: () => void } | null };
    coverIndex: number;
    paused: boolean;
    onRip: () => void;
  };
  onWebGLUnavailable?: () => void;
  initialBeat?: PackBeat;
  /** Selected 3D Rip VFX scheme (default 'slash' or packTheme.defaultRipVfx) */
  ripVfx?: RipVfxArchetype;
  onRipVfxChange?: (vfx: RipVfxArchetype) => void;
  studioTheme?: StudioThemeMode;
  renderMode?: CardRenderMode;
  showTypography?: boolean;
  /** Optional foil craft override during inspect/stack showcase */
  foilOverride?: CardFoilFinish | null;
  /** Trigger fake-out R->CHASE shimmer upgrade when reaching the Chase card (default true) */
  enableFakeoutUpgrade?: boolean;
  demoRunning?: boolean;
  onDemoRunningChange?: (running: boolean) => void;
  onBeatChange?: (beat: PackBeat, activeIndex: number) => void;
  onComplete?: (chaseCard: ParallaxCardItem) => void;
  soundEnabled?: boolean;
  gyroEnabled?: boolean;
  showPhaseHud?: boolean;
  hideChrome?: boolean;
  className?: string;
}

export interface ParallaxCardViewerProps {
  card: ParallaxCardItem;
  encased?: boolean;
  deckSize?: number;
  backMode?: 'closeup' | 'collector-back';
  flipped?: boolean;
  onFlippedChange?: (flipped: boolean) => void;
  /** Live override for real-time 11-craft foil selector */
  foilOverride?: CardFoilFinish | null;
  /** Live override for curated collector card back edition */
  backOverride?: CardBackId | null;
  /** Real-time 3D WebGL vs pure 2D flat card comparison toggle */
  renderMode?: CardRenderMode;
  /** Toggle zero-parallax glass surface typography overlay (default true) */
  showTypography?: boolean;
  /** Enable 2.38x Optical Jeweler's Loupe magnifier under pointer */
  loupeEnabled?: boolean;
  /** Camera framing density:
   * - 'vitrine'  : poised museum framing (~68% stage height, generous margin for tilt & backdrop)
   * - 'standard' : balanced standalone widget (~74% stage height)
   * - 'cinema'   : closer showcase framing (~78% stage height)
   * - 'album'    : commanding print-album showcase (~84% stage height, no astrolabe compass)
   */
  framing?: 'standard' | 'vitrine' | 'cinema' | 'album';
  /** Optional vertical resting offset in world units so full-bleed stages optically center above bottom docks */
  centerOffsetY?: number;
  /** Enable smooth 3D camera dolly zoom (wheel, trackpad pinch, touch pinch, double-click & pan) */
  enableZoom?: boolean;
  /** Controlled optical zoom factor (1.0 = poised vitrine rest, 0.55..2.60) */
  zoom?: number;
  minZoom?: number;
  maxZoom?: number;
  /** Callback fired as the user smoothly zooms via wheel, pinch, or double-click */
  onZoomChange?: (
    zoom: number,
    meta?: { source: 'wheel' | 'pinch' | 'dblclick' | 'reset'; isAtDetent?: boolean },
  ) => void;
  /** Optional subtle normalized pointer X (-1..1) stream for kinetic backdrop coupling */
  onPointerParallax?: (nx: number) => void;
  studioTheme?: StudioThemeMode;
  soundEnabled?: boolean;
  gyroEnabled?: boolean;
  interactive?: boolean;
  className?: string;
}
