/**
 * @parallax-cards/ui — Public TypeScript Types
 * Reusable 3D WebGL Parallax Card Gallery, Deformable Foil Booster Pack,
 * 6 Pluggable 3D Rip VFX Schemes, 11 Real-Time Foil Crafts, Optical Loupe,
 * 3D/2D Toggle, Fake-out Upgrade, Laser Grading & Graded Acrylic Slab Library.
 */

export type CardRarity = 'R' | 'SR' | 'SSR' | 'CHASE';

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
    icon: '⚔',
    label: '居合斩裂',
    en: 'Iaido Slash',
    accent: '#ff385c',
    hint: '31° 弧形斩击刃光 + 断层火花 + 包体错位滑开',
  },
  {
    id: 'lightning',
    icon: '⚡',
    label: '雷击召唤',
    en: 'Fractal Lightning',
    accent: '#5ce1ff',
    hint: '3 道 24fps 分形闪电劈落 + 角色剪影闪现 + 冲击波',
  },
  {
    id: 'voxel',
    icon: '🧊',
    label: '体素重组',
    en: '352 Voxel Matrix',
    accent: '#7c8cff',
    hint: '352 块卡色 3D 体素炸裂重组 + 逐行去像素化扫描',
  },
  {
    id: 'crystal',
    icon: '✦',
    label: '封印碎裂',
    en: 'Crystal Shatter',
    accent: '#f5c451',
    hint: '十字封印裂隙 + 72 面黑金棱晶立体爆裂飞溅',
  },
  {
    id: 'vortex',
    icon: '◎',
    label: '维度星门',
    en: 'Singularity Gate',
    accent: '#9ecbff',
    hint: '6 条螺旋触手向心坍缩 + 8 射线铂金星尘爆发',
  },
  {
    id: 'classic',
    icon: '◈',
    label: '经典银口',
    en: 'Classic Silver',
    accent: '#ff235e',
    hint: '1:1 物理压纹撕条卷曲 + 银色褶皱内口手抽出卡',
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
  number: number;
  code: string;
  title: string;
  subtitle?: string;
  series: string;
  rarity: CardRarity;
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
  cards: ParallaxCardItem[];
  packTheme?: PackThemeConfig;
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
  /** Real-time 3D WebGL vs pure 2D flat card comparison toggle */
  renderMode?: CardRenderMode;
  /** Toggle zero-parallax glass surface typography overlay (default true) */
  showTypography?: boolean;
  /** Enable 2.38x Optical Jeweler's Loupe magnifier under pointer */
  loupeEnabled?: boolean;
  studioTheme?: StudioThemeMode;
  soundEnabled?: boolean;
  gyroEnabled?: boolean;
  interactive?: boolean;
  className?: string;
}
