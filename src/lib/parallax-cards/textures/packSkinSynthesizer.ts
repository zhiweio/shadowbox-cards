/**
 * The six wrapper prints share a stock, crimp dies and type plate. Each carries
 * its own relief, spot foil, and animated emissive details. Canvas dimensions
 * are 1024 × 1536 for the print and half that for the PBR maps and back.
 */
import * as THREE from 'three';
import { PACK_GEOMETRY, PRINT_INK } from '../tokens/motionTokens';
import { drawStarDialEmblem } from './proceduralMaps';
import { resolvePackFoilEdition, type PackFoilEdition } from './packEditions';
import type { PackThemeConfig, ParallaxCardItem, RipVfxArchetype } from '../types';

const TEETH_COUNT = PACK_GEOMETRY.teethCount;
const SEAM_V = PACK_GEOMETRY.bodySplit;

function hexToRgba(hex: string, alpha: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) hex = PRINT_INK.brass;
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

/** Reuse the same folds and heat-seal ridges when changing covers. */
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

/** Combine the folds, embossed details and portrait relief in tangent space. */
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

/** Cut the voxel silhouette and emboss mask from the artwork’s exterior contour. */
function buildSilhouetteFromAlpha(
  nearImg: HTMLImageElement,
  targetW: number,
  targetH: number,
  rimHex: string,
  fillHex: string = PRINT_INK.sea,
): { silCanvas: HTMLCanvasElement; emCanvas: HTMLCanvasElement } {
  const c = document.createElement('canvas');
  c.width = targetW;
  c.height = targetH;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(nearImg, 0, 0, targetW, targetH);
  const src = ctx.getImageData(0, 0, targetW, targetH).data;

  // Flood-fill from the outside so internal gaps stay part of the silhouette.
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
  const [rr, rg, rb] = parseRgb(rimHex);
  const [ir, ig, ib] = parseRgb(fillHex);
  for (let y = 3; y < targetH - 3; y++) {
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
      const p = idx * 4;
      if (maxN !== minN) {
        out[p] = em[p] = rr;
        out[p + 1] = em[p + 1] = rg;
        out[p + 2] = em[p + 2] = rb;
        out[p + 3] = 255;
        em[p + 3] = 200;
      } else if (cur) {
        out[p] = ir;
        out[p + 1] = ig;
        out[p + 2] = ib;
        out[p + 3] = 255;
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
  packId?: string;
  edition?: PackFoilEdition;
  theme?: PackThemeConfig;
  deckCount: number;
  glow?: number;
  wishColor?: string;
  fullRebuild?: boolean;
  onAssetLoaded?: () => void;
}

export interface PackSkinVisualStyle {
  backFinHex: string;
  emissiveIntensity: number;
  pbr: PackFoilEdition['pbr'];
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
  private readonly imgCache = new Map<
    string,
    { img: HTMLImageElement; loaded: boolean; failed: boolean; promise?: Promise<boolean> }
  >();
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
      if (existing.loaded) return existing.img;
      if (!existing.failed && onReady && existing.promise) {
        existing.promise.then((ok) => {
          if (ok) onReady();
        });
      }
      return null;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const entry: { img: HTMLImageElement; loaded: boolean; failed: boolean; promise?: Promise<boolean> } = {
      img,
      loaded: false,
      failed: false,
    };
    entry.promise = new Promise<boolean>((resolve) => {
      img.onload = () => {
        entry.loaded = true;
        onReady?.();
        resolve(true);
      };
      img.onerror = () => {
        entry.failed = true;
        resolve(false);
      };
    });
    this.imgCache.set(src, entry);
    img.src = src;
    return null;
  }

  public async preloadCard(card: ParallaxCardItem, skin: RipVfxArchetype): Promise<void> {
    const fullSrc = card.coverImageSrc ?? card.backgroundImageSrc;
    const nearSrc = card.foregroundImageSrc;
    const wait = (src: string | undefined): Promise<boolean> => {
      if (!src) return Promise.resolve(false);
      if (this.loadImg(src)) return Promise.resolve(true);
      return this.imgCache.get(src)?.promise ?? Promise.resolve(false);
    };
    if (skin === 'classic') {
      await Promise.all([wait(fullSrc), wait(nearSrc)]);
      return;
    }
    if (nearSrc) {
      const ok = await wait(nearSrc);
      if (ok || skin === 'voxel') return;
    }
    await wait(fullSrc);
  }

  public render(opts: PackSkinRenderOptions): PackSkinVisualStyle {
    const {
      skin,
      card,
      packId,
      edition: explicitEdition,
      theme,
      deckCount,
      glow = 0,
      wishColor,
      fullRebuild = true,
      onAssetLoaded,
    } = opts;

    const edition = explicitEdition ?? resolvePackFoilEdition(packId, theme);
    const activeWish = wishColor ?? edition.trim;

    const nearImg = this.loadImg(card.foregroundImageSrc, onAssetLoaded);
    const nearFailed = card.foregroundImageSrc ? Boolean(this.imgCache.get(card.foregroundImageSrc)?.failed) : true;
    const needFull = skin === 'classic' || !card.foregroundImageSrc || nearFailed;
    const fullImg = needFull ? this.loadImg(card.coverImageSrc ?? card.backgroundImageSrc, onAssetLoaded) : null;

    this.drawStock(skin, edition);

    if (skin === 'slash') {
      this.renderSlashSkin(card, theme, edition, deckCount, activeWish, glow, fullImg, nearImg, fullRebuild);
    } else if (skin === 'lightning') {
      this.renderLightningSkin(card, theme, edition, deckCount, activeWish, glow, fullImg, nearImg, fullRebuild);
    } else if (skin === 'voxel') {
      this.renderVoxelSkin(card, theme, edition, deckCount, activeWish, glow, nearImg, fullRebuild);
    } else if (skin === 'crystal') {
      this.renderCrystalSkin(card, theme, edition, deckCount, activeWish, glow, fullImg, nearImg, fullRebuild);
    } else if (skin === 'vortex') {
      this.renderVortexSkin(card, theme, edition, deckCount, activeWish, glow, fullImg, nearImg, fullRebuild);
    } else {
      this.renderClassicSkin(card, theme, edition, deckCount, activeWish, glow, fullImg, nearImg, fullRebuild);
    }

    if (fullRebuild) {
      this.renderBackWrapper(card, theme, edition, deckCount);
      this.normalTex.needsUpdate = true;
      this.roughTex.needsUpdate = true;
      this.metalTex.needsUpdate = true;
      this.backTex.needsUpdate = true;
    }

    this.albedoTex.needsUpdate = true;
    this.emissiveTex.needsUpdate = true;

    const emissiveIntensity =
      (skin === 'voxel' ? 1.55 : skin === 'slash' ? 1.38 : 1.24) + glow * 1.45;
    return { backFinHex: edition.backFinHex, emissiveIntensity, pbr: edition.pbr };
  }

  private drawStock(skin: RipVfxArchetype, edition: PackFoilEdition) {
    const ctx = this.albedoCtx;
    const { width: w, height: h } = this.albedoCanvas;
    ctx.fillStyle = edition.stock;
    ctx.fillRect(0, 0, w, h);
    if (skin === 'classic' || skin === 'voxel') return;

    const cx = w * 0.5;
    const cy = 692;
    ctx.save();

    if (edition.motif === 'astrolabe') {
      ctx.translate(cx, cy);
      ctx.fillStyle = hexToRgba(edition.patternInk, 0.52);
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 2;
      for (const r of [364, 400, 426]) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(0, 0, 462, 160, -0.44, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 120; i++) {
        ctx.fillRect(-1.5, -426, 3, i % 5 === 0 ? 25 : 10);
        ctx.rotate(Math.PI / 60);
      }
      ctx.fillStyle = edition.trim;
      for (const [x, y, size] of [[-308, -246, 30], [328, -222, 22], [-352, 44, 12], [354, -273, 10]]) {
        this.drawFourPointStar(ctx, x, y, size);
      }
    } else if (edition.motif === 'urushi-wave') {
      // Japanese Seigaiha concentric lacquer wave arcs + vertical gold hairlines
      ctx.strokeStyle = hexToRgba(edition.patternInk, 0.14);
      ctx.lineWidth = 1.6;
      const stepX = 128;
      const stepY = 66;
      for (let row = 0; row < 17; row++) {
        const y = 230 + row * stepY;
        const offsetX = row % 2 === 0 ? 0 : stepX * 0.5;
        for (let col = -1; col <= 9; col++) {
          const x = col * stepX + offsetX;
          for (const r of [56, 42, 28, 14]) {
            ctx.beginPath();
            ctx.arc(x, y, r, Math.PI, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
      // Precision gold solar halo behind the heroine
      ctx.strokeStyle = hexToRgba(edition.trim, 0.42);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy - 28, 344, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(edition.trim, 0.24);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy - 28, 368, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = edition.trim;
      this.drawFourPointStar(ctx, cx - 318, cy - 318, 18);
      this.drawFourPointStar(ctx, cx + 318, cy - 318, 14);
    } else if (edition.motif === 'palace-arch') {
      // Fine silk brocade vertical micro-weave + imperial stepped octagonal arch
      ctx.strokeStyle = hexToRgba(edition.patternInk, 0.08);
      ctx.lineWidth = 1.2;
      for (let x = 64; x < w - 64; x += 18) {
        ctx.beginPath();
        ctx.moveTo(x, 224);
        ctx.lineTo(x, h - 350);
        ctx.stroke();
      }
      ctx.strokeStyle = hexToRgba(edition.trim, 0.5);
      ctx.lineWidth = 2.6;
      const drawOctFrame = (pad: number, bevel: number) => {
        const l = pad;
        const r = w - pad;
        const t = 250 + (pad - 74);
        const b = h - 376 - (pad - 74) * 0.5;
        ctx.beginPath();
        ctx.moveTo(l + bevel, t);
        ctx.lineTo(r - bevel, t);
        ctx.lineTo(r, t + bevel);
        ctx.lineTo(r, b - bevel);
        ctx.lineTo(r - bevel, b);
        ctx.lineTo(l + bevel, b);
        ctx.lineTo(l, b - bevel);
        ctx.lineTo(l, t + bevel);
        ctx.closePath();
        ctx.stroke();
      };
      drawOctFrame(76, 68);
      ctx.strokeStyle = hexToRgba(edition.patternInk, 0.34);
      ctx.lineWidth = 1.4;
      drawOctFrame(92, 60);
      ctx.beginPath();
      ctx.arc(cx, cy - 12, 332, 0, Math.PI * 2);
      ctx.stroke();
    } else if (edition.motif === 'atelier-mat') {
      // Parisian haute-couture blind-debossed passe-partout gallery mat
      ctx.fillStyle = edition.stockDeep;
      ctx.fillRect(68, 244, w - 136, h - 608);
      ctx.fillStyle = edition.stock;
      ctx.fillRect(92, 268, w - 184, h - 656);
      ctx.strokeStyle = hexToRgba(edition.patternInk, 0.36);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(92, 268, w - 184, h - 656);
      // Subtle geometric compass medallion watermark in the cotton rag
      ctx.strokeStyle = hexToRgba(edition.patternInk, 0.28);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy - 22, 304, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy - 22, 280, 0, Math.PI * 2);
      ctx.stroke();
      // Minimalist corner registration marks
      ctx.strokeStyle = hexToRgba(edition.trim, 0.85);
      ctx.lineWidth = 2.2;
      const marks: Array<[number, number, number, number]> = [
        [108, 284, 1, 1],
        [w - 108, 284, -1, 1],
        [108, h - 404, 1, -1],
        [w - 108, h - 404, -1, -1],
      ];
      for (const [mx, my, dx, dy] of marks) {
        ctx.beginPath();
        ctx.moveTo(mx, my + dy * 28);
        ctx.lineTo(mx, my);
        ctx.lineTo(mx + dx * 28, my);
        ctx.stroke();
      }
    } else if (edition.motif === 'botanical-trellis') {
      // Art-Nouveau pointed lancet arch + subtle diamond cloisonne trellis
      ctx.strokeStyle = hexToRgba(edition.patternInk, 0.12);
      ctx.lineWidth = 1.3;
      for (let d = -h; d < w + h; d += 74) {
        ctx.beginPath();
        ctx.moveTo(d, 224);
        ctx.lineTo(d + 540, h - 350);
        ctx.moveTo(d + 540, 224);
        ctx.lineTo(d, h - 350);
        ctx.stroke();
      }
      ctx.fillStyle = hexToRgba(edition.stock, 0.72);
      ctx.beginPath();
      ctx.arc(cx, cy - 12, 344, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(edition.trim, 0.56);
      ctx.lineWidth = 2.6;
      const drawArch = (inset: number) => {
        const l = inset;
        const r = w - inset;
        const springY = 576;
        const topY = 256 + (inset - 76);
        const botY = h - 372;
        ctx.beginPath();
        ctx.moveTo(l, botY);
        ctx.lineTo(l, springY);
        ctx.quadraticCurveTo(l, topY + 60, cx, topY);
        ctx.quadraticCurveTo(r, topY + 60, r, springY);
        ctx.lineTo(r, botY);
        ctx.closePath();
        ctx.stroke();
      };
      drawArch(78);
      ctx.strokeStyle = hexToRgba(edition.patternInk, 0.36);
      ctx.lineWidth = 1.4;
      drawArch(96);
      // Faceted corner diamond studs
      ctx.fillStyle = edition.trim;
      for (const [dx, dy] of [[104, 286], [w - 104, 286], [104, h - 404], [w - 104, h - 404]]) {
        ctx.beginPath();
        ctx.moveTo(dx, dy - 12);
        ctx.lineTo(dx + 12, dy);
        ctx.lineTo(dx, dy + 12);
        ctx.lineTo(dx - 12, dy);
        ctx.closePath();
        ctx.fill();
      }
    } else if (edition.motif === 'prism-cathedral') {
      // Faceted nocturnal diamond prism + twin platinum cathedral ribs
      ctx.strokeStyle = hexToRgba(edition.patternInk, 0.24);
      ctx.lineWidth = 1.8;
      for (const [rx, ry] of [[372, 466], [308, 392], [236, 304]]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - ry);
        ctx.lineTo(cx + rx, cy);
        ctx.lineTo(cx, cy + ry);
        ctx.lineTo(cx - rx, cy);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.strokeStyle = hexToRgba(edition.trim, 0.36);
      ctx.lineWidth = 1.5;
      for (const rx of [98, 114, w - 114, w - 98]) {
        ctx.beginPath();
        ctx.moveTo(rx, 240);
        ctx.lineTo(rx, h - 364);
        ctx.stroke();
      }
      ctx.fillStyle = edition.trim;
      this.drawFourPointStar(ctx, cx, 266, 20);
      this.drawFourPointStar(ctx, cx - 320, cy, 14);
      this.drawFourPointStar(ctx, cx + 320, cy, 14);
    } else if (edition.motif === 'solaris-rays') {
      // Art-Deco sunburst geometry + concentric bronze solar rings
      ctx.save();
      ctx.translate(cx, cy - 32);
      ctx.strokeStyle = hexToRgba(edition.patternInk, 0.2);
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        const inner = i % 2 === 0 ? 204 : 254;
        const outer = i % 2 === 0 ? 430 : 386;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        ctx.stroke();
      }
      ctx.strokeStyle = hexToRgba(edition.trim, 0.5);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 316, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 344, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      // Art-Deco stepped corner pilasters
      ctx.strokeStyle = hexToRgba(edition.trim, 0.65);
      ctx.lineWidth = 2.2;
      const stepCorner = (x: number, y: number, sx: number, sy: number) => {
        ctx.beginPath();
        ctx.moveTo(x, y + sy * 62);
        ctx.lineTo(x + sx * 18, y + sy * 62);
        ctx.lineTo(x + sx * 18, y + sy * 18);
        ctx.lineTo(x + sx * 62, y + sy * 18);
        ctx.lineTo(x + sx * 62, y);
        ctx.stroke();
      };
      stepCorner(70, 246, 1, 1);
      stepCorner(w - 70, 246, -1, 1);
      stepCorner(70, h - 376, 1, -1);
      stepCorner(w - 70, h - 376, -1, -1);
    } else if (edition.motif === 'sakura-arch') {
      // Domed Edo-modern arch + delicate geometric blossom motifs
      ctx.strokeStyle = hexToRgba(edition.patternInk, 0.36);
      ctx.lineWidth = 2.2;
      const drawDome = (inset: number) => {
        const l = inset;
        const r = w - inset;
        const rad = (r - l) * 0.5;
        const domeY = 264 + rad;
        const botY = h - 372;
        ctx.beginPath();
        ctx.moveTo(l, botY);
        ctx.lineTo(l, domeY);
        ctx.arc(cx, domeY, rad, Math.PI, 0);
        ctx.lineTo(r, botY);
        ctx.closePath();
        ctx.stroke();
      };
      drawDome(82);
      ctx.strokeStyle = hexToRgba(edition.trim, 0.48);
      ctx.lineWidth = 1.4;
      drawDome(98);
      ctx.beginPath();
      ctx.arc(cx, cy - 36, 304, 0, Math.PI * 2);
      ctx.stroke();
      // Minimal geometric 4-petal rose-gold blossoms
      ctx.fillStyle = hexToRgba(edition.trim, 0.78);
      for (const [bx, by, bs] of [[126, 314, 15], [w - 126, 314, 15], [140, 886, 12], [w - 140, 886, 12]]) {
        this.drawFourPointStar(ctx, bx, by, bs);
      }
    }

    ctx.restore();
  }

  private drawFourPointStar(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.quadraticCurveTo(0.14, -0.14, 0.85, 0);
    ctx.quadraticCurveTo(0.14, 0.14, 0, 1);
    ctx.quadraticCurveTo(-0.14, 0.14, -0.85, 0);
    ctx.quadraticCurveTo(-0.14, -0.14, 0, -1);
    ctx.fill();
    ctx.restore();
  }

  private drawNameplate(
    card: ParallaxCardItem,
    theme: PackThemeConfig | undefined,
    edition: PackFoilEdition,
    count: number,
  ) {
    const ctx = this.albedoCtx;
    const { width: w, height: h } = this.albedoCanvas;
    const label = theme?.cnSeriesLabel ?? card.series;
    const title = card.title.split('·')[0].trim();
    ctx.save();
    ctx.fillStyle = edition.plateFill;
    ctx.fillRect(0, h - 352, w, 212);
    ctx.fillStyle = edition.trim;
    ctx.fillRect(56, h - 352, w - 112, 4);
    ctx.fillRect(56, h - 342, w - 112, 1.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = edition.plateInk;
    ctx.font = '700 60px "Songti SC", "STSong", "PingFang SC", serif';
    ctx.fillText(label + ' · ' + title, w / 2, h - 258, w - 168);
    ctx.fillStyle = edition.plateSubInk;
    ctx.font = '600 25px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText((theme?.seriesCode ?? 'SHADOWBOX') + ' · ' + count + ' CARDS', w / 2, h - 206, w - 168);
    ctx.restore();
  }

  private drawCrimps(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    trimStroke: string,
    edition: PackFoilEdition,
  ): void {
    const crimpH = Math.round(h * 0.088);
    const crimpTint = edition.crimpValley;
    const ridge = hexToRgba(edition.crimpRidge, 0.84);
    // 44 crisp vertical metallic heat-seal crimp teeth along top & bottom edges
    for (let i = 0; i < TEETH_COUNT; i++) {
      const x = (i / TEETH_COUNT) * w;
      const cw = w / TEETH_COUNT;
      ctx.fillStyle = ridge;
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
    ctx.strokeStyle = hexToRgba(accentColor, 0.58);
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
    const thickness = 2 + glow * 6;
    em.fillStyle = hexToRgba(wishColor, Math.min(1, glow * 1.18));
    em.fillRect(0, seamY - thickness / 2, ew, thickness);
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
      ctx.shadowBlur = 8;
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

    const crimpH = Math.round(eh * 0.088);
    rCtx.fillStyle = 'rgb(30, 30, 30)';
    rCtx.fillRect(0, 0, ew, crimpH);
    rCtx.fillRect(0, eh - crimpH, ew, crimpH);
    mCtx.fillStyle = 'rgb(242, 242, 242)';
    mCtx.fillRect(0, 0, ew, crimpH);
    mCtx.fillRect(0, eh - crimpH, ew, crimpH);

    // The portrait stays satin while the surrounding foil catches studio lights.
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

      maskCtx.globalCompositeOperation = 'source-in';
      maskCtx.fillStyle = 'rgb(142, 142, 142)';
      maskCtx.fillRect(0, 0, ew, eh);
      rCtx.save();
      rCtx.globalAlpha = 0.88;
      rCtx.drawImage(maskCanvas, 0, 0);
      rCtx.restore();

      maskCtx.globalCompositeOperation = 'source-in';
      maskCtx.fillStyle = 'rgb(40, 40, 40)';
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

  private renderSlashSkin(
    card: ParallaxCardItem,
    theme: PackThemeConfig | undefined,
    edition: PackFoilEdition,
    deckCount: number,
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
    const gold = edition.trim;
    const accent = edition.accent;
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

    const clipRect: Rect = { x: 48, y: 222, w: w - 96, h: h - 396 };
    const heroRect: Rect = { x: 54, y: 220, w: w - 108, h: Math.round((w - 108) * 1.38) };
    const heroSrc = nearImg ?? fullImg;
    if (heroSrc) {
      this.drawHeroCutoutContained(ctx, heroSrc, clipRect, heroRect, 1.0, hexToRgba(accent, 0.42));
    }

    ctx.save();
    ctx.strokeStyle = hexToRgba(glow > 0.06 ? wishColor : accent, 0.56 + glow * 0.44);
    ctx.lineWidth = 4.5 + glow * 5;
    ctx.beginPath();
    ctx.moveTo(52, h * 0.62);
    ctx.lineTo(w - 52, h * 0.34);
    ctx.stroke();
    ctx.strokeStyle = edition.paper;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(52, h * 0.62);
    ctx.lineTo(w - 52, h * 0.34);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    const bx = w - 156;
    const by = 246;
    ctx.fillStyle = edition.plateFill;
    ctx.fillRect(bx, by, 76, 260);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, by, 76, 260);

    ctx.fillStyle = accent;
    ctx.fillRect(bx + 12, by + 16, 52, 52);
    ctx.strokeStyle = edition.paper;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(bx + 16, by + 20, 44, 44);
    ctx.fillStyle = edition.paper;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 30px "Songti SC", "STSong", serif';
    ctx.fillText(theme?.hankoChar ?? '封', bx + 38, by + 43);

    ctx.fillStyle = gold;
    ctx.font = '800 26px "Songti SC", "STSong", serif';
    ['封', '印', '拔', '刀'].forEach((ch, idx) => {
      ctx.fillText(ch, bx + 38, by + 98 + idx * 38);
    });
    ctx.restore();

    this.drawNameplate(card, theme, edition, deckCount);
    ctx.save();
    ctx.strokeStyle = gold;
    ctx.lineWidth = 5.5;
    ctx.strokeRect(46, 220, w - 92, h - 392);
    ctx.strokeStyle = hexToRgba(accent, 0.72);
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 230, w - 112, h - 412);
    ctx.restore();

    this.drawCrimps(ctx, w, h, gold, edition);
    this.drawTearNotchAndPerf(ctx, w, h, accent);

    const em = this.emissiveCtx;
    const ew = this.emissiveCanvas.width;
    const eh = this.emissiveCanvas.height;
    em.fillStyle = '#000000';
    em.fillRect(0, 0, ew, eh);
    em.strokeStyle = hexToRgba(glow > 0.05 ? wishColor : accent, 0.34 + glow * 0.62);
    em.lineWidth = 4 + glow * 8;
    em.beginPath();
    em.moveTo(26, eh * 0.62);
    em.lineTo(ew - 26, eh * 0.34);
    em.stroke();
    em.fillStyle = hexToRgba(accent, 0.36 + glow * 0.5);
    em.fillRect((w - 144) * 0.5, 262 * 0.5, 26, 26);
    this.drawSeamChargeGlow(em, ew, eh, wishColor, glow);

    if (!fullRebuild) return;

    this.bakePbrChannels(
      ew,
      eh,
      {
        baseRough: edition.pbr.baseRough,
        baseMetal: edition.pbr.baseMetal,
        heroCutout: nearImg,
        heroRect,
        normalStrength: 2.75,
      },
      (rCtx, mCtx, eb) => {
        rCtx.strokeStyle = 'rgb(26,26,26)';
        rCtx.lineWidth = 6;
        rCtx.strokeRect(23, 110, ew - 46, eh - 196);
        mCtx.strokeStyle = 'rgb(246,246,246)';
        mCtx.lineWidth = 6;
        mCtx.strokeRect(23, 110, ew - 46, eh - 196);

        rCtx.fillStyle = 'rgb(38,38,38)';
        rCtx.fillRect((w - 156) * 0.5, 123, 38, 130);
        mCtx.fillStyle = 'rgb(234,234,234)';
        mCtx.fillRect((w - 156) * 0.5, 123, 38, 130);

        eb.strokeStyle = '#ececec';
        eb.lineWidth = 4.5;
        eb.strokeRect(23, 110, ew - 46, eh - 196);
        eb.strokeStyle = '#323232';
        eb.lineWidth = 5;
        eb.beginPath();
        eb.moveTo(26, eh * 0.62);
        eb.lineTo(ew - 26, eh * 0.34);
        eb.stroke();
      },
    );
  }

  private renderLightningSkin(
    card: ParallaxCardItem,
    theme: PackThemeConfig | undefined,
    edition: PackFoilEdition,
    deckCount: number,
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
    const gold = edition.trim;
    const accent = edition.paper;
    const clipRect: Rect = { x: 44, y: 224, w: w - 88, h: h - 404 };
    const heroRect: Rect = { x: 46, y: 224, w: w - 92, h: Math.round((w - 92) * 1.38) };
    const heroSrc = nearImg ?? fullImg;
    if (heroSrc) {
      this.drawHeroCutoutContained(ctx, heroSrc, clipRect, heroRect, 1.0, hexToRgba(accent, 0.42));
    }

    this.drawNameplate(card, theme, edition, deckCount);
    const padX = 42;
    const topY = 224;
    const botY = h - 172;
    ctx.save();
    ctx.strokeStyle = gold;
    ctx.lineWidth = 6.5;
    ctx.strokeRect(padX, topY, w - padX * 2, botY - topY);
    ctx.lineWidth = 2;
    ctx.strokeStyle = gold;
    ctx.strokeRect(padX + 14, topY + 14, w - (padX + 14) * 2, botY - topY - 28);

    ctx.fillStyle = edition.plateFill;
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3;
    ctx.fillRect(w - 196, topY + 114, 132, 58);
    ctx.strokeRect(w - 196, topY + 114, 132, 58);
    ctx.fillStyle = edition.plateInk;
    ctx.font = '900 22px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${deckCount} CARDS`, w - 130, topY + 150, 120);

    const pCx = cx;
    const pCy = h - 418;
    ctx.save();
    ctx.translate(pCx, pCy);
    ctx.shadowColor = hexToRgba(gold, 0.72);
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(0, -68);
    ctx.lineTo(74, 0);
    ctx.lineTo(0, 68);
    ctx.lineTo(-74, 0);
    ctx.closePath();
    ctx.fillStyle = gold;
    ctx.fill();
    ctx.strokeStyle = edition.paper;
    ctx.lineWidth = 4.5;
    ctx.stroke();

    ctx.fillStyle = edition.plateFill;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = edition.paper;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = glow > 0.1 ? wishColor : edition.plateSubInk;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = edition.paper;
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();

    this.drawCrimps(ctx, w, h, gold, edition);
    this.drawTearNotchAndPerf(ctx, w, h, gold);

    const em = this.emissiveCtx;
    const ew = this.emissiveCanvas.width;
    const eh = this.emissiveCanvas.height;
    em.fillStyle = '#000000';
    em.fillRect(0, 0, ew, eh);
    em.fillStyle = hexToRgba(glow > 0.1 ? wishColor : accent, 0.78);
    em.beginPath();
    em.arc(pCx * 0.5, pCy * 0.5, 6.5 + glow * 6.5, 0, Math.PI * 2);
    em.fill();
    em.fillStyle = hexToRgba(gold, 0.48 + glow * 0.45);
    em.fillRect(padX * 0.5, topY * 0.5, (w - padX * 2) * 0.5, 3);
    em.fillRect(padX * 0.5, botY * 0.5 - 3, (w - padX * 2) * 0.5, 3);
    this.drawSeamChargeGlow(em, ew, eh, wishColor, glow);

    if (!fullRebuild) return;

    this.bakePbrChannels(
      ew,
      eh,
      {
        baseRough: Math.min(180, edition.pbr.baseRough + 18),
        baseMetal: Math.max(54, edition.pbr.baseMetal - 20),
        heroCutout: nearImg,
        heroRect,
        normalStrength: 2.75,
      },
      (rCtx, mCtx, eb) => {
        rCtx.strokeStyle = 'rgb(26,26,26)';
        rCtx.lineWidth = 6.5;
        rCtx.strokeRect(padX * 0.5, topY * 0.5, (w - padX * 2) * 0.5, (botY - topY) * 0.5);
        mCtx.strokeStyle = 'rgb(248,248,248)';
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
        paintDiamond(rCtx, 'rgb(26,26,26)');
        paintDiamond(mCtx, 'rgb(248,248,248)');

        eb.strokeStyle = '#e6e6e6';
        eb.lineWidth = 5;
        eb.strokeRect(padX * 0.5, topY * 0.5, (w - padX * 2) * 0.5, (botY - topY) * 0.5);
        paintDiamond(eb, '#ffffff');
      },
    );
  }

  private renderVoxelSkin(
    card: ParallaxCardItem,
    theme: PackThemeConfig | undefined,
    edition: PackFoilEdition,
    deckCount: number,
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
    const rimA = edition.trim;
    const rimB = edition.plateInk;

    ctx.save();
    ctx.strokeStyle = hexToRgba(edition.patternInk, 0.14);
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

    ctx.save();
    ctx.fillStyle = hexToRgba(rimA, 0.16);
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.lineTo(w, h * 0.18);
    ctx.lineTo(w, h * 0.42);
    ctx.lineTo(0, h * 0.92);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    let silData: { silCanvas: HTMLCanvasElement; emCanvas: HTMLCanvasElement } | null = null;
    const silKey = `${edition.id}:${card.foregroundImageSrc ?? card.id}`;
    if (nearImg && nearImg.naturalWidth > 0) {
      if (!this.silCache.has(silKey)) {
        this.silCache.set(silKey, buildSilhouetteFromAlpha(nearImg, 512, 768, rimA, edition.plateFill));
      }
      silData = this.silCache.get(silKey) ?? null;
    }

    const silRect: Rect = { x: 120, y: 196, w: 784, h: 888 };
    if (silData) {
      ctx.save();
      ctx.shadowColor = rimA;
      ctx.shadowBlur = 8;
      ctx.drawImage(silData.silCanvas, silRect.x, silRect.y, silRect.w, silRect.h);
      ctx.restore();
    }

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
    ctx.shadowColor = rimA;
    ctx.shadowBlur = 6;
    drawBolt(ctx, cx, cy + 84, 1.28, rimA);
    drawBolt(ctx, cx, cy + 84, 0.78, edition.paper);
    ctx.restore();

    const voxels: Array<[number, number, number, string]> = [
      [182, 308, 22, rimA],
      [836, 336, 26, rimA],
      [152, 756, 18, edition.trim],
      [858, 678, 24, rimA],
      [234, 954, 16, rimB],
      [790, 906, 20, edition.trim],
      [304, 268, 14, edition.paper],
      [718, 258, 16, rimA],
    ];
    for (const [vx, vy, vs, vc] of voxels) {
      ctx.fillStyle = vc;
      ctx.fillRect(vx, vy, vs, vs);
    }

    ctx.save();
    ctx.translate(w - 178, 286);
    ctx.rotate(0.11);
    ctx.strokeStyle = rimA;
    ctx.lineWidth = 4;
    ctx.fillStyle = edition.plateFill;
    ctx.fillRect(-76, -44, 152, 88);
    ctx.strokeRect(-76, -44, 152, 88);
    ctx.fillStyle = edition.plateInk;
    ctx.textAlign = 'center';
    ctx.font = '900 42px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText(String(deckCount), 0, 5);
    ctx.fillStyle = rimA;
    ctx.font = '800 17px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText('3D CARDS', 0, 32);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = edition.plateFill;
    ctx.fillRect(0, h - 436, w, 296);
    ctx.textAlign = 'center';
    ctx.fillStyle = rimA;
    ctx.fillRect(52, h - 436, w - 104, 4);
    ctx.font = '800 94px ui-monospace, Menlo, monospace';
    ctx.fillText((theme?.sealBadge ?? 'SB') + ' · VOXEL', cx, h - 302, w - 160);
    ctx.font = '700 38px "Songti SC", "STSong", serif';
    ctx.fillStyle = edition.plateInk;
    ctx.fillText(card.title.split('·')[0].trim(), cx, h - 220, w - 140);
    ctx.restore();

    this.drawCrimps(ctx, w, h, rimA, edition);
    this.drawTearNotchAndPerf(ctx, w, h, rimA);

    const em = this.emissiveCtx;
    const ew = this.emissiveCanvas.width;
    const eh = this.emissiveCanvas.height;
    em.fillStyle = '#000000';
    em.fillRect(0, 0, ew, eh);
    if (silData) {
      em.drawImage(silData.emCanvas, silRect.x * 0.5, silRect.y * 0.5, silRect.w * 0.5, silRect.h * 0.5);
    }
    drawBolt(em, cx * 0.5, (cy + 84) * 0.5, 0.72, rimA);
    for (const [vx, vy, vs, vc] of voxels) {
      em.fillStyle = vc;
      em.fillRect(vx * 0.5, vy * 0.5, vs * 0.5, vs * 0.5);
    }
    this.drawSeamChargeGlow(em, ew, eh, wishColor, glow);

    if (!fullRebuild) return;

    this.bakePbrChannels(
      ew,
      eh,
      {
        baseRough: edition.pbr.baseRough,
        baseMetal: edition.pbr.baseMetal,
        heroCutout: null,
        heroRect: null,
        normalStrength: 2.85,
      },
      (rCtx, _mCtx, eb) => {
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

  private renderCrystalSkin(
    card: ParallaxCardItem,
    theme: PackThemeConfig | undefined,
    edition: PackFoilEdition,
    deckCount: number,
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
    const gold = edition.trim;
    const accent = edition.accent;

    ctx.save();
    ctx.strokeStyle = hexToRgba(edition.patternInk, 0.08);
    ctx.lineWidth = 1;
    for (let i = 0; i < w; i += 20) {
      ctx.beginPath();
      ctx.moveTo(i, 140);
      ctx.lineTo(i, h - 140);
      ctx.stroke();
    }
    for (let j = 140; j < h - 140; j += 20) {
      ctx.beginPath();
      ctx.moveTo(0, j);
      ctx.lineTo(w, j);
      ctx.stroke();
    }
    ctx.restore();

    const sealY = h * 0.635;
    ctx.save();
    ctx.fillStyle = edition.plateFill;
    ctx.fillRect(cx - 38, 224, 76, h - 404);
    ctx.strokeStyle = hexToRgba(gold, 0.68);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 34, 224);
    ctx.lineTo(cx - 34, h - 180);
    ctx.moveTo(cx + 34, 224);
    ctx.lineTo(cx + 34, h - 180);
    ctx.stroke();
    ctx.restore();

    const clipRect: Rect = { x: 52, y: 224, w: w - 104, h: h - 404 };
    const heroRect: Rect = { x: 64, y: 226, w: w - 128, h: Math.round((w - 128) * 1.36) };
    const heroSrc = nearImg ?? fullImg;
    if (heroSrc) {
      this.drawHeroCutoutContained(ctx, heroSrc, clipRect, heroRect, 0.96, hexToRgba(gold, 0.25));
    }

    ctx.save();
    ctx.fillStyle = edition.plateFill;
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

    const waxR = 104;
    ctx.shadowColor = hexToRgba(edition.plateFill, 0.62);
    ctx.shadowBlur = 8;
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
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = gold;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, sealY, 80, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, sealY, 68, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = edition.paper;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 30px Georgia, serif';
    ctx.fillText(theme?.sealBadge ?? 'SEAL', cx, sealY + 2, 114);
    ctx.restore();

    this.drawNameplate(card, theme, edition, deckCount);
    ctx.save();
    ctx.strokeStyle = gold;
    ctx.lineWidth = 5;
    ctx.strokeRect(52, 224, w - 104, h - 404);
    ctx.restore();

    this.drawCrimps(ctx, w, h, gold, edition);
    this.drawTearNotchAndPerf(ctx, w, h, gold);

    const em = this.emissiveCtx;
    const ew = this.emissiveCanvas.width;
    const eh = this.emissiveCanvas.height;
    em.fillStyle = '#000000';
    em.fillRect(0, 0, ew, eh);
    em.strokeStyle = hexToRgba(glow > 0.05 ? wishColor : accent, 0.3 + glow * 0.66);
    em.lineWidth = 2 + glow * 4;
    em.beginPath();
    em.arc(ew / 2, sealY / 2, 40, 0, Math.PI * 2);
    em.stroke();
    this.drawSeamChargeGlow(em, ew, eh, wishColor, glow);

    if (!fullRebuild) return;

    this.bakePbrChannels(
      ew,
      eh,
      {
        baseRough: Math.min(182, edition.pbr.baseRough + 20),
        baseMetal: Math.max(58, edition.pbr.baseMetal - 22),
        heroCutout: nearImg,
        heroRect,
        normalStrength: 2.7,
      },
      (rCtx, mCtx, eb) => {
        rCtx.strokeStyle = 'rgb(30,30,30)';
        rCtx.lineWidth = 5;
        rCtx.strokeRect(26, 112, ew - 52, eh - 202);
        mCtx.strokeStyle = 'rgb(244,244,244)';
        mCtx.lineWidth = 5;
        mCtx.strokeRect(26, 112, ew - 52, eh - 202);

        rCtx.fillStyle = 'rgb(48,48,48)';
        rCtx.beginPath();
        rCtx.arc(ew * 0.5, sealY * 0.5, 55, 0, Math.PI * 2);
        rCtx.fill();

        eb.strokeStyle = '#dcdcdc';
        eb.lineWidth = 4;
        eb.strokeRect(26, 112, ew - 52, eh - 202);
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

  private renderVortexSkin(
    card: ParallaxCardItem,
    theme: PackThemeConfig | undefined,
    edition: PackFoilEdition,
    deckCount: number,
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
    const plat = edition.trim;
    const accent = edition.patternInk;
    ctx.save();
    ctx.strokeStyle = hexToRgba(plat, 0.28);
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

    const clipRect: Rect = { x: 52, y: 224, w: w - 104, h: h - 404 };
    const heroRect: Rect = { x: 64, y: 228, w: w - 128, h: Math.round((w - 128) * 1.38) };
    const heroSrc = nearImg ?? fullImg;
    if (heroSrc) {
      this.drawHeroCutoutContained(ctx, heroSrc, clipRect, heroRect, 1.0, hexToRgba(plat, 0.42));
    }

    this.drawNameplate(card, theme, edition, deckCount);
    ctx.save();
    ctx.strokeStyle = plat;
    ctx.lineWidth = 4.6;
    ctx.strokeRect(50, 222, w - 100, h - 400);
    ctx.strokeStyle = hexToRgba(edition.patternInk, 0.48);
    ctx.lineWidth = 1.4;
    ctx.strokeRect(60, 232, w - 120, h - 420);
    ctx.restore();

    this.drawCrimps(ctx, w, h, plat, edition);
    this.drawTearNotchAndPerf(ctx, w, h, plat);

    const em = this.emissiveCtx;
    const ew = this.emissiveCanvas.width;
    const eh = this.emissiveCanvas.height;
    em.fillStyle = '#000000';
    em.fillRect(0, 0, ew, eh);
    em.strokeStyle = hexToRgba(glow > 0.05 ? wishColor : plat, 0.28 + glow * 0.66);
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

    this.bakePbrChannels(
      ew,
      eh,
      {
        baseRough: Math.max(46, edition.pbr.baseRough - 20),
        baseMetal: Math.min(224, edition.pbr.baseMetal + 26),
        heroCutout: nearImg,
        heroRect,
        normalStrength: 2.65,
      },
      (rCtx, mCtx, eb) => {
        rCtx.strokeStyle = 'rgb(28,28,28)';
        rCtx.lineWidth = 4;
        rCtx.strokeRect(25, 111, ew - 50, eh - 200);
        mCtx.strokeStyle = 'rgb(246,246,246)';
        mCtx.lineWidth = 4;
        mCtx.strokeRect(25, 111, ew - 50, eh - 200);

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

  private renderClassicSkin(
    _card: ParallaxCardItem,
    theme: PackThemeConfig | undefined,
    edition: PackFoilEdition,
    deckCount: number,
    wishColor: string,
    glow: number,
    fullImg: HTMLImageElement | null,
    nearImg: HTMLImageElement | null,
    fullRebuild: boolean,
  ): void {
    const ctx = this.albedoCtx;
    const w = this.albedoCanvas.width;
    const h = this.albedoCanvas.height;
    const ink = edition.plateFill;
    const trim = edition.trim;
    const clipRect: Rect = { x: 0, y: 186, w, h: h - 322 };
    const heroRect: Rect = { x: 0, y: 186, w, h: h - 322 };
    if (fullImg) {
      this.drawHeroCutoutContained(ctx, fullImg, clipRect, heroRect, 1.0);
    }

    ctx.fillStyle = ink;
    ctx.fillRect(0, h - 212, w, 76);
    ctx.fillStyle = trim;
    ctx.fillRect(22, 200, 3.2, h - 356);
    ctx.fillRect(29, 200, 1.8, h - 356);
    ctx.fillRect(w - 25, 200, 3.2, h - 356);
    ctx.fillRect(w - 31, 200, 1.8, h - 356);

    ctx.fillStyle = edition.paper;
    for (let i = 0; i < deckCount; i++) {
      const ty = h - 410 + i * 13;
      const tw = i === deckCount - 1 ? 22 : i % 2 === 0 ? 15 : 10;
      ctx.fillRect(34, ty, tw, 2.5);
      ctx.fillRect(w - 34 - tw, ty, tw, 2.5);
    }

    this.drawCrimps(ctx, w, h, trim, edition);

    ctx.fillStyle = trim;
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

    for (let i = 0; i < Math.min(11, deckCount); i++) {
      const dx = 286 + i * 43;
      ctx.fillStyle = ink;
      ctx.fillRect(dx, 71, 21, 24);
      ctx.fillStyle = edition.paper;
      ctx.fillRect(dx + 21, 71, 6, 24);
    }

    this.drawTearNotchAndPerf(ctx, w, h, trim);
    const starY = h - 302;
    drawStarDialEmblem(ctx, w * 0.5, starY, 0.88, edition.accent);

    if (theme?.seriesCode) {
      ctx.fillStyle = edition.plateInk;
      ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(theme.seriesCode, w * 0.5, h - 170);
    }

    const em = this.emissiveCtx;
    const ew = this.emissiveCanvas.width;
    const eh = this.emissiveCanvas.height;
    em.fillStyle = '#000000';
    em.fillRect(0, 0, ew, eh);
    em.fillStyle = hexToRgba(trim, 0.82);
    em.beginPath();
    em.arc(ew / 2, starY / 2, 6 + glow * 12, 0, Math.PI * 2);
    em.fill();
    this.drawSeamChargeGlow(em, ew, eh, wishColor, glow);

    if (!fullRebuild) return;

    this.bakePbrChannels(
      ew,
      eh,
      {
        baseRough: edition.pbr.baseRough,
        baseMetal: Math.min(130, edition.pbr.baseMetal),
        heroCutout: nearImg,
        heroRect,
        normalStrength: 2.55,
      },
      (rCtx, mCtx, eb) => {
        rCtx.fillStyle = 'rgb(30,30,30)';
        rCtx.beginPath();
        rCtx.arc(ew * 0.5, starY * 0.5, 44, 0, Math.PI * 2);
        rCtx.fill();
        mCtx.fillStyle = 'rgb(244,244,244)';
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

  private renderBackWrapper(
    card: ParallaxCardItem,
    theme: PackThemeConfig | undefined,
    edition: PackFoilEdition,
    deckCount: number,
  ): void {
    const ctx = this.backCtx;
    const w = this.backCanvas.width;
    const h = this.backCanvas.height;
    const cx = w * 0.5;
    const accent = edition.accent;
    const gold = edition.trim;
    const isLightStock = edition.id === 'ivory-atelier';
    const bodyText = isLightStock ? edition.plateFill : edition.plateInk;
    const headingText = isLightStock ? edition.plateFill : gold;

    ctx.fillStyle = edition.stock;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = hexToRgba(gold, 0.38);
    ctx.fillRect(cx - 1, 0, 2, h);
    ctx.fillRect(cx + 6, 0, 1, h);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(18, 96, w - 36, h - 192);
    ctx.strokeRect(22, 100, w - 44, h - 200);

    // Left-half technical specs + authentic foil barcode
    ctx.save();
    ctx.fillStyle = bodyText;
    ctx.font = '700 12.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(theme?.slabSeriesLabel ?? 'COLLECTOR SERIES', 34, 152, cx - 58);
    ctx.fillText(`${deckCount} HOLO 3D CARDS`, 34, 174);
    ctx.fillText('NITROGEN SEALED FOIL', 34, 196);
    ctx.fillText(edition.labelCn + ' · SHADOWBOX', 34, 218, cx - 58);

    // Retail foil barcode block (bottom-left)
    ctx.fillStyle = isLightStock ? '#ffffff' : edition.paper;
    ctx.fillRect(34, h - 196, 140, 64);
    ctx.fillStyle = edition.plateFill;
    for (let i = 0; i < 24; i++) {
      const bw = (i * 7 + card.number) % 3 === 0 ? 4 : 2;
      ctx.fillRect(42 + i * 5.2, h - 188, bw, 46);
    }

    ctx.fillStyle = headingText;
    ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('COLLECTOR GUIDE', cx + 26, 152);
    ctx.fillStyle = bodyText;
    ctx.fillText('TEAR ACROSS TOP', cx + 26, 178);
    ctx.fillText('PRESS · PINCH · SPIN', cx + 26, 200);
    ctx.fillText('TAP TO INSPECT', cx + 26, 222);

    // Subtle edition emblem stamp on bottom-right
    drawStarDialEmblem(ctx, cx + 124, h - 164, 0.34, accent);
    ctx.restore();

    this.drawCrimps(ctx, w, h, gold, edition);
  }

  public dispose(): void {
    this.imgCache.forEach(({ img }) => { img.onload = null; });
    this.imgCache.clear();
    this.silCache.clear();
    this.albedoTex.dispose();
    this.normalTex.dispose();
    this.backNormalTex.dispose();
    this.roughTex.dispose();
    this.metalTex.dispose();
    this.emissiveTex.dispose();
    this.backTex.dispose();
  }
}
