/**
 * @parallax-cards/ui — Commercial 5-Channel PBR Booster Pack Skin Synthesizer (`PackSkinSynthesizer`)
 *
 * Synthesizes 6 synchronized PBR CanvasTextures per booster pack edition & active Rip VFX skin:
 *  - `albedoTex` (1024x1536 sRGB): luxury graphic layout + real Apple Vision foreground heroine cutout
 *  - `normalTex` (512x768): baked 4-octave ridged-FBM anisotropic aluminum foil crinkles + corner pinch folds
 *                           + 44 vertical heat-seal crimp ridges + raised 3D embossed frames/crests/wax seals
 *                           + live Sobel-sculpted heroine relief normal!
 *  - `roughTex` & `metalTex` (512x768): true Spot-UV / Spot-Foil separation (velvet-matte body vs mirror 24K foil)
 *  - `emissiveTex` (512x768): selective HDR glow (triggers UnrealBloomPass > 1.08 on neon rims, crests, seams)
 *  - `backTex` + `backNormalTex` (512x768): dedicated rear collector wrapper with Fin Seal shading, barcode & drop odds
 *
 * 6 Bespoke Pluggable Pack Appearances synced automatically to RipVfxArchetype:
 *  1. `slash`     — 漆金拔刀 · Urushi Lacquer Katana Pouch (Damascus grain, 32° carved slash groove, Hanko stamp)
 *  2. `lightning` — 鎏金圣殿 · 24K Collector Foil Pouch (beveled gold frame, sculpted Star-Crown crest & glowing iris)
 *  3. `voxel`     — 暗夜体素 · Midnight Holographic Neon Pack (live Sobel neon heroine silhouette, angled 11 CARDS badge)
 *  4. `crystal`   — 古董火漆 · Antique Silk Ribbon & 3D Wax Seal Pouch (crossed ribbons, raised sculpted wax seal)
 *  5. `vortex`    — 黑曜星门 · Liquid Obsidian Mirror Star-Gate Pouch (mirror chrome, platinum diamond star-gate)
 *  6. `classic`   — 高定星盘 · Upgraded 5-Channel PBR Museum Star-Dial Mylar Pouch
 */

import * as THREE from 'three';
import { PACK_GEOMETRY, PARALLAX_PALETTE } from '../tokens/motionTokens';
import { createFoilLinearGradient, drawStarDialEmblem } from './proceduralMaps';
import type { PackThemeConfig, ParallaxCardItem, RipVfxArchetype } from '../types';

const TEETH_COUNT = PACK_GEOMETRY.teethCount;
const SEAM_V = PACK_GEOMETRY.bodySplit;

function hexToRgba(hex: string, alpha: number): string {
  if (!hex || hex[0] !== '#' || hex.length !== 7) return `rgba(255, 220, 120, ${alpha})`;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function hash2(ix: number, iy: number): number {
  const s = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** Sharp ridge-folded 4-octave FBM noise mimicking real metallic foil pinch folds */
function fbmCrinkle(x: number, y: number): number {
  let v = 0;
  let amp = 0.52;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    const n = valueNoise(x * freq, y * freq);
    const ridge = 1.0 - Math.abs(n * 2.0 - 1.0);
    v += ridge * ridge * amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return v;
}

interface CachedBaseHeight {
  w: number;
  h: number;
  data: Float32Array;
}

let cachedBaseHeight: CachedBaseHeight | null = null;

/**
 * Bake reusable base anisotropic aluminum foil crinkle + 44 vertical heat-seal crimp heightfield (512x768)
 * once at startup so switching pack skins or cover editions takes < 8ms.
 */
function getBaseFoilHeight(w = 512, h = 768): Float32Array {
  if (cachedBaseHeight && cachedBaseHeight.w === w && cachedBaseHeight.h === h) {
    return cachedBaseHeight.data;
  }
  const data = new Float32Array(w * h);
  const topCrimpEnd = Math.round(h * 0.095);
  const botCrimpStart = Math.round(h * 0.905);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const vEdge = Math.pow(Math.abs(v - 0.5) * 2.0, 1.48);
    const inCrimp = y < topCrimpEnd || y > botCrimpStart;

    for (let x = 0; x < w; x++) {
      const u = x / w;
      const uEdge = Math.pow(Math.abs(u - 0.5) * 2.0, 1.38);
      const pinch = Math.min(1.0, uEdge * 0.74 + vEdge * 0.58 + uEdge * vEdge * 0.92);

      if (inCrimp) {
        const crimpWave = 0.5 + 0.5 * Math.cos(u * TEETH_COUNT * Math.PI * 2);
        const microH = Math.sin(v * 210) * 0.09;
        data[y * w + x] = 0.34 + crimpWave * 0.6 + microH;
      } else {
        // Diagonal pinch wrinkles radiating from pillow corners & side heat-seals
        const diag1 = fbmCrinkle(u * 6.5 + v * 2.8, v * 11.5 - u * 3.2);
        const diag2 = fbmCrinkle(u * 13.0 - v * 5.0 + 7.1, v * 7.5 + u * 4.5 + 3.4);
        const sidePinch = Math.sin((v * 24 + (u < 0.5 ? u : 1 - u) * 18) * Math.PI) * 0.5 + 0.5;
        const foilH =
          (diag1 * 0.62 + diag2 * 0.38) * (0.16 + 0.84 * pinch) +
          sidePinch * Math.pow(uEdge, 2.8) * 0.24;
        data[y * w + x] = 0.42 + foilH * 0.38;
      }
    }
  }
  cachedBaseHeight = { w, h, data };
  return data;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Convert base foil heightfield + emboss layer + live Sobel-sculpted heroine relief into Tangent-Space Normal Map!
 */
function bakeTangentNormal(
  outCanvas: HTMLCanvasElement,
  baseHeight: Float32Array,
  embossCanvas: HTMLCanvasElement,
  heroCutout: HTMLImageElement | HTMLCanvasElement | null,
  heroRect: Rect | null,
  strength = 2.65,
): void {
  const w = outCanvas.width;
  const h = outCanvas.height;
  const ctx = outCanvas.getContext('2d', { willReadFrequently: true })!;
  const eCtx = embossCanvas.getContext('2d', { willReadFrequently: true })!;
  const embossData = eCtx.getImageData(0, 0, w, h).data;

  // Optional live Sobel relief height computed directly from the Apple Vision heroine cutout!
  let heroHeight: Float32Array | null = null;
  if (heroCutout && heroRect) {
    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    const tCtx = tmp.getContext('2d', { willReadFrequently: true })!;
    tCtx.clearRect(0, 0, w, h);
    tCtx.drawImage(heroCutout, heroRect.x, heroRect.y, heroRect.w, heroRect.h);
    const hd = tCtx.getImageData(0, 0, w, h).data;
    heroHeight = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const p = i * 4;
      const a = hd[p + 3] / 255;
      if (a > 0.04) {
        const lum = (hd[p] * 0.299 + hd[p + 1] * 0.587 + hd[p + 2] * 0.114) / 255;
        heroHeight[i] = a * (0.28 + lum * 0.24);
      }
    }
  }

  const combined = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const eh = (embossData[i * 4] / 255 - 0.5) * 1.05;
    combined[i] = baseHeight[i] + eh + (heroHeight ? heroHeight[i] * 0.34 : 0);
  }

  const imgOut = ctx.createImageData(w, h);
  const out = imgOut.data;
  for (let y = 0; y < h; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < w - 1 ? x + 1 : w - 1;
      const dx = (combined[y * w + xp] - combined[y * w + xm]) * strength;
      const dy = (combined[yp * w + x] - combined[ym * w + x]) * strength;

      const nx = -dx;
      const ny = dy;
      const nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      const p = (y * w + x) * 4;
      out[p] = Math.max(0, Math.min(255, Math.round(((nx / len) * 0.5 + 0.5) * 255)));
      out[p + 1] = Math.max(0, Math.min(255, Math.round(((ny / len) * 0.5 + 0.5) * 255)));
      out[p + 2] = Math.max(0, Math.min(255, Math.round(((nz / len) * 0.5 + 0.5) * 255)));
      out[p + 3] = 255;
    }
  }
  ctx.putImageData(imgOut, 0, 0);
}

/**
 * Extract pixel-accurate Midnight Neon Silhouette + HDR Emissive Rim straight from
 * our real Apple Vision foreground alpha (`near.webp`)!
 */
function buildNeonSilhouetteFromAlpha(
  nearImg: HTMLImageElement,
  targetW: number,
  targetH: number,
  rimHexA: string,
  rimHexB: string,
): { silCanvas: HTMLCanvasElement; emCanvas: HTMLCanvasElement } {
  const c = document.createElement('canvas');
  c.width = targetW;
  c.height = targetH;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(nearImg, 0, 0, targetW, targetH);
  const src = ctx.getImageData(0, 0, targetW, targetH).data;

  // Exterior BFS Flood-Fill from canvas borders removes 100% of enclosed interior alpha holes
  // (e.g., hair/neck gaps) in < 2ms so ONLY the pure exterior heroine silhouette glows in neon!
  const total = targetW * targetH;
  const solid = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    solid[i] = src[i * 4 + 3] > 84 ? 1 : 0;
  }
  const exterior = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  const enqueue = (idx: number) => {
    if (!solid[idx] && !exterior[idx]) {
      exterior[idx] = 1;
      queue[tail++] = idx;
    }
  };
  for (let x = 0; x < targetW; x++) {
    enqueue(x);
    enqueue((targetH - 1) * targetW + x);
  }
  for (let y = 0; y < targetH; y++) {
    enqueue(y * targetW);
    enqueue(y * targetW + (targetW - 1));
  }
  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % targetW;
    const cy = (cur - cx) / targetW;
    if (cx > 0) enqueue(cur - 1);
    if (cx < targetW - 1) enqueue(cur + 1);
    if (cy > 0) enqueue(cur - targetW);
    if (cy < targetH - 1) enqueue(cur + targetW);
  }
  const alphaMask = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    alphaMask[i] = exterior[i] ? 0.0 : 1.0;
  }

  const outImg = ctx.createImageData(targetW, targetH);
  const out = outImg.data;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = targetW;
  emCanvas.height = targetH;
  const emCtx = emCanvas.getContext('2d')!;
  const emImg = emCtx.createImageData(targetW, targetH);
  const em = emImg.data;

  const parseRgb = (hex: string): [number, number, number] => {
    const clean = hex.startsWith('#') ? hex.slice(1) : hex;
    const n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const c1 = parseRgb(rimHexA);
  const c2 = parseRgb(rimHexB);

  for (let y = 3; y < targetH - 3; y++) {
    const tGrad = y / targetH;
    const rr = c1[0] + (c2[0] - c1[0]) * tGrad;
    const rg = c1[1] + (c2[1] - c1[1]) * tGrad;
    const rb = c1[2] + (c2[2] - c1[2]) * tGrad;

    for (let x = 3; x < targetW - 3; x++) {
      const idx = y * targetW + x;
      const cur = alphaMask[idx];

      let minN = 1.0;
      let maxN = 0.0;
      for (let oy = -3; oy <= 3; oy += 2) {
        const row = (y + oy) * targetW;
        for (let ox = -3; ox <= 3; ox += 2) {
          const val = alphaMask[row + x + ox];
          if (val < minN) minN = val;
          if (val > maxN) maxN = val;
        }
      }
      const edge = Math.max(0, Math.min(1, (maxN - minN) * 1.48));
      const p = idx * 4;

      if (edge > 0.14) {
        const glow = Math.min(1, edge * 1.32);
        const coreWhite = Math.max(0, (edge - 0.54) / 0.46);
        out[p] = Math.min(255, Math.round(rr * (1 - coreWhite * 0.58) + 255 * coreWhite * 0.58));
        out[p + 1] = Math.min(255, Math.round(rg * (1 - coreWhite * 0.58) + 255 * coreWhite * 0.58));
        out[p + 2] = Math.min(255, Math.round(rb * (1 - coreWhite * 0.58) + 255 * coreWhite * 0.58));
        out[p + 3] = Math.round(glow * 255);

        em[p] = out[p];
        em[p + 1] = out[p + 1];
        em[p + 2] = out[p + 2];
        em[p + 3] = Math.round(glow * 248);
      } else if (cur > 0.42) {
        // Ultra-sleek abyssal velvet-black silhouette interior so neon rim & chest emblem explode!
        out[p] = 8;
        out[p + 1] = 10;
        out[p + 2] = 26;
        out[p + 3] = Math.round(Math.min(1, (cur - 0.38) * 3.4) * 246);
      }
    }
  }

  ctx.putImageData(outImg, 0, 0);
  emCtx.putImageData(emImg, 0, 0);
  return { silCanvas: c, emCanvas };
}

export interface PackSkinRenderOptions {
  skin: RipVfxArchetype;
  card: ParallaxCardItem;
  theme?: PackThemeConfig;
  deckCount: number;
  glow?: number;
  wishColor?: string;
  fullRebuild?: boolean;
  onAssetLoaded?: () => void;
}

export class PackSkinSynthesizer {
  public readonly albedoCanvas: HTMLCanvasElement;
  public readonly normalCanvas: HTMLCanvasElement;
  public readonly embossCanvas: HTMLCanvasElement;
  public readonly roughCanvas: HTMLCanvasElement;
  public readonly metalCanvas: HTMLCanvasElement;
  public readonly emissiveCanvas: HTMLCanvasElement;
  public readonly backCanvas: HTMLCanvasElement;
  public readonly backNormalCanvas: HTMLCanvasElement;

  public readonly albedoTex: THREE.CanvasTexture;
  public readonly normalTex: THREE.CanvasTexture;
  public readonly backNormalTex: THREE.CanvasTexture;
  public readonly roughTex: THREE.CanvasTexture;
  public readonly metalTex: THREE.CanvasTexture;
  public readonly emissiveTex: THREE.CanvasTexture;
  public readonly backTex: THREE.CanvasTexture;

  private readonly albedoCtx: CanvasRenderingContext2D;
  private readonly embossCtx: CanvasRenderingContext2D;
  private readonly roughCtx: CanvasRenderingContext2D;
  private readonly metalCtx: CanvasRenderingContext2D;
  private readonly emissiveCtx: CanvasRenderingContext2D;
  private readonly backCtx: CanvasRenderingContext2D;
  private readonly baseHeight: Float32Array;
  private readonly imgCache = new Map<string, { img: HTMLImageElement; loaded: boolean }>();
  private readonly silCache = new Map<string, { silCanvas: HTMLCanvasElement; emCanvas: HTMLCanvasElement }>();

  constructor() {
    this.albedoCanvas = document.createElement('canvas');
    this.albedoCanvas.width = 1024;
    this.albedoCanvas.height = 1536;
    this.albedoCtx = this.albedoCanvas.getContext('2d')!;

    this.normalCanvas = document.createElement('canvas');
    this.normalCanvas.width = 512;
    this.normalCanvas.height = 768;

    this.embossCanvas = document.createElement('canvas');
    this.embossCanvas.width = 512;
    this.embossCanvas.height = 768;
    this.embossCtx = this.embossCanvas.getContext('2d', { willReadFrequently: true })!;

    this.roughCanvas = document.createElement('canvas');
    this.roughCanvas.width = 512;
    this.roughCanvas.height = 768;
    this.roughCtx = this.roughCanvas.getContext('2d')!;

    this.metalCanvas = document.createElement('canvas');
    this.metalCanvas.width = 512;
    this.metalCanvas.height = 768;
    this.metalCtx = this.metalCanvas.getContext('2d')!;

    this.emissiveCanvas = document.createElement('canvas');
    this.emissiveCanvas.width = 512;
    this.emissiveCanvas.height = 768;
    this.emissiveCtx = this.emissiveCanvas.getContext('2d')!;

    this.backCanvas = document.createElement('canvas');
    this.backCanvas.width = 512;
    this.backCanvas.height = 768;
    this.backCtx = this.backCanvas.getContext('2d')!;

    this.backNormalCanvas = document.createElement('canvas');
    this.backNormalCanvas.width = 512;
    this.backNormalCanvas.height = 768;

    this.albedoTex = new THREE.CanvasTexture(this.albedoCanvas);
    this.albedoTex.colorSpace = THREE.SRGBColorSpace;
    this.albedoTex.anisotropy = 8;

    this.normalTex = new THREE.CanvasTexture(this.normalCanvas);
    this.normalTex.anisotropy = 4;

    this.backNormalTex = new THREE.CanvasTexture(this.backNormalCanvas);
    this.backNormalTex.anisotropy = 4;

    this.roughTex = new THREE.CanvasTexture(this.roughCanvas);
    this.roughTex.anisotropy = 4;

    this.metalTex = new THREE.CanvasTexture(this.metalCanvas);
    this.metalTex.anisotropy = 4;

    this.emissiveTex = new THREE.CanvasTexture(this.emissiveCanvas);
    this.emissiveTex.colorSpace = THREE.SRGBColorSpace;
    this.emissiveTex.anisotropy = 4;

    this.backTex = new THREE.CanvasTexture(this.backCanvas);
    this.backTex.colorSpace = THREE.SRGBColorSpace;
    this.backTex.anisotropy = 4;

    this.baseHeight = getBaseFoilHeight(512, 768);

    // Bake clean aluminum foil crinkle normal for rear pack face once (zero front emboss bleed-through!)
    const flatEmboss = document.createElement('canvas');
    flatEmboss.width = 512;
    flatEmboss.height = 768;
    const fCtx = flatEmboss.getContext('2d')!;
    fCtx.fillStyle = '#808080';
    fCtx.fillRect(0, 0, 512, 768);
    bakeTangentNormal(this.backNormalCanvas, this.baseHeight, flatEmboss, null, null, 2.55);
    this.backNormalTex.needsUpdate = true;
  }

  private loadImg(src: string | undefined, onReady?: () => void): HTMLImageElement | null {
    if (!src) return null;
    const existing = this.imgCache.get(src);
    if (existing) {
      return existing.loaded ? existing.img : null;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const entry = { img, loaded: false };
    this.imgCache.set(src, entry);
    img.onload = () => {
      entry.loaded = true;
      onReady?.();
    };
    img.src = src;
    return null;
  }

  public render(opts: PackSkinRenderOptions): { backFinHex: string; emissiveIntensity: number } {
    const {
      skin,
      card,
      theme,
      deckCount,
      glow = 0,
      wishColor = card.palette.accent,
      fullRebuild = true,
      onAssetLoaded,
    } = opts;

    const fullImg = this.loadImg(card.coverImageSrc ?? card.backgroundImageSrc, onAssetLoaded);
    const nearImg = this.loadImg(card.foregroundImageSrc, onAssetLoaded);

    const warmIds = ['THORN', 'PATROL', 'DECOY', 'PLAY', 'VISOR', 'SUMI-E'];
    const seriesUpper = (theme?.slabSeriesLabel ?? card.series).toUpperCase();
    const isWarm = warmIds.some((k) => seriesUpper.includes(k));
    const backFinHex = this.pickBackFinColor(skin, isWarm);

    if (skin === 'slash') {
      this.renderSlashSkin(card, theme, deckCount, isWarm, wishColor, glow, fullImg, nearImg, fullRebuild);
    } else if (skin === 'lightning') {
      this.renderLightningSkin(card, theme, deckCount, isWarm, wishColor, glow, fullImg, nearImg, fullRebuild);
    } else if (skin === 'voxel') {
      this.renderVoxelSkin(card, theme, deckCount, isWarm, wishColor, glow, nearImg, fullRebuild);
    } else if (skin === 'crystal') {
      this.renderCrystalSkin(card, theme, deckCount, isWarm, wishColor, glow, fullImg, nearImg, fullRebuild);
    } else if (skin === 'vortex') {
      this.renderVortexSkin(card, theme, deckCount, isWarm, wishColor, glow, fullImg, nearImg, fullRebuild);
    } else {
      this.renderClassicSkin(card, theme, deckCount, isWarm, wishColor, glow, fullImg, nearImg, fullRebuild);
    }

    if (fullRebuild) {
      this.renderBackWrapper(skin, card, theme, deckCount, isWarm);
      this.normalTex.needsUpdate = true;
      this.roughTex.needsUpdate = true;
      this.metalTex.needsUpdate = true;
      this.backTex.needsUpdate = true;
    }

    this.albedoTex.needsUpdate = true;
    this.emissiveTex.needsUpdate = true;

    const emissiveIntensity =
      (skin === 'voxel' ? 1.55 : skin === 'slash' ? 1.38 : 1.28) + glow * 1.45;
    return { backFinHex, emissiveIntensity };
  }

  private pickBackFinColor(skin: RipVfxArchetype, isYor: boolean): string {
    if (skin === 'slash') return isYor ? '#2b0910' : '#101d3b';
    if (skin === 'lightning') return isYor ? '#1e0e18' : '#132046';
    if (skin === 'voxel') return isYor ? '#1a0c2c' : '#0d184a';
    if (skin === 'crystal') return '#221710';
    if (skin === 'vortex') return '#0c111e';
    return '#0d1b24';
  }

  /** Shared commercial vertical foil sheen + 44 crisp sawtooth metallic crimp teeth */
  private drawCrimpsAndSheen(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    trimStroke: string | CanvasGradient,
    crimpTint = 'rgba(0, 0, 0, 0.38)',
  ): number {
    const crimpH = Math.round(h * 0.088);

    // Cylindrical vertical pillow foil sheen along left/right curved shoulders
    const sheen = ctx.createLinearGradient(0, 0, w, 0);
    sheen.addColorStop(0, 'rgba(0, 0, 0, 0.44)');
    sheen.addColorStop(0.11, 'rgba(255, 255, 255, 0.22)');
    sheen.addColorStop(0.24, 'rgba(255, 255, 255, 0.01)');
    sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.06)');
    sheen.addColorStop(0.86, 'rgba(255, 255, 255, 0.20)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0.46)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    // 44 crisp vertical metallic heat-seal crimp teeth along top & bottom edges
    for (let i = 0; i < TEETH_COUNT; i++) {
      const x = (i / TEETH_COUNT) * w;
      const cw = w / TEETH_COUNT;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.fillRect(x, 0, cw * 0.44, crimpH);
      ctx.fillRect(x, h - crimpH, cw * 0.44, crimpH);
      ctx.fillStyle = crimpTint;
      ctx.fillRect(x + cw * 0.44, 0, cw * 0.56, crimpH);
      ctx.fillRect(x + cw * 0.44, h - crimpH, cw * 0.56, crimpH);
    }

    // Crisp metallic heat-seal separator bars
    ctx.fillStyle = trimStroke;
    ctx.fillRect(0, crimpH, w, 4.5);
    ctx.fillRect(0, h - crimpH - 4.5, w, 4.5);
    return crimpH;
  }

  /** Precision tear seam perforation dashes + twin inward metallic V-notches */
  private drawTearNotchAndPerf(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    accentColor: string,
  ): void {
    const seamPxY = Math.round((1 - SEAM_V) * h);
    ctx.save();
    ctx.strokeStyle = hexToRgba(accentColor, 0.54);
    ctx.lineWidth = 2.4;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(48, seamPxY);
    ctx.lineTo(w - 48, seamPxY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.moveTo(0, seamPxY - 15);
    ctx.lineTo(28, seamPxY);
    ctx.lineTo(0, seamPxY + 15);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(w, seamPxY - 14);
    ctx.lineTo(w - 24, seamPxY);
    ctx.lineTo(w, seamPxY + 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawSeamChargeGlow(
    em: CanvasRenderingContext2D,
    ew: number,
    eh: number,
    wishColor: string,
    glow: number,
  ): void {
    if (glow <= 0.02) return;
    const seamY = Math.round((1 - SEAM_V) * eh);
    const sg = em.createLinearGradient(0, seamY - 38, 0, seamY + 48);
    sg.addColorStop(0, 'rgba(0,0,0,0)');
    sg.addColorStop(0.5, hexToRgba(wishColor, Math.min(1, glow * 1.18)));
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    em.fillStyle = sg;
    em.fillRect(0, seamY - 38, ew, 86);
  }

  private drawHeroCutoutContained(
    ctx: CanvasRenderingContext2D,
    src: HTMLImageElement,
    clipRect: Rect,
    destRect: Rect,
    alpha = 1.0,
    glowColor?: string,
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.rect(clipRect.x, clipRect.y, clipRect.w, clipRect.h);
    ctx.clip();
    if (glowColor) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 32;
    }
    const aspectSrc = (src.naturalWidth || 3) / Math.max(1, src.naturalHeight || 4);
    const aspectDst = destRect.w / Math.max(1, destRect.h);
    let dw = destRect.w;
    let dh = destRect.h;
    if (aspectSrc > aspectDst) {
      dw = destRect.h * aspectSrc;
    } else {
      dh = destRect.w / aspectSrc;
    }
    const dx = destRect.x + (destRect.w - dw) * 0.5;
    const dy = destRect.y + (destRect.h - dh) * 0.16;
    ctx.drawImage(src, dx, dy, dw, dh);
    ctx.restore();
  }

  private bakePbrChannels(
    ew: number,
    eh: number,
    opts: {
      baseRough: number;
      baseMetal: number;
      heroCutout: HTMLImageElement | null;
      heroRect: Rect | null;
      normalStrength?: number;
    },
    paintSpotAndEmboss: (
      rCtx: CanvasRenderingContext2D,
      mCtx: CanvasRenderingContext2D,
      ebCtx: CanvasRenderingContext2D,
    ) => void,
  ): void {
    const rCtx = this.roughCtx;
    const mCtx = this.metalCtx;
    const eb = this.embossCtx;

    rCtx.fillStyle = `rgb(${opts.baseRough}, ${opts.baseRough}, ${opts.baseRough})`;
    rCtx.fillRect(0, 0, ew, eh);
    mCtx.fillStyle = `rgb(${opts.baseMetal}, ${opts.baseMetal}, ${opts.baseMetal})`;
    mCtx.fillRect(0, 0, ew, eh);

    // Mirror-bright metallic crimp seals at top & bottom!
    const crimpH = Math.round(eh * 0.088);
    rCtx.fillStyle = 'rgb(34, 34, 34)';
    rCtx.fillRect(0, 0, ew, crimpH);
    rCtx.fillRect(0, eh - crimpH, ew, crimpH);
    mCtx.fillStyle = 'rgb(240, 240, 240)';
    mCtx.fillRect(0, 0, ew, crimpH);
    mCtx.fillRect(0, eh - crimpH, ew, crimpH);

    // Commercial Spot-UV Subject Masking: keep the printed heroine ink rich satin-matte
    // (roughness ~0.52, metalness ~0.16) so her face & hair NEVER wash out under HDR bloom
    // while the surrounding foil, 24K frames, crimps & runes gleam like liquid chrome/gold!
    if (opts.heroCutout && opts.heroRect) {
      const hr = {
        x: opts.heroRect.x * 0.5,
        y: opts.heroRect.y * 0.5,
        w: opts.heroRect.w * 0.5,
        h: opts.heroRect.h * 0.5,
      };
      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = ew;
      maskCanvas.height = eh;
      const maskCtx = maskCanvas.getContext('2d')!;
      this.drawHeroCutoutContained(maskCtx, opts.heroCutout, hr, hr, 1.0);

      // Paint satin roughness tint strictly inside the heroine's alpha silhouette
      maskCtx.globalCompositeOperation = 'source-in';
      maskCtx.fillStyle = 'rgb(138, 138, 138)';
      maskCtx.fillRect(0, 0, ew, eh);
      rCtx.save();
      rCtx.globalAlpha = 0.88;
      rCtx.drawImage(maskCanvas, 0, 0);
      rCtx.restore();

      // Paint low-metalness ink tint strictly inside the heroine's alpha silhouette
      maskCtx.globalCompositeOperation = 'source-in';
      maskCtx.fillStyle = 'rgb(44, 44, 44)';
      maskCtx.fillRect(0, 0, ew, eh);
      mCtx.save();
      mCtx.globalAlpha = 0.92;
      mCtx.drawImage(maskCanvas, 0, 0);
      mCtx.restore();
    }

    eb.fillStyle = '#808080';
    eb.fillRect(0, 0, ew, eh);

    paintSpotAndEmboss(rCtx, mCtx, eb);

    bakeTangentNormal(
      this.normalCanvas,
      this.baseHeight,
      this.embossCanvas,
      opts.heroCutout,
      opts.heroRect
        ? {
            x: opts.heroRect.x * 0.5,
            y: opts.heroRect.y * 0.5,
            w: opts.heroRect.w * 0.5,
            h: opts.heroRect.h * 0.5,
          }
        : null,
      opts.normalStrength ?? 2.65,
    );
  }

  /* ==================== SKIN 1: 漆金拔刀 · URUSHI LACQUER KATANA (`slash`) ==================== */
  private renderSlashSkin(
    card: ParallaxCardItem,
    theme: PackThemeConfig | undefined,
    deckCount: number,
    isYor: boolean,
    wishColor: string,
    glow: number,
    fullImg: HTMLImageElement | null,
    nearImg: HTMLImageElement | null,
    fullRebuild: boolean,
  ): void {
    const ctx = this.albedoCtx;
    const w = this.albedoCanvas.width;
    const h = this.albedoCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.48;
    const gold = isYor ? '#f5ca6e' : '#dbe8ff';
    const accent = theme?.accentRose ?? (isYor ? '#ff3352' : '#58c8ff');
    const c1 = isYor ? '#22080d' : '#0e172f';
    const c2 = isYor ? '#521420' : '#1f3668';
    const c3 = isYor ? '#0b0306' : '#050814';

    // 1. Deep Urushi lacquer radial substrate + Damascus fine silk grain
    const bg = ctx.createRadialGradient(cx, cy - 60, 40, cx, cy, h * 0.72);
    bg.addColorStop(0, c2);
    bg.addColorStop(0.54, c1);
    bg.addColorStop(1, c3);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.strokeStyle = hexToRgba(gold, 0.065);
    ctx.lineWidth = 1.5;
    for (let y = 156; y < h - 156; y += 14) {
      ctx.beginPath();
      ctx.moveTo(40, y);
      ctx.quadraticCurveTo(cx, y + Math.sin(y * 0.05) * 15, w - 40, y);
      ctx.stroke();
    }
    ctx.restore();

    // Radial crimson/gold energy aura behind heroine cutout
    const aura = ctx.createRadialGradient(cx, cy - 20, 40, cx, cy, 420 + glow * 130);
    aura.addColorStop(0, hexToRgba(glow > 0.08 ? wishColor : accent, 0.44 + glow * 0.36));
    aura.addColorStop(0.52, hexToRgba(gold, 0.16));
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 140, w, h - 280);

    // 2. Full-vivid Apple Vision heroine cutout bursting cleanly in frame
    const clipRect: Rect = { x: 48, y: 222, w: w - 96, h: h - 396 };
    const heroRect: Rect = { x: 54, y: 220, w: w - 108, h: Math.round((w - 108) * 1.38) };
    const heroSrc = nearImg ?? fullImg;
    if (heroSrc) {
      this.drawHeroCutoutContained(ctx, heroSrc, clipRect, heroRect, 1.0, hexToRgba(accent, 0.45));
    }

    // Bottom lacquer contrast vignette so metallic title gleams razor-sharp
    const footFade = ctx.createLinearGradient(0, h - 500, 0, h - 135);
    footFade.addColorStop(0, 'rgba(11, 3, 6, 0)');
    footFade.addColorStop(0.52, 'rgba(11, 3, 6, 0.80)');
    footFade.addColorStop(1, 'rgba(10, 3, 5, 0.96)');
    ctx.fillStyle = footFade;
    ctx.fillRect(0, h - 500, w, 365);

    // 3. Forged 32° diagonal katana blade crease across the pack
    ctx.save();
    ctx.strokeStyle = hexToRgba(glow > 0.06 ? wishColor : accent, 0.5 + glow * 0.48);
    ctx.lineWidth = 4.5 + glow * 5;
    ctx.beginPath();
    ctx.moveTo(52, h * 0.62);
    ctx.lineTo(w - 52, h * 0.34);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 248, 224, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(52, h * 0.62);
    ctx.lineTo(w - 52, h * 0.34);
    ctx.stroke();
    ctx.restore();

    // 4. Vertical Gold-Trimmed Japanese Seal Banner + Vermilion Hanko Stamp (top-right)
    ctx.save();
    const bx = w - 156;
    const by = 246;
    ctx.fillStyle = 'rgba(10, 4, 6, 0.88)';
    ctx.fillRect(bx, by, 76, 260);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, by, 76, 260);

    ctx.fillStyle = accent;
    ctx.fillRect(bx + 12, by + 16, 52, 52);
    ctx.strokeStyle = '#ffebb8';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(bx + 16, by + 20, 44, 44);
    ctx.fillStyle = '#fff5dc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 30px "Songti SC", "STSong", serif';
    ctx.fillText(theme?.hankoChar ?? (isYor ? '棘' : '雅'), bx + 38, by + 43);

    ctx.fillStyle = gold;
    ctx.font = '800 26px "Songti SC", "STSong", serif';
    ['封', '印', '拔', '刀'].forEach((ch, idx) => {
      ctx.fillText(ch, bx + 38, by + 98 + idx * 38);
    });
    ctx.restore();

    // 5. Double Vermilion-Gold Embossed Frame & Collector Typography
    const goldGrad = ctx.createLinearGradient(0, 160, w, h - 160);
    goldGrad.addColorStop(0, '#fff5cc');
    goldGrad.addColorStop(0.45, gold);
    goldGrad.addColorStop(1, '#b67d22');

    ctx.save();
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 5.5;
    ctx.strokeRect(46, 220, w - 92, h - 392);
    ctx.strokeStyle = hexToRgba(accent, 0.72);
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 230, w - 112, h - 412);

    // Clean upper lacquer scrim behind top-left collector micro-label so specular light never washes text
    const topBannerFade = ctx.createLinearGradient(0, 220, 0, 310);
    topBannerFade.addColorStop(0, 'rgba(8, 3, 6, 0.82)');
    topBannerFade.addColorStop(1, 'rgba(8, 3, 6, 0)');
    ctx.fillStyle = topBannerFade;
    ctx.fillRect(48, 222, w - 96, 88);

    ctx.textAlign = 'left';
    ctx.fillStyle = gold;
    ctx.font = '800 23px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `IAIDO LACQUER · ${theme?.slabSeriesLabel ?? 'COLLECTOR EDITION'}`,
      74,
      270,
    );

    const cnName = card.title.split('·')[0]?.trim() || card.title;
    const cnSeries = theme?.cnSeriesLabel ?? (isYor ? '荆 棘 高 定' : '霜 刃 狐 影');
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#fff4d8';
    ctx.font = '900 58px "Songti SC", "STSong", "PingFang SC", serif';
    ctx.fillText(`${cnSeries} · ${cnName}`, cx, h - 266, w - 160);
    ctx.shadowBlur = 0;
    ctx.fillStyle = gold;
    ctx.font = '700 21px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `${theme?.seriesCode ?? 'COLLECTOR EDITION'} · ${deckCount} CARDS`,
      cx,
      h - 218,
    );
    ctx.restore();

    this.drawCrimpsAndSheen(ctx, w, h, goldGrad);
    this.drawTearNotchAndPerf(ctx, w, h, accent);

    // 6. Selective HDR Emissive Map
    const em = this.emissiveCtx;
    const ew = this.emissiveCanvas.width;
    const eh = this.emissiveCanvas.height;
    em.fillStyle = '#000000';
    em.fillRect(0, 0, ew, eh);
    em.strokeStyle = hexToRgba(glow > 0.05 ? wishColor : accent, 0.38 + glow * 0.62);
    em.lineWidth = 4 + glow * 8;
    em.beginPath();
    em.moveTo(26, eh * 0.62);
    em.lineTo(ew - 26, eh * 0.34);
    em.stroke();
    // Subtle glowing Hanko seal core
    em.fillStyle = hexToRgba(accent, 0.45 + glow * 0.5);
    em.fillRect((w - 144) * 0.5, 262 * 0.5, 26, 26);
    this.drawSeamChargeGlow(em, ew, eh, wishColor, glow);

    if (!fullRebuild) return;

    this.bakePbrChannels(
      ew,
      eh,
      { baseRough: 102, baseMetal: 144, heroCutout: nearImg, heroRect, normalStrength: 2.75 },
      (rCtx, mCtx, eb) => {
        // Mirror-bright 24K gold double frame & Hanko banner
        rCtx.strokeStyle = 'rgb(34,34,34)';
        rCtx.lineWidth = 6;
        rCtx.strokeRect(23, 110, ew - 46, eh - 196);
        mCtx.strokeStyle = 'rgb(242,242,242)';
        mCtx.lineWidth = 6;
        mCtx.strokeRect(23, 110, ew - 46, eh - 196);

        rCtx.fillStyle = 'rgb(42,42,42)';
        rCtx.fillRect((w - 156) * 0.5, 123, 38, 130);
        mCtx.fillStyle = 'rgb(230,230,230)';
        mCtx.fillRect((w - 156) * 0.5, 123, 38, 130);

        eb.strokeStyle = '#ececec';
        eb.lineWidth = 4.5;
        eb.strokeRect(23, 110, ew - 46, eh - 196);
        // Physically carved katana slash groove in tangent normal map!
        eb.strokeStyle = '#323232';
        eb.lineWidth = 5;
        eb.beginPath();
        eb.moveTo(26, eh * 0.62);
        eb.lineTo(ew - 26, eh * 0.34);
        eb.stroke();
      },
    );
  }

  /* ==================== SKIN 2: 鎏金圣殿 · 24K COLLECTOR FOIL (`lightning`) ==================== */
  private renderLightningSkin(
    card: ParallaxCardItem,
    theme: PackThemeConfig | undefined,
    deckCount: number,
    isYor: boolean,
    wishColor: string,
    glow: number,
    fullImg: HTMLImageElement | null,
    nearImg: HTMLImageElement | null,
    fullRebuild: boolean,
  ): void {
    const ctx = this.albedoCtx;
    const w = this.albedoCanvas.width;
    const h = this.albedoCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.48;
    const gold = '#f7d276';
    const accent = theme?.accentRose ?? (isYor ? '#ff3b6b' : '#62d4ff');

    // 1. Royal obsidian-sapphire / crimson-noir metallic base
    const bg = ctx.createRadialGradient(cx, cy - 40, 30, cx, cy, h * 0.74);
    bg.addColorStop(0, isYor ? '#451326' : '#1e3876');
    bg.addColorStop(0.52, isYor ? '#1a0a16' : '#0d1634');
    bg.addColorStop(1, '#060712');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Dynamic diagonal foil energy slash
    const slash = ctx.createLinearGradient(0, h * 0.2, w, h * 0.8);
    slash.addColorStop(0, 'rgba(0,0,0,0)');
    slash.addColorStop(0.45, hexToRgba(accent, 0.16));
    slash.addColorStop(0.52, hexToRgba(gold, 0.26));
    slash.addColorStop(0.62, 'rgba(0,0,0,0)');
    ctx.fillStyle = slash;
    ctx.fillRect(0, 140, w, h - 280);

    // 2. Full-vivid Apple Vision heroine bursting from radiant aura
    const aura = ctx.createRadialGradient(cx, cy, 35, cx, cy, 430 + glow * 140);
    aura.addColorStop(0, hexToRgba(glow > 0.08 ? wishColor : accent, 0.56 + glow * 0.36));
    aura.addColorStop(0.48, hexToRgba(gold, 0.24));
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 150, w, h - 300);

    const clipRect: Rect = { x: 44, y: 224, w: w - 88, h: h - 404 };
    const heroRect: Rect = { x: 46, y: 224, w: w - 92, h: Math.round((w - 92) * 1.38) };
    const heroSrc = nearImg ?? fullImg;
    if (heroSrc) {
      this.drawHeroCutoutContained(ctx, heroSrc, clipRect, heroRect, 1.0, hexToRgba(accent, 0.52));
    }

    const footFade = ctx.createLinearGradient(0, h - 490, 0, h - 135);
    footFade.addColorStop(0, 'rgba(6, 7, 18, 0)');
    footFade.addColorStop(0.52, 'rgba(6, 7, 18, 0.80)');
    footFade.addColorStop(1, 'rgba(6, 7, 18, 0.96)');
    ctx.fillStyle = footFade;
    ctx.fillRect(0, h - 490, w, 355);

    // 3. 24K Brushed Gold Bevel Frame + Collector Header Banner + 11 CARDS Corner Seal
    const goldGrad = ctx.createLinearGradient(0, 160, w, h - 160);
    goldGrad.addColorStop(0, '#fff5cc');
    goldGrad.addColorStop(0.28, gold);
    goldGrad.addColorStop(0.56, '#b07b22');
    goldGrad.addColorStop(0.82, '#ffe9a4');
    goldGrad.addColorStop(1, '#c89234');

    const padX = 42;
    const topY = 224;
    const botY = h - 172;
    ctx.save();
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 6.5;
    ctx.strokeRect(padX, topY, w - padX * 2, botY - topY);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 232, 166, 0.56)';
    ctx.strokeRect(padX + 14, topY + 14, w - (padX + 14) * 2, botY - topY - 28);

    const headGrad = ctx.createLinearGradient(0, topY, 0, topY + 106);
    headGrad.addColorStop(0, 'rgba(8, 10, 24, 0.94)');
    headGrad.addColorStop(1, 'rgba(8, 10, 24, 0.36)');
    ctx.fillStyle = headGrad;
    ctx.fillRect(padX + 3, topY + 3, w - padX * 2 - 6, 102);

    ctx.fillStyle = goldGrad;
    ctx.textAlign = 'center';
    ctx.font = '900 34px Georgia, "Times New Roman", serif';
    ctx.fillText(
      theme?.seriesCode ?? (isYor ? 'THORN COUTURE · COLLECTOR' : 'COLLECTOR EDITION'),
      cx,
      topY + 62,
    );

    // Metallic "11 CARDS" corner seal
    ctx.fillStyle = 'rgba(10, 12, 28, 0.88)';
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 3;
    ctx.fillRect(w - 196, topY + 114, 132, 58);
    ctx.strokeRect(w - 196, topY + 114, 132, 58);
    ctx.fillStyle = '#fff5cc';
    ctx.font = '900 22px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(`${deckCount} CARDS`, w - 130, topY + 150);

    // Floating 24K Sculpted Diamond-Crest Medallion centered cleanly above title band
    const pCx = cx;
    const pCy = h - 418;
    ctx.save();
    ctx.translate(pCx, pCy);
    ctx.shadowColor = hexToRgba(gold, 0.72);
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.moveTo(0, -68);
    ctx.lineTo(74, 0);
    ctx.lineTo(0, 68);
    ctx.lineTo(-74, 0);
    ctx.closePath();
    const crestGrad = ctx.createLinearGradient(-74, -68, 74, 68);
    crestGrad.addColorStop(0, '#fff7d4');
    crestGrad.addColorStop(0.45, '#f2c154');
    crestGrad.addColorStop(0.8, '#8c5d12');
    crestGrad.addColorStop(1, '#ffe496');
    ctx.fillStyle = crestGrad;
    ctx.fill();
    ctx.strokeStyle = '#fff6d0';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Inner obsidian jewel + glowing HDR iris
    ctx.fillStyle = '#120c1a';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff3be';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = glow > 0.1 ? wishColor : accent;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Bottom metallic title banner
    const cnName = card.title.split('·')[0]?.trim() || card.title;
    const cnSeries = theme?.cnSeriesLabel ?? (isYor ? '荆 棘 高 定' : '典 藏 拾 壹');
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.88)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#fff7d8';
    ctx.font = '900 60px "Songti SC", "STSong", "PingFang SC", Georgia, serif';
    ctx.fillText(`${cnSeries} · ${cnName}`, cx, botY - 82, w - 160);
    ctx.shadowBlur = 0;
    ctx.fillStyle = gold;
    ctx.font = '800 23px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText(
      `${theme?.seriesCode ?? 'COLLECTOR FOIL'} · 25TH QCSR`,
      cx,
      botY - 34,
    );
    ctx.restore();

    this.drawCrimpsAndSheen(ctx, w, h, goldGrad);
    this.drawTearNotchAndPerf(ctx, w, h, gold);

    // 4. Selective HDR Emissive Map
    const em = this.emissiveCtx;
    const ew = this.emissiveCanvas.width;
    const eh = this.emissiveCanvas.height;
    em.fillStyle = '#000000';
    em.fillRect(0, 0, ew, eh);
    const eyeG = em.createRadialGradient(pCx * 0.5, pCy * 0.5, 2, pCx * 0.5, pCy * 0.5, 42 + glow * 44);
    eyeG.addColorStop(0, '#ffffff');
    eyeG.addColorStop(0.36, hexToRgba(glow > 0.1 ? wishColor : accent, 0.94));
    eyeG.addColorStop(1, 'rgba(0,0,0,0)');
    em.fillStyle = eyeG;
    em.beginPath();
    em.arc(pCx * 0.5, pCy * 0.5, 42 + glow * 44, 0, Math.PI * 2);
    em.fill();
    em.fillStyle = hexToRgba(gold, 0.55 + glow * 0.45);
    em.fillRect(padX * 0.5, topY * 0.5, (w - padX * 2) * 0.5, 3);
    em.fillRect(padX * 0.5, botY * 0.5 - 3, (w - padX * 2) * 0.5, 3);
    this.drawSeamChargeGlow(em, ew, eh, wishColor, glow);

    if (!fullRebuild) return;

    this.bakePbrChannels(
      ew,
      eh,
      { baseRough: 136, baseMetal: 76, heroCutout: nearImg, heroRect, normalStrength: 2.75 },
      (rCtx, mCtx, eb) => {
        // Mirror 24K gold outer frame & sculpted crest
        rCtx.strokeStyle = 'rgb(30,30,30)';
        rCtx.lineWidth = 6.5;
        rCtx.strokeRect(padX * 0.5, topY * 0.5, (w - padX * 2) * 0.5, (botY - topY) * 0.5);
        mCtx.strokeStyle = 'rgb(246,246,246)';
        mCtx.lineWidth = 6.5;
        mCtx.strokeRect(padX * 0.5, topY * 0.5, (w - padX * 2) * 0.5, (botY - topY) * 0.5);

        const paintDiamond = (c2d: CanvasRenderingContext2D, col: string) => {
          c2d.save();
          c2d.translate(pCx * 0.5, pCy * 0.5);
          c2d.beginPath();
          c2d.moveTo(0, -34);
          c2d.lineTo(37, 0);
          c2d.lineTo(0, 34);
          c2d.lineTo(-37, 0);
          c2d.closePath();
          c2d.fillStyle = col;
          c2d.fill();
          c2d.restore();
        };
        paintDiamond(rCtx, 'rgb(28,28,28)');
        paintDiamond(mCtx, 'rgb(248,248,248)');

        eb.strokeStyle = '#e6e6e6';
        eb.lineWidth = 5;
        eb.strokeRect(padX * 0.5, topY * 0.5, (w - padX * 2) * 0.5, (botY - topY) * 0.5);
        paintDiamond(eb, '#ffffff');
      },
    );
  }

  /* ==================== SKIN 3: 暗夜体素 · MIDNIGHT NEON SILHOUETTE (`voxel`) ==================== */
  private renderVoxelSkin(
    card: ParallaxCardItem,
    theme: PackThemeConfig | undefined,
    deckCount: number,
    isYor: boolean,
    wishColor: string,
    glow: number,
    nearImg: HTMLImageElement | null,
    fullRebuild: boolean,
  ): void {
    const ctx = this.albedoCtx;
    const w = this.albedoCanvas.width;
    const h = this.albedoCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.47;
    const rimA = isYor ? '#ff467e' : '#8c5cff';
    const rimB = isYor ? '#ffd45c' : '#4cf0ff';

    // 1. Abyssal cobalt-indigo / midnight-crimson pixel-grid metallic substrate
    const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, h * 0.72);
    bg.addColorStop(0, isYor ? '#3d123b' : '#1c2d7c');
    bg.addColorStop(0.54, isYor ? '#180a26' : '#0b1442');
    bg.addColorStop(1, '#05081a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.strokeStyle = hexToRgba(rimB, 0.09);
    ctx.lineWidth = 1.4;
    for (let x = 0; x < w; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, 140);
      ctx.lineTo(x, h - 140);
      ctx.stroke();
    }
    for (let y = 140; y < h - 140; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();

    // Diagonal volumetric neon light beam
    ctx.save();
    const beam = ctx.createLinearGradient(w * 0.1, h * 0.75, w * 0.95, h * 0.25);
    beam.addColorStop(0, 'rgba(64, 142, 255, 0)');
    beam.addColorStop(0.38, hexToRgba(rimB, 0.24));
    beam.addColorStop(0.5, hexToRgba(rimA, 0.36));
    beam.addColorStop(0.65, 'rgba(72, 224, 255, 0.16)');
    beam.addColorStop(1, 'rgba(64, 142, 255, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.lineTo(w, h * 0.18);
    ctx.lineTo(w, h * 0.42);
    ctx.lineTo(0, h * 0.92);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Radial neon aura behind silhouette
    const aura = ctx.createRadialGradient(cx, cy, 40, cx, cy, 380 + glow * 130);
    aura.addColorStop(0, hexToRgba(glow > 0.1 ? wishColor : rimA, 0.46 + glow * 0.42));
    aura.addColorStop(0.52, hexToRgba(rimB, 0.22));
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    // 2. LIVE SOBEL NEON-OUTLINED HEROINE SILHOUETTE from real Apple Vision near.webp alpha!
    let silData: { silCanvas: HTMLCanvasElement; emCanvas: HTMLCanvasElement } | null = null;
    const silKey = `${card.foregroundImageSrc ?? card.id}_${rimA}_${rimB}`;
    if (nearImg && nearImg.naturalWidth > 0) {
      if (!this.silCache.has(silKey)) {
        this.silCache.set(silKey, buildNeonSilhouetteFromAlpha(nearImg, 512, 768, rimA, rimB));
      }
      silData = this.silCache.get(silKey) ?? null;
    }

    const silRect: Rect = { x: 112, y: 156, w: 800, h: 1020 };
    if (silData) {
      ctx.save();
      ctx.shadowColor = rimA;
      ctx.shadowBlur = 32;
      ctx.drawImage(silData.silCanvas, silRect.x, silRect.y, silRect.w, silRect.h);
      ctx.restore();
    }

    // 3. Blazing Electric-Gold / Neon Pixel Lightning Core on Chest
    const drawBolt = (c2d: CanvasRenderingContext2D, bx: number, by: number, sc: number, fill: string) => {
      c2d.save();
      c2d.translate(bx, by);
      c2d.scale(sc, sc);
      c2d.fillStyle = fill;
      c2d.beginPath();
      c2d.moveTo(14, -56);
      c2d.lineTo(-34, 8);
      c2d.lineTo(-2, 8);
      c2d.lineTo(-18, 58);
      c2d.lineTo(36, -8);
      c2d.lineTo(4, -8);
      c2d.closePath();
      c2d.fill();
      c2d.restore();
    };
    ctx.save();
    ctx.shadowColor = '#e8ff5c';
    ctx.shadowBlur = 34;
    drawBolt(ctx, cx, cy + 84, 1.28, '#e8ff5c');
    drawBolt(ctx, cx, cy + 84, 0.78, '#ffffff');
    ctx.restore();

    // Floating crisp neon voxel squares
    const voxels: Array<[number, number, number, string]> = [
      [182, 308, 22, '#5ceeff'],
      [836, 336, 26, rimA],
      [152, 756, 18, '#e8ff5c'],
      [858, 678, 24, '#5ceeff'],
      [234, 954, 16, rimB],
      [790, 906, 20, '#ffd85c'],
      [304, 268, 14, '#ffffff'],
      [718, 258, 16, '#7ce8ff'],
    ];
    for (const [vx, vy, vs, vc] of voxels) {
      ctx.fillStyle = vc;
      ctx.fillRect(vx, vy, vs, vs);
    }

    // 4. Top-Right Angled Wireframe Badge ("11 3D CARDS")
    ctx.save();
    ctx.translate(w - 178, 286);
    ctx.rotate(0.11);
    ctx.strokeStyle = 'rgba(176, 212, 255, 0.88)';
    ctx.lineWidth = 4;
    ctx.fillStyle = 'rgba(8, 14, 42, 0.76)';
    ctx.fillRect(-76, -44, 152, 88);
    ctx.strokeRect(-76, -44, 152, 88);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 42px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText(String(deckCount), 0, 5);
    ctx.fillStyle = '#92d8ff';
    ctx.font = '800 17px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText('3D CARDS', 0, 32);
    ctx.restore();

    // 5. Bold Tilted Chromatic-Offset Chrome Typography
    const titleScrim = ctx.createLinearGradient(0, h - 540, 0, h - 140);
    titleScrim.addColorStop(0, 'rgba(5, 8, 26, 0)');
    titleScrim.addColorStop(0.45, 'rgba(6, 10, 32, 0.86)');
    titleScrim.addColorStop(1, 'rgba(5, 8, 24, 0.96)');
    ctx.fillStyle = titleScrim;
    ctx.fillRect(0, h - 540, w, 400);

    const word1 = theme?.sealBadge ?? (isYor ? 'THORN' : 'ELEVEN');
    const word2 = 'VOXEL';
    ctx.save();
    ctx.translate(cx, h - 332);
    ctx.rotate(-0.075);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(72, 232, 255, 0.68)';
    ctx.font = 'italic 900 124px -apple-system, BlinkMacSystemFont, "Inter", "Arial Black", sans-serif';
    ctx.fillText(word1, -5, -18);
    ctx.fillStyle = hexToRgba(rimA, 0.68);
    ctx.fillText(word1, 5, -12);

    const titleGrad = ctx.createLinearGradient(0, -110, 0, 120);
    titleGrad.addColorStop(0, '#ffffff');
    titleGrad.addColorStop(0.55, '#eef5ff');
    titleGrad.addColorStop(1, '#98c4ff');
    ctx.fillStyle = titleGrad;
    ctx.shadowColor = hexToRgba(rimA, 0.72);
    ctx.shadowBlur = 24;
    ctx.fillText(word1, 0, -15);
    ctx.font = 'italic 900 94px -apple-system, BlinkMacSystemFont, "Inter", "Arial Black", sans-serif';
    ctx.fillText(word2, 0, 82);
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(4, 8, 24, 0.95)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#dceeff';
    ctx.font = '800 21px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `352-CUBE VOXEL REBUILD · ${theme?.slabSeriesLabel ?? 'ELEVEN'}`,
      cx,
      h - 180,
    );
    ctx.restore();

    this.drawCrimpsAndSheen(ctx, w, h, rimB);
    this.drawTearNotchAndPerf(ctx, w, h, '#6cecff');

    // 6. Selective HDR Emissive Map
    const em = this.emissiveCtx;
    const ew = this.emissiveCanvas.width;
    const eh = this.emissiveCanvas.height;
    em.fillStyle = '#000000';
    em.fillRect(0, 0, ew, eh);
    if (silData) {
      em.drawImage(silData.emCanvas, silRect.x * 0.5, silRect.y * 0.5, silRect.w * 0.5, silRect.h * 0.5);
    }
    drawBolt(em, cx * 0.5, (cy + 84) * 0.5, 0.72, '#f2ff6e');
    for (const [vx, vy, vs, vc] of voxels) {
      em.fillStyle = vc;
      em.fillRect(vx * 0.5, vy * 0.5, vs * 0.5, vs * 0.5);
    }
    this.drawSeamChargeGlow(em, ew, eh, wishColor, glow);

    if (!fullRebuild) return;

    this.bakePbrChannels(
      ew,
      eh,
      { baseRough: 112, baseMetal: 158, heroCutout: null, heroRect: null, normalStrength: 2.85 },
      (rCtx, _mCtx, eb) => {
        // Velvet-matte silhouette interior so metallic cobalt background & neon rim pop!
        if (silData) {
          rCtx.save();
          rCtx.globalAlpha = 0.72;
          rCtx.drawImage(silData.silCanvas, silRect.x * 0.5, silRect.y * 0.5, silRect.w * 0.5, silRect.h * 0.5);
          rCtx.restore();
          eb.drawImage(silData.emCanvas, silRect.x * 0.5, silRect.y * 0.5, silRect.w * 0.5, silRect.h * 0.5);
        }
        drawBolt(eb, cx * 0.5, (cy + 84) * 0.5, 0.74, '#ffffff');
      },
    );
  }

  /* ==================== SKIN 4: 古董火漆 · ANTIQUE WAX SEAL & SILK RIBBON (`crystal`) ==================== */
  private renderCrystalSkin(
    card: ParallaxCardItem,
    theme: PackThemeConfig | undefined,
    deckCount: number,
    isYor: boolean,
    wishColor: string,
    glow: number,
    fullImg: HTMLImageElement | null,
    nearImg: HTMLImageElement | null,
    fullRebuild: boolean,
  ): void {
    const ctx = this.albedoCtx;
    const w = this.albedoCanvas.width;
    const h = this.albedoCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.49;
    const gold = '#ecc064';
    const accent = theme?.accentRose ?? (isYor ? '#c82636' : '#3a6eb8');

    // Matte antique espresso/burgundy woven cross-linen foil substrate
    const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, h * 0.72);
    bg.addColorStop(0, isYor ? '#3d241d' : '#252b3b');
    bg.addColorStop(0.56, isYor ? '#1d1210' : '#141720');
    bg.addColorStop(1, '#0b0806');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 228, 168, 0.05)';
    ctx.lineWidth = 1;
    for (let i = 0; i < w; i += 18) {
      ctx.beginPath();
      ctx.moveTo(i, 140);
      ctx.lineTo(i, h - 140);
      ctx.stroke();
    }
    for (let j = 140; j < h - 140; j += 18) {
      ctx.beginPath();
      ctx.moveTo(0, j);
      ctx.lineTo(w, j);
      ctx.stroke();
    }
    ctx.restore();

    // Recessed antique vertical backdrop ribbon (behind heroine so her face is NEVER bisected!)
    const sealY = h * 0.635;
    ctx.save();
    ctx.fillStyle = 'rgba(14, 10, 8, 0.72)';
    ctx.fillRect(cx - 38, 224, 76, h - 404);
    ctx.strokeStyle = hexToRgba(gold, 0.65);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 34, 224);
    ctx.lineTo(cx - 34, h - 180);
    ctx.moveTo(cx + 34, 224);
    ctx.lineTo(cx + 34, h - 180);
    ctx.stroke();
    ctx.restore();

    // Full-clarity antique heroine portrait layered cleanly OVER the upper vertical ribbon!
    const clipRect: Rect = { x: 52, y: 224, w: w - 104, h: h - 404 };
    const heroRect: Rect = { x: 64, y: 226, w: w - 128, h: Math.round((w - 128) * 1.36) };
    const heroSrc = nearImg ?? fullImg;
    if (heroSrc) {
      this.drawHeroCutoutContained(ctx, heroSrc, clipRect, heroRect, 0.96, hexToRgba(gold, 0.25));
    }

    const footFade = ctx.createLinearGradient(0, h - 480, 0, h - 135);
    footFade.addColorStop(0, 'rgba(11, 8, 6, 0)');
    footFade.addColorStop(0.54, 'rgba(11, 8, 6, 0.82)');
    footFade.addColorStop(1, 'rgba(11, 8, 6, 0.96)');
    ctx.fillStyle = footFade;
    ctx.fillRect(0, h - 480, w, 345);

    // Lower horizontal gold-edged silk clasp ribbon & Central 3D Sculpted Wax Seal Stamp at waist height!
    ctx.save();
    ctx.fillStyle = 'rgba(14, 10, 8, 0.84)';
    ctx.fillRect(52, sealY - 32, w - 104, 64);
    ctx.fillRect(cx - 38, sealY, 76, h - 180 - sealY);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(52, sealY - 28);
    ctx.lineTo(w - 52, sealY - 28);
    ctx.moveTo(52, sealY + 28);
    ctx.lineTo(w - 52, sealY + 28);
    ctx.moveTo(cx - 34, sealY);
    ctx.lineTo(cx - 34, h - 180);
    ctx.moveTo(cx + 34, sealY);
    ctx.lineTo(cx + 34, h - 180);
    ctx.stroke();

    // Central Sculpted Physical Wax Seal Stamp!
    const waxR = 104;
    const waxGrad = ctx.createRadialGradient(cx - 28, sealY - 28, 12, cx, sealY, waxR);
    waxGrad.addColorStop(0, isYor ? '#ff947a' : '#8fd0ff');
    waxGrad.addColorStop(0.32, accent);
    waxGrad.addColorStop(0.84, isYor ? '#4e0c14' : '#14264e');
    waxGrad.addColorStop(1, '#1a0608');
    ctx.shadowColor = 'rgba(0,0,0,0.78)';
    ctx.shadowBlur = 24;
    ctx.beginPath();
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const r = waxR + Math.sin(a * 7) * 5 + Math.cos(a * 11) * 3;
      const px = cx + Math.cos(a) * r;
      const py = sealY + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = waxGrad;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = 'rgba(255, 220, 160, 0.78)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, sealY, 80, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, sealY, 68, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fff0cc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 30px Georgia, serif';
    ctx.fillText(theme?.sealBadge ?? (isYor ? 'THORN' : 'SEAL'), cx, sealY + 2);
    ctx.restore();

    const goldGrad = ctx.createLinearGradient(0, 160, w, h - 160);
    goldGrad.addColorStop(0, '#fff5cc');
    goldGrad.addColorStop(0.5, gold);
    goldGrad.addColorStop(1, '#9c6e22');

    ctx.save();
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 5;
    ctx.strokeRect(52, 224, w - 104, h - 404);
    ctx.textAlign = 'center';
    ctx.fillStyle = gold;
    ctx.font = '800 25px Georgia, serif';
    ctx.fillText('IMPERIAL ARCHIVE · WAX SEAL', cx, 274);

    const cnName = card.title.split('·')[0]?.trim() || card.title;
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#fff5d8';
    ctx.font = '800 54px "Songti SC", "STSong", "PingFang SC", serif';
    ctx.fillText(`古 董 火 漆 · ${cnName}`, cx, h - 252);
    ctx.shadowBlur = 0;
    ctx.fillStyle = gold;
    ctx.font = '700 21px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`72-SHARD CRYSTAL SHATTER · ${deckCount} CARDS`, cx, h - 204);
    ctx.restore();

    this.drawCrimpsAndSheen(ctx, w, h, goldGrad);
    this.drawTearNotchAndPerf(ctx, w, h, gold);

    // Emissive: glowing fracture aura from central wax seal
    const em = this.emissiveCtx;
    const ew = this.emissiveCanvas.width;
    const eh = this.emissiveCanvas.height;
    em.fillStyle = '#000000';
    em.fillRect(0, 0, ew, eh);
    const eGrad = em.createRadialGradient(ew * 0.5, sealY * 0.5, 4, ew * 0.5, sealY * 0.5, 92 + glow * 80);
    eGrad.addColorStop(0, hexToRgba(glow > 0.05 ? wishColor : accent, 0.34 + glow * 0.66));
    eGrad.addColorStop(1, 'rgba(0,0,0,0)');
    em.fillStyle = eGrad;
    em.fillRect(0, 0, ew, eh);
    this.drawSeamChargeGlow(em, ew, eh, wishColor, glow);

    if (!fullRebuild) return;

    this.bakePbrChannels(
      ew,
      eh,
      { baseRough: 148, baseMetal: 94, heroCutout: nearImg, heroRect, normalStrength: 2.7 },
      (rCtx, mCtx, eb) => {
        // Glossy sculpted wax seal disc & gold frame
        rCtx.strokeStyle = 'rgb(38,38,38)';
        rCtx.lineWidth = 5;
        rCtx.strokeRect(26, 112, ew - 52, eh - 202);
        mCtx.strokeStyle = 'rgb(240,240,240)';
        mCtx.lineWidth = 5;
        mCtx.strokeRect(26, 112, ew - 52, eh - 202);

        rCtx.fillStyle = 'rgb(52,52,52)';
        rCtx.beginPath();
        rCtx.arc(ew * 0.5, sealY * 0.5, 55, 0, Math.PI * 2);
        rCtx.fill();

        eb.strokeStyle = '#dcdcdc';
        eb.lineWidth = 4;
        eb.strokeRect(26, 112, ew - 52, eh - 202);
        // Physically raised wax seal disc in tangent normal map!
        eb.fillStyle = '#f4f4f4';
        eb.beginPath();
        eb.arc(ew * 0.5, sealY * 0.5, 55, 0, Math.PI * 2);
        eb.fill();
        eb.strokeStyle = '#505050';
        eb.lineWidth = 4;
        eb.beginPath();
        eb.arc(ew * 0.5, sealY * 0.5, 40, 0, Math.PI * 2);
        eb.stroke();
      },
    );
  }

  /* ==================== SKIN 5: 黑曜星门 · LIQUID OBSIDIAN CHROME (`vortex`) ==================== */
  private renderVortexSkin(
    card: ParallaxCardItem,
    _theme: PackThemeConfig | undefined,
    deckCount: number,
    isYor: boolean,
    wishColor: string,
    glow: number,
    fullImg: HTMLImageElement | null,
    nearImg: HTMLImageElement | null,
    fullRebuild: boolean,
  ): void {
    const ctx = this.albedoCtx;
    const w = this.albedoCanvas.width;
    const h = this.albedoCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.47;
    const plat = '#e8effa';
    const accent = isYor ? '#ff6ea1' : '#98c8ff';

    const bg = ctx.createRadialGradient(cx, cy, 30, cx, cy, h * 0.7);
    bg.addColorStop(0, isYor ? '#28182e' : '#1a2542');
    bg.addColorStop(0.52, '#0a0d18');
    bg.addColorStop(1, '#04050a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Platinum astronomical coordinate meridians & nested diamond star-gate
    ctx.save();
    ctx.strokeStyle = hexToRgba(plat, 0.24);
    ctx.lineWidth = 1.6;
    [180, 290, 395].forEach((r) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.76, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r * 0.76, cy);
      ctx.closePath();
      ctx.stroke();
    });
    ctx.strokeStyle = hexToRgba(accent, 0.3);
    ctx.beginPath();
    ctx.moveTo(cx, 210);
    ctx.lineTo(cx, h - 180);
    ctx.moveTo(56, cy);
    ctx.lineTo(w - 56, cy);
    ctx.stroke();
    ctx.restore();

    const aura = ctx.createRadialGradient(cx, cy, 20, cx, cy, 350 + glow * 140);
    aura.addColorStop(0, hexToRgba(glow > 0.06 ? wishColor : accent, 0.44 + glow * 0.42));
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 150, w, h - 300);

    const clipRect: Rect = { x: 52, y: 224, w: w - 104, h: h - 404 };
    const heroRect: Rect = { x: 64, y: 228, w: w - 128, h: Math.round((w - 128) * 1.38) };
    const heroSrc = nearImg ?? fullImg;
    if (heroSrc) {
      this.drawHeroCutoutContained(ctx, heroSrc, clipRect, heroRect, 1.0, hexToRgba(accent, 0.44));
    }

    const footFade = ctx.createLinearGradient(0, h - 490, 0, h - 135);
    footFade.addColorStop(0, 'rgba(4, 5, 10, 0)');
    footFade.addColorStop(0.54, 'rgba(4, 5, 10, 0.80)');
    footFade.addColorStop(1, 'rgba(4, 5, 10, 0.96)');
    ctx.fillStyle = footFade;
    ctx.fillRect(0, h - 490, w, 355);

    const platGrad = ctx.createLinearGradient(0, 160, w, h - 160);
    platGrad.addColorStop(0, '#ffffff');
    platGrad.addColorStop(0.45, plat);
    platGrad.addColorStop(0.8, '#7e8ea8');
    platGrad.addColorStop(1, '#eef4ff');

    ctx.save();
    ctx.strokeStyle = platGrad;
    ctx.lineWidth = 4.4;
    ctx.strokeRect(50, 222, w - 100, h - 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = plat;
    ctx.font = '800 24px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('OBSIDIAN MIRROR · STAR GATE', cx, 268);

    const cnName = card.title.split('·')[0]?.trim() || card.title;
    ctx.shadowColor = 'rgba(0,0,0,0.88)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 54px "Songti SC", "STSong", "PingFang SC", serif';
    ctx.fillText(`黑 曜 星 门 · ${cnName}`, cx, h - 252);
    ctx.shadowBlur = 0;
    ctx.fillStyle = accent;
    ctx.font = '700 21px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `6-TENDRIL SINGULARITY · ${deckCount} CARDS`,
      cx,
      h - 204,
    );
    ctx.restore();

    this.drawCrimpsAndSheen(ctx, w, h, platGrad);
    this.drawTearNotchAndPerf(ctx, w, h, plat);

    const em = this.emissiveCtx;
    const ew = this.emissiveCanvas.width;
    const eh = this.emissiveCanvas.height;
    em.fillStyle = '#000000';
    em.fillRect(0, 0, ew, eh);
    em.strokeStyle = hexToRgba(glow > 0.05 ? wishColor : accent, 0.34 + glow * 0.66);
    em.lineWidth = 2.6 + glow * 3;
    const dr = 95;
    em.beginPath();
    em.moveTo(ew * 0.5, cy * 0.5 - dr);
    em.lineTo(ew * 0.5 + dr * 0.76, cy * 0.5);
    em.lineTo(ew * 0.5, cy * 0.5 + dr);
    em.lineTo(ew * 0.5 - dr * 0.76, cy * 0.5);
    em.closePath();
    em.stroke();
    this.drawSeamChargeGlow(em, ew, eh, wishColor, glow);

    if (!fullRebuild) return;

    // Ultra-mirror liquid obsidian chrome PBR channel!
    this.bakePbrChannels(
      ew,
      eh,
      { baseRough: 52, baseMetal: 214, heroCutout: nearImg, heroRect, normalStrength: 2.65 },
      (_rCtx, _mCtx, eb) => {
        eb.strokeStyle = '#ececec';
        eb.lineWidth = 3.5;
        eb.strokeRect(25, 111, ew - 50, eh - 200);
        eb.beginPath();
        eb.moveTo(ew * 0.5, cy * 0.5 - 145);
        eb.lineTo(ew * 0.5 + 110, cy * 0.5);
        eb.lineTo(ew * 0.5, cy * 0.5 + 145);
        eb.lineTo(ew * 0.5 - 110, cy * 0.5);
        eb.closePath();
        eb.stroke();
      },
    );
  }

  /* ==================== SKIN 6: 高定星盘 · UPGRADED PBR MUSEUM MYLAR (`classic`) ==================== */
  private renderClassicSkin(
    _card: ParallaxCardItem,
    theme: PackThemeConfig | undefined,
    deckCount: number,
    _isYor: boolean,
    wishColor: string,
    glow: number,
    fullImg: HTMLImageElement | null,
    nearImg: HTMLImageElement | null,
    fullRebuild: boolean,
  ): void {
    const ctx = this.albedoCtx;
    const w = this.albedoCanvas.width;
    const h = this.albedoCanvas.height;
    const ink = theme?.inkColor ?? PARALLAX_PALETTE.ink;
    const rose = theme?.accentRose ?? PARALLAX_PALETTE.rosePack;

    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, w, h);

    const clipRect: Rect = { x: 0, y: 186, w, h: h - 322 };
    const heroRect: Rect = { x: 0, y: 186, w, h: h - 322 };
    if (fullImg) {
      this.drawHeroCutoutContained(ctx, fullImg, clipRect, heroRect, 1.0);
    }

    const bottomFade = ctx.createLinearGradient(0, h - 520, 0, h - 135);
    bottomFade.addColorStop(0, 'rgba(6, 23, 32, 0)');
    bottomFade.addColorStop(0.56, 'rgba(6, 23, 32, 0.58)');
    bottomFade.addColorStop(1, 'rgba(6, 23, 32, 0.94)');
    ctx.fillStyle = bottomFade;
    ctx.fillRect(0, h - 520, w, 385);

    const foilVert = createFoilLinearGradient(ctx, 0, 180, 0, h - 140);
    ctx.fillStyle = foilVert;
    ctx.fillRect(22, 200, 3.2, h - 356);
    ctx.fillRect(29, 200, 1.8, h - 356);
    ctx.fillRect(w - 25, 200, 3.2, h - 356);
    ctx.fillRect(w - 31, 200, 1.8, h - 356);

    ctx.fillStyle = 'rgba(220, 250, 255, 0.88)';
    for (let i = 0; i < deckCount; i++) {
      const ty = h - 410 + i * 13;
      const tw = i === deckCount - 1 ? 22 : i % 2 === 0 ? 15 : 10;
      ctx.fillRect(34, ty, tw, 2.5);
      ctx.fillRect(w - 34 - tw, ty, tw, 2.5);
    }

    // Metallic top crimson chevron tear banner + 11 perforated dashes
    const crimpGrad = createFoilLinearGradient(ctx, 0, 0, w, 130);
    this.drawCrimpsAndSheen(ctx, w, h, crimpGrad);

    ctx.fillStyle = rose;
    ctx.fillRect(0, 44, w, 78);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 9.5;
    for (let i = 0; i < 3; i++) {
      const lx = 54 + i * 38;
      ctx.beginPath();
      ctx.moveTo(lx, 62);
      ctx.lineTo(lx + 22, 83);
      ctx.lineTo(lx, 104);
      ctx.stroke();

      const rx = w - 54 - i * 38;
      ctx.beginPath();
      ctx.moveTo(rx, 62);
      ctx.lineTo(rx - 22, 83);
      ctx.lineTo(rx, 104);
      ctx.stroke();
    }

    const dashFoil = createFoilLinearGradient(ctx, 270, 70, 760, 95);
    for (let i = 0; i < Math.min(11, deckCount); i++) {
      const dx = 286 + i * 43;
      ctx.fillStyle = ink;
      ctx.fillRect(dx, 71, 21, 24);
      ctx.fillStyle = dashFoil;
      ctx.fillRect(dx + 21, 71, 6, 24);
    }

    this.drawTearNotchAndPerf(ctx, w, h, rose);
    const starY = h - 302;
    drawStarDialEmblem(ctx, w * 0.5, starY, 0.88, PARALLAX_PALETTE.roseEmblem);

    if (theme?.seriesCode) {
      ctx.fillStyle = 'rgba(207, 249, 252, 0.78)';
      ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(theme.seriesCode, w * 0.5, h - 170);
    }

    const em = this.emissiveCtx;
    const ew = this.emissiveCanvas.width;
    const eh = this.emissiveCanvas.height;
    em.fillStyle = '#000000';
    em.fillRect(0, 0, ew, eh);
    // Subtle glowing crimson core of Star-Dial emblem
    const coreG = em.createRadialGradient(ew * 0.5, starY * 0.5, 2, ew * 0.5, starY * 0.5, 30 + glow * 30);
    coreG.addColorStop(0, hexToRgba(rose, 0.85));
    coreG.addColorStop(1, 'rgba(0,0,0,0)');
    em.fillStyle = coreG;
    em.fillRect(0, 0, ew, eh);
    this.drawSeamChargeGlow(em, ew, eh, wishColor, glow);

    if (!fullRebuild) return;

    this.bakePbrChannels(
      ew,
      eh,
      { baseRough: 112, baseMetal: 96, heroCutout: nearImg, heroRect, normalStrength: 2.55 },
      (rCtx, mCtx, eb) => {
        // Glossy metallic Star-Dial medallion + side pinstripes
        rCtx.fillStyle = 'rgb(34,34,34)';
        rCtx.beginPath();
        rCtx.arc(ew * 0.5, starY * 0.5, 44, 0, Math.PI * 2);
        rCtx.fill();
        mCtx.fillStyle = 'rgb(242,242,242)';
        mCtx.beginPath();
        mCtx.arc(ew * 0.5, starY * 0.5, 44, 0, Math.PI * 2);
        mCtx.fill();

        eb.fillStyle = '#ececec';
        eb.beginPath();
        eb.arc(ew * 0.5, starY * 0.5, 44, 0, Math.PI * 2);
        eb.fill();
      },
    );
  }

  /* ==================== COLLECTOR BACK WRAPPER (WITH FIN SEAL, BARCODE & DROP ODDS) ==================== */
  private renderBackWrapper(
    skin: RipVfxArchetype,
    card: ParallaxCardItem,
    theme: PackThemeConfig | undefined,
    deckCount: number,
    isYor: boolean,
  ): void {
    const ctx = this.backCtx;
    const w = this.backCanvas.width;
    const h = this.backCanvas.height;
    const cx = w * 0.5;
    const baseDark = this.pickBackFinColor(skin, isYor);
    const accent = isYor ? '#ff4678' : '#78c8ff';
    const gold = skin === 'vortex' ? '#dce8ff' : '#f4cf74';

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#070a14');
    bg.addColorStop(0.5, baseDark);
    bg.addColorStop(1, '#05070f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Center vertical physical Fin Seal shadow & highlight fold
    const fin = ctx.createLinearGradient(cx - 28, 0, cx + 28, 0);
    fin.addColorStop(0, 'rgba(0,0,0,0)');
    fin.addColorStop(0.42, 'rgba(0,0,0,0.48)');
    fin.addColorStop(0.5, 'rgba(255,255,255,0.24)');
    fin.addColorStop(0.58, 'rgba(0,0,0,0.38)');
    fin.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fin;
    ctx.fillRect(cx - 28, 0, 56, h);

    // Left-half technical specs + authentic foil barcode
    ctx.save();
    ctx.fillStyle = 'rgba(225, 236, 255, 0.58)';
    ctx.font = '700 12.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(theme?.slabSeriesLabel ?? 'COLLECTOR SERIES', 34, 152);
    ctx.fillText(`${deckCount} HOLO 3D CARDS`, 34, 174);
    ctx.fillText('5-PLANE PARALLAX', 34, 196);
    ctx.fillText('SHADOWBOX COLLECTION', 34, 218);

    // Retail foil barcode block (bottom-left)
    ctx.fillStyle = 'rgba(244, 248, 255, 0.88)';
    ctx.fillRect(34, h - 196, 140, 64);
    ctx.fillStyle = '#090c18';
    for (let i = 0; i < 24; i++) {
      const bw = (i * 7 + card.number) % 3 === 0 ? 4 : 2;
      ctx.fillRect(42 + i * 5.2, h - 188, bw, 46);
    }

    ctx.fillStyle = hexToRgba(gold, 0.82);
    ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('COLLECTOR GUIDE', cx + 26, 152);
    ctx.fillStyle = 'rgba(210, 224, 248, 0.68)';
    ctx.fillText('TEAR ACROSS TOP', cx + 26, 178);
    ctx.fillText('FLIP TO REVEAL', cx + 26, 200);
    ctx.fillText('TAP TO INSPECT', cx + 26, 222);

    // Subtle edition emblem stamp on bottom-right
    drawStarDialEmblem(ctx, cx + 124, h - 164, 0.34, accent);
    ctx.restore();

    this.drawCrimpsAndSheen(ctx, w, h, gold);
  }

  public dispose(): void {
    this.imgCache.forEach(({ img }) => { img.onload = null; });
    this.imgCache.clear();
    this.albedoTex.dispose();
    this.normalTex.dispose();
    this.backNormalTex.dispose();
    this.roughTex.dispose();
    this.metalTex.dispose();
    this.emissiveTex.dispose();
    this.backTex.dispose();
  }
}
