/**
 * @parallax-cards/ui — High-DPI Multi-Layer Artwork Composer (`far`, `mid`, `near`)
 * Produces crisp 3-plane parallax textures from either external transparent cutouts
 * (e.g., MUSE BOX 3D figures) or zero-asset editorial graphic-novel illustrations.
 */

import * as THREE from 'three';
import { PRINT_INK } from '../tokens/motionTokens';
import {
  createCollectorBackTexturePair,
  paintCollectorBackCanvases,
} from './cardBackArt';
import type { CardBackEdition } from './cardBackEditions';
import type { ParallaxCardItem } from '../types';

export interface CardTextureBundle {
  farTex: THREE.CanvasTexture;
  midTex: THREE.CanvasTexture;
  nearTex: THREE.Texture;
  foreTex: THREE.CanvasTexture;
  lineartTex: THREE.CanvasTexture;
  textTex: THREE.CanvasTexture;
  hasNear: boolean;
  hasMid: boolean;
  hasFore: boolean;
  hasLineart: boolean;
  hasText: boolean;
  /** Composite 2D canvas used for Foil Booster Pack cover rendering */
  coverCanvas: HTMLCanvasElement;
  backTex: THREE.CanvasTexture;
  backMaskTex: THREE.CanvasTexture;
  backEdition: CardBackEdition;
  pendingBackFonts: Map<string, string>;
  /** Repaint the collector backplate & optical foil mask in-place without rebuilding front layers */
  updateBackEdition: (edition: CardBackEdition, refresh?: boolean) => void;
  /** Async promise resolved when any external image layers finish loading */
  ready: Promise<void>;
  /** Resolved with ready. A missing subject or background requires the original cover. */
  missingLayers: ReadonlySet<string>;
  dispose: () => void;
}

const ART_W = 840;
const ART_H = 1176; // exact 1 : 1.4 shader print aspect at crisp full WebP resolution

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawHalftoneOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string,
  spacing = 14,
  alpha = 0.14,
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  for (let y = spacing * 0.5; y < h; y += spacing) {
    const rowOff = (Math.floor(y / spacing) % 2) * (spacing * 0.5);
    const radius = 1.1 + Math.sin((y / h) * Math.PI) * 1.4;
    for (let x = rowOff; x < w; x += spacing) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFarWorld(ctx: CanvasRenderingContext2D, card: ParallaxCardItem): void {
  const { accent, accentSecondary, ink } = card.palette;
  const rand = seededRand(card.number * 7919 + 137);

  ctx.fillStyle = PRINT_INK.sea;
  ctx.fillRect(0, 0, ART_W, ART_H);

  const sunX = ART_W * (0.28 + ((card.number * 37) % 45) / 100);
  const sunY = ART_H * (0.22 + ((card.number * 19) % 16) / 100);
  const sunR = ART_W * (0.24 + (card.number % 3) * 0.05);

  ctx.save();
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR + 16, 0, Math.PI * 2);
  ctx.strokeStyle = PRINT_INK.brass;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fillStyle = PRINT_INK.paper;
  ctx.fill();
  ctx.restore();

  // Diagonal manga/editorial graphic speed beams or cloud bands
  ctx.save();
  const motif = card.sceneMotif ?? 'corridor';
  if (motif === 'mecha' || motif === 'dragon' || motif === 'procession') {
    // Painterly editorial clouds
    for (let i = 0; i < 8; i++) {
      const cx = rand() * ART_W;
      const cy = ART_H * (0.14 + rand() * 0.48);
      const rx = 85 + rand() * 130;
      const ry = 22 + rand() * 34;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 250, 245, 0.46)' : accentSecondary;
      ctx.globalAlpha = i % 2 === 0 ? 0.5 : 0.22;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, (rand() - 0.5) * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (motif === 'corridor' || motif === 'alley' || motif === 'heist' || motif === 'hour-lab') {
    // Perspective vanishing lines & cyber skyline blocks
    ctx.strokeStyle = accentSecondary;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 2;
    const vx = ART_W * 0.5;
    const vy = ART_H * 0.42;
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(vx + Math.cos(angle) * 700, vy + Math.sin(angle) * 700);
      ctx.stroke();
    }
    // Distant neon towers
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < 9; i++) {
      const bx = i * 76 - 12;
      const bh = 180 + rand() * 260;
      ctx.fillRect(bx, ART_H - bh, 64, bh);
    }
  } else {
    // Dramatic radiating star/spire beams
    ctx.translate(ART_W * 0.5, ART_H * 0.36);
    for (let i = 0; i < 14; i++) {
      ctx.rotate((Math.PI * 2) / 14);
      ctx.fillStyle = i % 2 === 0 ? accent : PRINT_INK.paper;
      ctx.globalAlpha = 0.14;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-22, -560);
      ctx.lineTo(22, -560);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  // Tactile risograph halftone dot screen for editorial print depth
  drawHalftoneOverlay(ctx, ART_W, ART_H, ink, 16, 0.085);
}

function drawMidWorld(ctx: CanvasRenderingContext2D, card: ParallaxCardItem): void {
  const { accent, accentSecondary, ink } = card.palette;
  const motif = card.sceneMotif ?? 'corridor';
  const rand = seededRand(card.number * 4211 + 29);

  ctx.clearRect(0, 0, ART_W, ART_H);

  // Subtle architectural / scenic framing motifs that glide behind the foreground subject
  ctx.save();

  if (motif === 'corridor' || motif === 'alley') {
    // Flanking neon perspective walls & Japanese-style vertical kanji-inspired bars
    const drawSidePillars = (side: -1 | 1) => {
      const baseX = side < 0 ? 0 : ART_W;
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(baseX, 0);
      ctx.lineTo(baseX - side * 125, 110);
      ctx.lineTo(baseX - side * 95, ART_H - 120);
      ctx.lineTo(baseX, ART_H);
      ctx.closePath();
      ctx.fill();

      // Glowing neon vertical light tubes
      ctx.fillStyle = side < 0 ? accent : accentSecondary;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(side < 0 ? 48 : ART_W - 62, 130, 14, 490);
      ctx.fillStyle = PRINT_INK.paper;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(side < 0 ? 52 : ART_W - 58, 130, 5, 490);
    };
    drawSidePillars(-1);
    drawSidePillars(1);
  } else if (motif === 'mecha' || motif === 'ash-spire') {
    // Towering monumental silhouette (Mecha / Gothic Ash Cathedral) in midground
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.moveTo(ART_W * 0.22, ART_H);
    ctx.lineTo(ART_W * 0.28, ART_H * 0.34);
    ctx.lineTo(ART_W * 0.39, ART_H * 0.22);
    ctx.lineTo(ART_W * 0.5, ART_H * 0.08);
    ctx.lineTo(ART_W * 0.61, ART_H * 0.22);
    ctx.lineTo(ART_W * 0.72, ART_H * 0.34);
    ctx.lineTo(ART_W * 0.78, ART_H);
    ctx.closePath();
    ctx.fill();

    // Glowing architectural rose-window / visor arch
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(ART_W * 0.5, ART_H * 0.29, 68, 0, Math.PI * 2);
    ctx.stroke();

    // Luminous rising flame ribbons on Chase Ash Spire
    if (motif === 'ash-spire') {
      ctx.fillStyle = PRINT_INK.vermilion;
      ctx.globalAlpha = 0.58;
      ctx.beginPath();
      ctx.moveTo(ART_W * 0.65, ART_H);
      ctx.bezierCurveTo(ART_W * 0.98, ART_H * 0.72, ART_W * 0.68, ART_H * 0.48, ART_W * 0.96, ART_H * 0.26);
      ctx.lineTo(ART_W, ART_H);
      ctx.closePath();
      ctx.fill();
    }
  } else if (motif === 'hour-lab') {
    // Twin luminous specimen glass columns flanking left & right (Zero Hour homage)
    const drawColumn = (x: number, colColor: string) => {
      ctx.fillStyle = colColor;
      ctx.globalAlpha = 0.62;
      ctx.beginPath();
      ctx.roundRect(x, 70, 132, 650, 44);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 3;
      ctx.stroke();
    };
    drawColumn(28, accent);
    drawColumn(ART_W - 160, accentSecondary);
  } else if (motif === 'golden-bird' || motif === 'morningstar') {
    // Precision celestial astrolabe & gold-foil concentric arcs
    ctx.strokeStyle = PRINT_INK.brass;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 3.5;
    [165, 220, 275].forEach((r, idx) => {
      ctx.beginPath();
      ctx.setLineDash(idx === 1 ? [12, 10] : []);
      ctx.arc(ART_W * 0.5, ART_H * 0.41, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.setLineDash([]);
  } else {
    // Editorial arch portal & geometric floral/ribbon depth frame
    ctx.strokeStyle = accentSecondary;
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(56, 62, ART_W - 112, ART_H - 124, 240);
    ctx.stroke();

    // Accent diagonal graphic sash
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.34;
    ctx.beginPath();
    ctx.moveTo(0, ART_H * 0.66);
    ctx.lineTo(ART_W, ART_H * 0.44);
    ctx.lineTo(ART_W, ART_H * 0.6);
    ctx.lineTo(0, ART_H * 0.82);
    ctx.closePath();
    ctx.fill();
  }

  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.ellipse(ART_W * 0.5, ART_H * 0.895, 168, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle geometric graphic confetti / blossoms / stars floating in midground
  for (let i = 0; i < 18; i++) {
    const px = 48 + rand() * (ART_W - 96);
    const py = 58 + rand() * (ART_H - 160);
    const sz = 5 + rand() * 12;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = i % 3 === 0 ? accent : i % 3 === 1 ? accentSecondary : PRINT_INK.paper;
    ctx.globalAlpha = 0.58 + rand() * 0.35;
    if (i % 2 === 0) {
      // 4-point editorial sparkle diamond
      ctx.beginPath();
      ctx.moveTo(0, -sz);
      ctx.quadraticCurveTo(sz * 0.2, -sz * 0.2, sz, 0);
      ctx.quadraticCurveTo(sz * 0.2, sz * 0.2, 0, sz);
      ctx.quadraticCurveTo(-sz * 0.2, sz * 0.2, -sz, 0);
      ctx.quadraticCurveTo(-sz * 0.2, -sz * 0.2, 0, -sz);
      ctx.fill();
    } else {
      ctx.fillRect(-sz * 0.65, -sz * 0.28, sz * 1.3, sz * 0.56);
    }
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Fallback procedural focal editorial illustration when no external transparent image is supplied
 * (used for our zero-asset Chroma · Eleven deck preset).
 */
function drawProceduralNearSubject(ctx: CanvasRenderingContext2D, card: ParallaxCardItem): void {
  const { accent, accentSecondary, ink } = card.palette;
  const motif = card.sceneMotif ?? 'corridor';

  ctx.clearRect(0, 0, ART_W, ART_H);
  ctx.save();

  const cx = ART_W * 0.5;
  const cy = ART_H * 0.47;

  // Stylized graphic-novel focal emblem / silhouette sculpture with layered rim strokes
  if (motif === 'dragon') {
    // Sweeping graphic dragon crest
    ctx.beginPath();
    ctx.moveTo(cx - 150, cy + 160);
    ctx.bezierCurveTo(cx - 210, cy - 80, cx - 20, cy - 260, cx + 145, cy - 155);
    ctx.bezierCurveTo(cx + 85, cy - 45, cx + 205, cy + 75, cx + 90, cy + 210);
    ctx.bezierCurveTo(cx + 15, cy + 115, cx - 45, cy + 215, cx - 150, cy + 160);
    ctx.closePath();
  } else if (motif === 'golden-bird') {
    // Origami celestial crane wings
    ctx.beginPath();
    ctx.moveTo(cx, cy - 210);
    ctx.lineTo(cx + 215, cy - 35);
    ctx.lineTo(cx + 68, cy + 42);
    ctx.lineTo(cx + 135, cy + 225);
    ctx.lineTo(cx, cy + 115);
    ctx.lineTo(cx - 135, cy + 225);
    ctx.lineTo(cx - 68, cy + 42);
    ctx.lineTo(cx - 215, cy - 35);
    ctx.closePath();
  } else if (motif === 'ash-spire') {
    // Chase crimson-gold obsidian crystal monolith + flame halo
    ctx.beginPath();
    ctx.moveTo(cx, cy - 255);
    ctx.lineTo(cx + 155, cy - 20);
    ctx.lineTo(cx + 95, cy + 240);
    ctx.lineTo(cx, cy + 185);
    ctx.lineTo(cx - 95, cy + 240);
    ctx.lineTo(cx - 155, cy - 20);
    ctx.closePath();
  } else {
    // Stylized cyber-pop bust / winged prism figure silhouette
    ctx.beginPath();
    // Crown/ears + head
    ctx.arc(cx, cy - 115, 86, 0, Math.PI * 2);
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = PRINT_INK.paper;
    ctx.stroke();

    // Glowing cyber visor eyes
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.ellipse(cx - 32, cy - 110, 22, 12, -0.15, 0, Math.PI * 2);
    ctx.ellipse(cx + 32, cy - 110, 22, 12, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Jacket / cape geometric torso
    ctx.beginPath();
    ctx.moveTo(cx - 138, cy + 225);
    ctx.lineTo(cx - 98, cy - 18);
    ctx.quadraticCurveTo(cx, cy - 42, cx + 98, cy - 18);
    ctx.lineTo(cx + 138, cy + 225);
    ctx.closePath();
  }

  ctx.fillStyle = accentSecondary;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = ink;
  ctx.stroke();

  // Inner metallic specular accent facet
  ctx.beginPath();
  ctx.moveTo(cx, cy - 70);
  ctx.lineTo(cx + 62, cy + 38);
  ctx.lineTo(cx, cy + 146);
  ctx.lineTo(cx - 62, cy + 38);
  ctx.closePath();
  ctx.fillStyle = ink;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = PRINT_INK.brass;
  ctx.stroke();

  // Inner luminous core diamond
  ctx.beginPath();
  ctx.moveTo(cx, cy - 24);
  ctx.lineTo(cx + 22, cy + 38);
  ctx.lineTo(cx, cy + 98);
  ctx.lineTo(cx - 22, cy + 38);
  ctx.closePath();
  ctx.fillStyle = card.isChase ? PRINT_INK.vermilion : accent;
  ctx.fill();

  ctx.restore();
}

function drawCoverComposite(
  coverCtx: CanvasRenderingContext2D,
  farCanvas: HTMLCanvasElement,
  midCanvas: HTMLCanvasElement,
  nearCanvas: HTMLCanvasElement,
): void {
  coverCtx.clearRect(0, 0, ART_W, ART_H);
  coverCtx.drawImage(farCanvas, 0, 0);
  coverCtx.drawImage(midCanvas, 0, 0);
  coverCtx.drawImage(nearCanvas, 0, 0);
}

/**
 * Builds and returns GPU textures for all 3 parallax planes + collector back + pack cover composite.
 */
export function buildCardTextureBundle(
  card: ParallaxCardItem,
  onAsyncUpdate?: () => void,
  backEditionOverride?: CardBackEdition,
  coverMode: 'eager' | 'on-demand' = 'eager',
): CardTextureBundle {
  const farCanvas = document.createElement('canvas');
  farCanvas.width = ART_W;
  farCanvas.height = ART_H;
  const farCtx = farCanvas.getContext('2d')!;
  drawFarWorld(farCtx, card);

  const midCanvas = document.createElement('canvas');
  midCanvas.width = ART_W;
  midCanvas.height = ART_H;
  const midCtx = midCanvas.getContext('2d')!;
  // Only paint procedural midground when card has no full-bleed external scenic background
  if (!card.backgroundImageSrc) {
    drawMidWorld(midCtx, card);
  }

  const nearCanvas = document.createElement('canvas');
  nearCanvas.width = ART_W;
  nearCanvas.height = ART_H;
  const nearCtx = nearCanvas.getContext('2d')!;

  if (!card.foregroundImageSrc) {
    drawProceduralNearSubject(nearCtx, card);
  }

  const foreCanvas = document.createElement('canvas');
  foreCanvas.width = ART_W;
  foreCanvas.height = ART_H;

  const lineartCanvas = document.createElement('canvas');
  lineartCanvas.width = ART_W;
  lineartCanvas.height = ART_H;

  const textCanvas = document.createElement('canvas');
  textCanvas.width = ART_W;
  textCanvas.height = ART_H;

  const coverCanvas = document.createElement('canvas');
  coverCanvas.width = ART_W;
  coverCanvas.height = ART_H;
  let coverCtx: CanvasRenderingContext2D | undefined;
  const prepareCover = () => {
    if (!coverCtx) {
      coverCtx = coverCanvas.getContext('2d')!;
      drawCoverComposite(coverCtx, farCanvas, midCanvas, nearCanvas);
    }
    return coverCanvas;
  };
  if (coverMode === 'eager' || card.coverImageSrc) prepareCover();

  const configureTex = (
    canvas: HTMLCanvasElement,
    linear = false,
  ): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  };

  const farTex = configureTex(farCanvas);
  const midTex = configureTex(midCanvas);
  const nearTex = configureTex(nearCanvas);
  const foreTex = configureTex(foreCanvas);
  const lineartTex = configureTex(lineartCanvas, true);
  const textTex = configureTex(textCanvas);
  const pendingBackFonts = new Map<string, string>();
  const backPair = createCollectorBackTexturePair(card, backEditionOverride, pendingBackFonts);
  const backTex = backPair.albedoTex;
  const backMaskTex = backPair.maskTex;

  const loadTasks: Promise<void>[] = [];
  const missingLayers = new Set<string>();

  const loadImageIntoCanvas = (
    src: string,
    targetCanvas: HTMLCanvasElement,
    targetTex: THREE.CanvasTexture | null,
    fitMode: 'cover' | 'exact' | 'contain-figure',
    updateComposite: boolean,
  ): Promise<void> =>
    new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const ctx = targetCanvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, ART_W, ART_H);
          if (fitMode === 'contain-figure') {
            const scale = Math.min((ART_W * 0.96) / img.naturalWidth, (ART_H * 0.90) / img.naturalHeight);
            const dw = img.naturalWidth * scale;
            const dh = img.naturalHeight * scale;
            const dx = (ART_W - dw) * 0.5;
            const dy = ART_H * 0.055 + (ART_H * 0.89 - dh) * 0.5;
            ctx.drawImage(img, dx, dy, dw, dh);
          } else {
            const scale = Math.max(ART_W / img.naturalWidth, ART_H / img.naturalHeight);
            const dw = img.naturalWidth * scale;
            const dh = img.naturalHeight * scale;
            ctx.drawImage(img, (ART_W - dw) * 0.5, (ART_H - dh) * 0.5, dw, dh);
          }
          if (targetTex) targetTex.needsUpdate = true;
          if (coverCtx && updateComposite && !card.coverImageSrc) {
            drawCoverComposite(coverCtx, farCanvas, midCanvas, nearCanvas);
          }
          onAsyncUpdate?.();
        }
        resolve();
      };
      img.onerror = () => {
        missingLayers.add(src);
        if (fitMode === 'contain-figure') {
          drawProceduralNearSubject(nearCtx, card);
          if (targetTex) targetTex.needsUpdate = true;
          if (coverCtx && updateComposite && !card.coverImageSrc) {
            drawCoverComposite(coverCtx, farCanvas, midCanvas, nearCanvas);
          }
          onAsyncUpdate?.();
        }
        resolve();
      };
      img.src = src;
    });

  if (card.backgroundImageSrc) {
    loadTasks.push(loadImageIntoCanvas(card.backgroundImageSrc, farCanvas, farTex, 'cover', true));
  }
  if (card.midgroundImageSrc) {
    loadTasks.push(loadImageIntoCanvas(card.midgroundImageSrc, midCanvas, midTex, 'cover', true));
  }
  if (card.foregroundImageSrc) {
    const fgFit = card.foregroundFit ?? (card.backgroundImageSrc ? 'exact' : 'contain-figure');
    loadTasks.push(loadImageIntoCanvas(card.foregroundImageSrc, nearCanvas, nearTex, fgFit, true));
  }
  if (card.extremeForegroundImageSrc) {
    loadTasks.push(
      loadImageIntoCanvas(card.extremeForegroundImageSrc, foreCanvas, foreTex, 'cover', false),
    );
  }
  if (card.lineartImageSrc) {
    loadTasks.push(
      loadImageIntoCanvas(card.lineartImageSrc, lineartCanvas, lineartTex, 'cover', false),
    );
  }
  if (card.typographyImageSrc) {
    loadTasks.push(
      loadImageIntoCanvas(card.typographyImageSrc, textCanvas, textTex, 'cover', false),
    );
  }
  if (card.coverImageSrc) {
    loadTasks.push(loadImageIntoCanvas(card.coverImageSrc, coverCanvas, null, 'cover', false));
  }

  const bundle: CardTextureBundle = {
    farTex,
    midTex,
    nearTex,
    foreTex,
    lineartTex,
    textTex,
    hasNear: true,
    hasMid: Boolean(card.midgroundImageSrc) || !card.backgroundImageSrc,
    hasFore: Boolean(card.extremeForegroundImageSrc),
    hasLineart: Boolean(card.lineartImageSrc),
    hasText: Boolean(card.typographyImageSrc),
    coverCanvas,
    backTex,
    backMaskTex,
    backEdition: backPair.edition,
    pendingBackFonts,
    updateBackEdition: (nextEdition: CardBackEdition, refresh = false) => {
      if (bundle.backEdition.id === nextEdition.id && !refresh) return;
      pendingBackFonts.clear();
      paintCollectorBackCanvases(
        backTex.image as HTMLCanvasElement,
        backMaskTex.image as HTMLCanvasElement,
        card,
        nextEdition,
        refresh ? undefined : pendingBackFonts,
      );
      backTex.needsUpdate = true;
      backMaskTex.needsUpdate = true;
      bundle.backEdition = nextEdition;
    },
    missingLayers,
    ready: Promise.all(loadTasks).then(() => undefined),
    dispose: () => {
      farTex.dispose();
      midTex.dispose();
      nearTex.dispose();
      foreTex.dispose();
      lineartTex.dispose();
      textTex.dispose();
      backTex.dispose();
      backMaskTex.dispose();
    },
  };

  if (!coverCtx) {
    Object.defineProperty(bundle, 'coverCanvas', { get: prepareCover });
  }
  return bundle;
}
