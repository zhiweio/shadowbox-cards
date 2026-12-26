/**
 * @parallax-cards/ui — Procedural Normal Maps, Star-Dial Emblem (`Bh`),
 * Foil Booster Pack Wrapper (`Il`), Graded Acrylic Slab Header (`kh`),
 * and Collector Backplate Textures.
 */

import * as THREE from 'three';
import type { PackThemeConfig, ParallaxCardItem } from '../types';
import { PRINT_INK } from '../tokens/motionTokens';

/**
 * Exact Star-Dial Emblem (`Bh`) shared by the Foil Booster Pack bottom seal
 * and the Graded Acrylic Slab header plate.
 */
export function drawStarDialEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  accentRose: string = PRINT_INK.vermilion,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Dial background
  ctx.beginPath();
  ctx.arc(0, 0, 96, 0, Math.PI * 2);
  ctx.fillStyle = PRINT_INK.sea;
  ctx.fill();

  // Outer foil ring (r = 94, lw = 4)
  ctx.beginPath();
  ctx.arc(0, 0, 94, 0, Math.PI * 2);
  ctx.strokeStyle = PRINT_INK.brass;
  ctx.lineWidth = 4;
  ctx.stroke();

  // 44 radial clock ticks
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    const isMajor = i % 4 === 0;
    const r0 = isMajor ? 73 : 78;
    const r1 = 87;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.strokeStyle = isMajor ? accentRose : PRINT_INK.brass;
    ctx.lineWidth = isMajor ? 2.6 : 1.4;
    ctx.stroke();
  }

  // Inner rose ring (r = 68, lw = 2)
  ctx.beginPath();
  ctx.arc(0, 0, 68, 0, Math.PI * 2);
  ctx.strokeStyle = accentRose;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 4-point star with inner diamond cutout (evenodd)
  ctx.beginPath();
  const outerR = 54;
  const waistR = 14;
  ctx.moveTo(0, -outerR);
  ctx.quadraticCurveTo(waistR * 0.45, -waistR * 0.45, outerR, 0);
  ctx.quadraticCurveTo(waistR * 0.45, waistR * 0.45, 0, outerR);
  ctx.quadraticCurveTo(-waistR * 0.45, waistR * 0.45, -outerR, 0);
  ctx.quadraticCurveTo(-waistR * 0.45, -waistR * 0.45, 0, -outerR);
  ctx.closePath();

  // Inner diamond cutout
  const cutR = 16;
  ctx.moveTo(0, -cutR);
  ctx.lineTo(cutR * 0.85, 0);
  ctx.lineTo(0, cutR);
  ctx.lineTo(-cutR * 0.85, 0);
  ctx.closePath();

  ctx.fillStyle = PRINT_INK.brass;
  ctx.fill('evenodd');

  // Tiny crimson core diamond pip
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(5, 0);
  ctx.lineTo(0, 6);
  ctx.lineTo(-5, 0);
  ctx.closePath();
  ctx.fillStyle = accentRose;
  ctx.fill();

  ctx.restore();
}

/**
 * Exact Pack Crimp Normal Map (`h0`, 512x768):
 * Horizontal heat-seal crimp ribs at top (`o > 0.888`) and bottom (`o < 0.07`),
 * plus subtle glossy Mylar body cloth wave.
 */
export function createPackCrimpNormalMap(): THREE.CanvasTexture {
  const w = 512;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const data = img.data;

  for (let y = 0; y < h; y++) {
    // WebGL texture flipY=true: y=0 in canvas is UV v=1 (top of pack)
    const o = 1 - y / h;
    const isTopCrimp = o > 0.888;
    const isBottomCrimp = o < 0.07;

    for (let x = 0; x < w; x++) {
      let nx = 0;
      let ny = 0;

      if (isTopCrimp || isBottomCrimp) {
        ny = Math.sin((y / h) * Math.PI * 210) * 0.72;
        nx = Math.sin((x / w) * Math.PI * 120) * 0.12;
      } else {
        nx = Math.sin(x * 0.038 + Math.sin(y * 0.025) * 1.3) * 0.06;
        ny = Math.cos(y * 0.03 + Math.sin(x * 0.025) * 1.2) * 0.05;
      }

      const len = Math.hypot(nx, ny, 1);
      const idx = (y * w + x) * 4;
      data[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Exact 4-Octave Ridged FBM Crinkled Silver Foil Normal Map (`c0(1.3)`, 512x512)
 * used on the metallic silver inner mouth lining (`metalness: 0.94`).
 */
export function createSilverCrinkleNormalMap(strength = 1.3): THREE.CanvasTexture {
  const size = 256; // crisp & fast to bake synchronously (<12ms)
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const heightField = new Float32Array(size * size);

  const hash = (ix: number, iy: number): number => {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };

  const valueNoise = (x: number, y: number, period: number): number => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const x0 = ((ix % period) + period) % period;
    const y0 = ((iy % period) + period) % period;
    const x1 = (x0 + 1) % period;
    const y1 = (y0 + 1) % period;
    const a = hash(x0, y0);
    const b = hash(x1, y0);
    const c = hash(x0, y1);
    const d = hash(x1, y1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sum = 0;
      let amp = 0.55;
      let freq = 6;
      for (let oct = 0; oct < 4; oct++) {
        const s = valueNoise((x / size) * freq, (y / size) * freq, freq);
        const ridge = 1 - Math.abs(s * 2 - 1);
        sum += ridge * ridge * amp;
        freq *= 2;
        amp *= 0.5;
      }
      heightField[y * size + x] = sum;
    }
  }

  const data = img.data;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heightField[y * size + xp] - heightField[y * size + xm]) * strength * 4.5;
      const dy = (heightField[yp * size + x] - heightField[ym * size + x]) * strength * 4.5;
      const len = Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Exact 1024x1656 Foil Booster Pack Front Wrapper (`Il`):
 * Hero cover portrait, heat-sealed metallic crimp bands, crimson chevron tear banner,
 * 11 perforated dashes, twin inward crimson tear notches at Ke = 0.885, side foil pinstripes
 * & 11 ruler ticks, and bottom Star-Dial Emblem (`Bh`).
 */
export function createFoilPackFrontTexture(
  coverSource: HTMLCanvasElement | HTMLImageElement,
  theme?: PackThemeConfig,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 1656;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const ink = theme?.inkColor ?? PRINT_INK.sea;
  const rose = theme?.accentRose ?? PRINT_INK.vermilion;

  // 1. Deep cyan-black studio base
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, w, h);

  // 2. Hero cover artwork spanning y=183..1543
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 183, w, 1360);
  ctx.clip();
  const srcW = coverSource instanceof HTMLCanvasElement ? coverSource.width : coverSource.naturalWidth || 1024;
  const srcH = coverSource instanceof HTMLCanvasElement ? coverSource.height : coverSource.naturalHeight || 1434;
  const cropX = srcW * 0.04;
  const cropW = srcW * 0.92;
  const cropH = Math.min(srcH, cropW * (1360 / 1024));
  ctx.drawImage(coverSource, cropX, 0, cropW, cropH, 0, 183, w, 1360);
  ctx.restore();

  ctx.fillStyle = ink;
  ctx.fillRect(0, 183, 40, 1360);
  ctx.fillRect(w - 40, 183, 40, 1360);
  ctx.fillRect(0, 1456, w, 88);

  // Brass pinstripes and registration ticks.
  ctx.fillStyle = PRINT_INK.brass;
  ctx.fillRect(21, 200, 3.2, 1320);
  ctx.fillRect(28, 200, 1.8, 1320);
  ctx.fillRect(w - 24, 200, 3.2, 1320);
  ctx.fillRect(w - 30, 200, 1.8, 1320);

  ctx.fillStyle = PRINT_INK.paper;
  for (let i = 0; i < 11; i++) {
    const ty = 1195 + i * 13;
    const tw = i === 10 ? 22 : i % 2 === 0 ? 15 : 10;
    ctx.fillRect(32, ty, tw, 2.5);
    ctx.fillRect(w - 32 - tw, ty, tw, 2.5);
  }

  // 6. Top & Bottom Metallic Crimp Plates (`y = 0..190`, `y = 1541..1656`)
  const drawCrimpPlate = (yStart: number, height: number) => {
    ctx.fillStyle = ink;
    ctx.fillRect(0, yStart, w, height);
    // Horizontal specular & shadow ribs every 10px
    for (let y = yStart; y < yStart + height; y += 10) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.fillRect(0, y, w, 2.5);
      ctx.fillStyle = 'rgba(12, 30, 67, 0.36)';
      ctx.fillRect(0, y + 4.5, w, 3);
    }
    // Vertical hairlines every 5px
    ctx.fillStyle = 'rgba(246, 251, 255, 0.14)';
    for (let x = 0; x < w; x += 5) {
      ctx.fillRect(x, yStart, 1, height);
    }
  };

  drawCrimpPlate(0, 190);
  drawCrimpPlate(1541, 115);

  // Subtle crimson + foil bottom trim hairline above bottom crimp
  ctx.fillStyle = rose;
  ctx.fillRect(0, 1536, w, 6);
  ctx.fillStyle = PRINT_INK.brass;
  ctx.fillRect(0, 1525, w, 4);

  // 7. Top Crimson Tear Banner (`y = 41, h = 84`) with 3 black `>>>` / `<<<` chevrons & 11 perforated dashes
  ctx.fillStyle = rose;
  ctx.fillRect(0, 41, w, 84);

  // Subtle metallic highlight stripe inside crimson banner
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fillRect(0, 41, w, 4);
  ctx.fillStyle = 'rgba(12, 30, 67, 0.24)';
  ctx.fillRect(0, 121, w, 4);

  // 3 black `>>>` left chevrons & `<<<` right chevrons
  ctx.strokeStyle = ink;
  ctx.lineWidth = 10;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';
  for (let i = 0; i < 3; i++) {
    const lx = 52 + i * 38;
    ctx.beginPath();
    ctx.moveTo(lx, 61);
    ctx.lineTo(lx + 24, 83);
    ctx.lineTo(lx, 105);
    ctx.stroke();

    const rx = w - 52 - i * 38;
    ctx.beginPath();
    ctx.moveTo(rx, 61);
    ctx.lineTo(rx - 24, 83);
    ctx.lineTo(rx, 105);
    ctx.stroke();
  }

  // 11 perforated dark + foil dashes across center
  for (let i = 0; i < 11; i++) {
    const dx = 286 + i * 43;
    ctx.fillStyle = ink;
    ctx.fillRect(dx, 70, 21, 25);
    ctx.fillStyle = PRINT_INK.brass;
    ctx.fillRect(dx + 21, 70, 6, 25);
  }

  // 8. Tear seam horizontal foil hairline + INSET crimson tear indicators below seam (exact 1:1 ref_pack.png)
  ctx.fillStyle = PRINT_INK.brass;
  ctx.fillRect(0, 184, w, 5);
  ctx.fillStyle = 'rgba(12, 30, 67, 0.75)';
  ctx.fillRect(0, 189, w, 4);

  // Twin inset crimson triangular markers pointing inward cleanly inside the top dark band (x ≈ 146 & 878)
  ctx.fillStyle = rose;
  ctx.beginPath();
  ctx.moveTo(146, 198);
  ctx.lineTo(190, 220);
  ctx.lineTo(146, 242);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w - 146, 198);
  ctx.lineTo(w - 190, 220);
  ctx.lineTo(w - 146, 242);
  ctx.closePath();
  ctx.fill();

  // 9. Bottom Star-Dial Emblem (`Bh(512, 1414, scale = 1.04)`)
  drawStarDialEmblem(ctx, 512, 1414, 1.04, PRINT_INK.vermilion);

  // Optional discreet series code micro-engraved above crimp
  if (theme?.seriesCode) {
    ctx.fillStyle = 'rgba(246, 251, 255, 0.55)';
    ctx.font = '600 18px "Shadowbox Mono", ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(theme.seriesCode, 512, 1510);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Clean metallic foil back side of the booster pack with center fin seam & subtle edition stamp.
 */
export function createFoilPackBackTexture(theme?: PackThemeConfig): THREE.CanvasTexture {
  const w = 512;
  const h = 828;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = PRINT_INK.paper;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = PRINT_INK.brass;
  ctx.fillRect(w / 2 - 2, 0, 4, h);
  ctx.fillStyle = PRINT_INK.sea;
  ctx.fillRect(w / 2 + 6, 0, 1, h);

  // Top & bottom crimp ridges
  ctx.fillStyle = 'rgba(12, 30, 67, 0.08)';
  for (let y = 0; y < 95; y += 5) ctx.fillRect(0, y, w, 2);
  for (let y = h - 58; y < h; y += 5) ctx.fillRect(0, y, w, 2);

  // Subtle top crimson tear guide stripe
  ctx.fillStyle = theme?.accentRose ?? PRINT_INK.vermilion;
  ctx.globalAlpha = 0.82;
  ctx.fillRect(0, 22, w, 36);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSlabHeaderTexture(
  deckCount = 11,
  highlightIndex = 10,
  theme?: PackThemeConfig,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 228;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const accent = theme?.accentRose ?? PRINT_INK.vermilion;

  // Dark cyan-black base plate
  ctx.fillStyle = PRINT_INK.sea;
  ctx.fillRect(0, 0, w, h);

  // Subtle brushed horizontal micro-grain
  ctx.fillStyle = 'rgba(246, 251, 255, 0.03)';
  for (let y = 8; y < h - 8; y += 4) {
    ctx.fillRect(8, y, w - 16, 1);
  }

  // 4px metallic foil frame border
  ctx.strokeStyle = PRINT_INK.brass;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Left Star-Dial Emblem (`Bh(113, 114, 0.9)`)
  drawStarDialEmblem(ctx, 113, 114, 0.9, PRINT_INK.vermilion);

  ctx.fillStyle = accent;
  ctx.fillRect(220, 24, 6, 180);

  // N notched diamonds (`x = 276 + spacing * n`, matching 11-diamond layout of ref_slab.png)
  const count = Math.max(1, Math.min(12, deckCount));
  const spacing = count <= 11 ? 66 : Math.floor(720 / count);
  const startX = 276 + Math.max(0, (11 - count) * 32);

  for (let i = 0; i < count; i++) {
    const cx = startX + i * spacing;
    const cy = 114;
    const isChasePip = i === highlightIndex;

    ctx.save();
    ctx.translate(cx, cy);

    // Outer tall diamond (±28w, ±50h)
    ctx.beginPath();
    ctx.moveTo(0, -50);
    ctx.lineTo(27, 0);
    ctx.lineTo(0, 50);
    ctx.lineTo(-27, 0);
    ctx.closePath();

    // Inner vertical notch cutout (10x68)
    ctx.moveTo(0, -34);
    ctx.lineTo(8.5, 0);
    ctx.lineTo(0, 34);
    ctx.lineTo(-8.5, 0);
    ctx.closePath();

    ctx.fillStyle = isChasePip ? accent : PRINT_INK.brass;
    ctx.fill('evenodd');
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Engraved holographic foil Collector Backplate (`768x1075`) for 360° Inspect Mode flip.
 */
export function createCollectorBackTexture(card: ParallaxCardItem): THREE.CanvasTexture {
  const w = 768;
  const h = 1075;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const cx = w / 2;
  const cy = 446;
  ctx.fillStyle = PRINT_INK.sea;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = PRINT_INK.brass;
  ctx.fillStyle = PRINT_INK.brass;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(30, 30, w - 60, h - 60, 28);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeRect(44, 44, w - 88, h - 88);

  const star = new Path2D('M0 -16 Q2 -2 16 0 Q2 2 0 16 Q-2 2 -16 0 Q-2 -2 0 -16Z');
  for (const x of [80, w - 80]) {
    for (const y of [80, h - 80]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fill(star);
      ctx.restore();
    }
  }

  ctx.save();
  ctx.translate(cx, cy);
  for (const r of [196, 232, 244, 268]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 120; i++) {
    const major = i % 15 === 0;
    ctx.rotate(Math.PI / 60);
    ctx.fillRect(-1, -267, 2, major ? 34 : i % 5 ? 10 : 21);
    if (major) {
      ctx.save();
      ctx.translate(0, -268);
      ctx.fill(star);
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(0, -232);
      ctx.lineTo(0, -140);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 3; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.ellipse(0, 0, 209, 90, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  drawStarDialEmblem(ctx, cx, cy, 1.46, card.isChase ? PRINT_INK.vermilion : PRINT_INK.brass);

  ctx.textAlign = 'center';
  ctx.font = '600 25px "Shadowbox Mono", ui-monospace, Menlo, monospace';
  ctx.fillText(card.series.toUpperCase(), cx, 126, w - 192);
  ctx.fillStyle = PRINT_INK.paper;
  ctx.font = '600 50px "Shadowbox Display", "Noto Serif SC", "Songti SC", Georgia, serif';
  ctx.fillText(card.title, cx, 814, w - 160);

  if (card.subtitle) {
    ctx.font = '500 25px "Shadowbox Sans", "Noto Sans SC", "PingFang SC", sans-serif';
    ctx.fillText(card.subtitle, cx, 866, w - 160);
  }

  ctx.fillStyle = PRINT_INK.brass;
  ctx.fillRect(124, 910, w - 248, 2);
  ctx.font = '600 26px "Shadowbox Mono", ui-monospace, Menlo, monospace';
  ctx.fillText(`NO.${String(card.number).padStart(2, '0')}  ·  ${card.rarity}  ·  ${card.code}`, cx, 970, w - 208);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}
