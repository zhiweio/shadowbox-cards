/**
 * @parallax-cards/ui — Public Barrel Export
 * Modular Three.js + GLSL3 + WebAudio Next-Gen 3D Holographic Parallax Card,
 * Deformable Foil Booster Pack, 6 Pluggable 3D Rip VFX Schemes, 11 Real-Time Foil Crafts,
 * 2.38x Optical Loupe, 3D/2D Comparison, Fake-out Chase Upgrade, Laser Slab Grading & Audio Library.
 */

// Core Types & Presets
export type {
  CardFoilFinish,
  CardFxProfile,
  CardPalette,
  CardRarity,
  CardRenderMode,
  CloseupCropRect,
  FoilCraftMeta,
  PackBeat,
  PackThemeConfig,
  ParallaxCardGridProps,
  ParallaxCardItem,
  ParallaxCardViewerProps,
  ParallaxPackExperienceProps,
  RipVfxArchetype,
  RipVfxMeta,
  StudioThemeMode,
  TiltVector,
} from './types';
export { FOIL_CRAFT_OPTIONS, RIP_VFX_OPTIONS } from './types';

// Motion, Geometry & Visual Tokens
export {
  CARD_GEOMETRY,
  DOCK_EASINGS,
  MOTION_PHYSICS,
  PACK_GEOMETRY,
  PARALLAX_PALETTE,
  PRINT_INK,
  SLAB_GEOMETRY,
  STACK_OFFSETS,
} from './tokens/motionTokens';

// 22-Cue Procedural Foley Synthesizer
export { ParallaxFoleySynth, defaultParallaxFoley } from './audio/packFoleySynth';

// 3D Pluggable Rip VFX, Selective HDR Bloom & Laser Grading Engine
export { RipVfxEngine } from './vfx/ripVfxEngine';
export { HdrPostPipeline, type HdrImpactOptions } from './vfx/hdrPostPipeline';

// GLSL Shaders & Studio Environment
export {
  FX_PROFILE_INDEX,
  FOIL_FINISH_INDEX,
  createCardEdgeMaterial,
  createCardExtrudeGeometry,
  createCardFaceGeometry,
  createCollectorBackMaterial,
  createParallaxCardMaterial,
  syncCollectorBackMaterial,
} from './shaders/cardShaders';
export {
  attachStudioLights,
  createFloorShadowMaterial,
  createStudioEnvironment,
} from './shaders/shadowShaders';

// Procedural Maps, Foil Pack Wrapper, Slab Header, 12 Card Backs & Multi-Layer Art Composer
export {
  ALL_CARD_BACKS,
  ATELIER_CARD_BACKS,
  CARD_BACK_EDITIONS,
  COLLECTOR_RARE_CARD_BACKS,
  isCardBackId,
  resolveDefaultCardBack,
  resolveMatchBoardCardBack,
  type AtelierCardBackId,
  type CardBackEdition,
  type CardBackId,
  type CardBackPalette,
  type CardBackRareBadge,
  type CardBackShaderStyle,
  type CardBackTier,
  type CollectorRareCardBackId,
} from './textures/cardBackEditions';
export {
  createCollectorBackTexturePair,
  getCardBackSvgUrl,
  paintCollectorBackCanvases,
  type CollectorBackTexturePair,
} from './textures/cardBackArt';
export {
  createCollectorBackTexture,
  createFoilPackBackTexture,
  createFoilPackFrontTexture,
  createPackCrimpNormalMap,
  createSilverCrinkleNormalMap,
  createSlabHeaderTexture,
  drawStarDialEmblem,
} from './textures/proceduralMaps';
export { buildCardTextureBundle, type CardTextureBundle } from './textures/deckArtGenerator';
export { PackSkinSynthesizer, type PackSkinRenderOptions } from './textures/packSkinSynthesizer';

// 3D Physics Engines & Headless Hooks
export {
  DeformableFoilPack,
  buildUnevenTearProfile,
  createInitialPackDeformState,
  samplePackPillowZ,
  type PackDeformState,
} from './physics/packDeformer';
export { createGradedAcrylicSlab, type GradedSlabHandle } from './physics/gradedSlabBuilder';
export {
  useParallaxTilt,
  type UseParallaxTiltOptions,
  type UseParallaxTiltResult,
} from './physics/useParallaxTilt';

// Ready-to-Use UI/UX Components
export { ParallaxCardGrid } from './components/ParallaxCardGrid';
export { ParallaxPackExperience } from './components/ParallaxPackExperience';
export { ParallaxCardViewer } from './components/ParallaxCardViewer';
export {
  ParallaxDockNav,
  type ParallaxDockNavProps,
  type ParallaxDockPackOption,
  type ParallaxDockTab,
} from './components/ParallaxDockNav';

// Curated V3 5-Plane Shadowbox Holographic Booster Catalog (21 Masterpieces across 10 Packs)
export {
  ALL_CHASE_DECK,
  ALL_CHASE_PACK_THEME,
  ALL_NOIR_DECK,
  ALL_NOIR_PACK_THEME,
  ALL_PURE_DECK,
  ALL_PURE_PACK_THEME,
  EVELYN_ELEVEN_DECK,
  EVELYN_PACK_THEME,
  JANEDOE_ELEVEN_DECK,
  JANEDOE_PACK_THEME,
  MIYABI_ELEVEN_DECK,
  MIYABI_PACK_THEME,
  PARALLAX_PACK_CATALOG,
  PARALLAX_PACK_IDS,
  TRIGGER_ELEVEN_DECK,
  TRIGGER_PACK_THEME,
  YOR_ELEVEN_DECK,
  YOR_PACK_THEME,
  ZHUYUAN_ELEVEN_DECK,
  ZHUYUAN_PACK_THEME,
  type ParallaxBoosterPackEntry,
  type ParallaxPackId,
} from './presets/sevenPacksCatalog';

export {
  CHARACTER_PACKS,
  ENRICHED_PACKS,
  LATEST_DROP_PACK,
  THEME_PACKS,
  UNIQUE_MASTER_CARDS,
  filterAndSortPacks,
  filterMasterCards,
  getEnrichedPack,
  type EnrichedPackEntry,
  type MasterCardRecord,
  type PackCatalogMeta,
  type PackFilterKind,
  type PackSortKind,
} from './presets/packRegistry';
