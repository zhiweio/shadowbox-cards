/**
 * Museum-Grade Procedural Artwork Engine for all 12 Shadowbox Card Back Editions:
 * - 8 Atelier Standard Editions (`atelier`)
 * - 4 Vault Collector Rare Editions (`collector-rare`)
 *
 * Produces TWO synchronized, zero-gradient flat-ink outputs:
 *   1. High-DPI 3D WebGL Texture Pair (`768×1075` Albedo + `768×1075` Foil/Relief/Optical Mask)
 *      used by `ParallaxCardViewer` & `ParallaxPackExperience` with real-time GLSL3 optics.
 *   2. Resolution-independent pure-vector SVG Data URIs (`360×504`) cached per edition,
 *      used by 2D Exhibition flips, PackDraw face-down cards, MatchRoom boards, and Craft pickers.
 */

import * as THREE from 'three';
import type { ParallaxCardItem } from '../types';
import {
  CARD_BACK_EDITIONS,
  resolveDefaultCardBack,
  type CardBackEdition,
  type CardBackId,
} from './cardBackEditions.ts';

const CANVAS_W = 768;
const CANVAS_H = 1075;
const SVG_W = 360;
const SVG_H = 504;

export interface CollectorBackTexturePair {
  albedoTex: THREE.CanvasTexture;
  maskTex: THREE.CanvasTexture;
  edition: CardBackEdition;
  dispose: () => void;
}

/* ============================================================================
 * SHARED MATHEMATICAL GEOMETRY HELPERS (Guilloché, Stars, Petals, Sacred Nets)
 * ========================================================================== */

function fmt(n: number): string {
  return Math.round(n * 100) / 100 === 0 ? '0' : (Math.round(n * 100) / 100).toString();
}

/** Mathematical hypotrochoid / guilloché rosette points */
function hypotrochoidPoints(
  cx: number,
  cy: number,
  R: number,
  r: number,
  d: number,
  steps: number,
  turns = 1,
): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const total = Math.PI * 2 * turns;
  const k = (R - r) / r;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * total;
    const x = cx + (R - r) * Math.cos(t) + d * Math.cos(k * t);
    const y = cy + (R - r) * Math.sin(t) - d * Math.sin(k * t);
    pts.push([x, y]);
  }
  return pts;
}

function pointsToSvgPath(pts: Array<[number, number]>, close = true): string {
  if (pts.length === 0) return '';
  let d = `M${fmt(pts[0][0])} ${fmt(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) {
    d += `L${fmt(pts[i][0])} ${fmt(pts[i][1])}`;
  }
  return close ? d + 'Z' : d;
}

function tracePoints(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>, close = true): void {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  if (close) ctx.closePath();
}

function star4PathSvg(cx: number, cy: number, r: number, waist = 0.18): string {
  const w = r * waist;
  return [
    `M${fmt(cx)} ${fmt(cy - r)}`,
    `Q${fmt(cx + w)} ${fmt(cy - w)} ${fmt(cx + r)} ${fmt(cy)}`,
    `Q${fmt(cx + w)} ${fmt(cy + w)} ${fmt(cx)} ${fmt(cy + r)}`,
    `Q${fmt(cx - w)} ${fmt(cy + w)} ${fmt(cx - r)} ${fmt(cy)}`,
    `Q${fmt(cx - w)} ${fmt(cy - w)} ${fmt(cx)} ${fmt(cy - r)}Z`,
  ].join('');
}

function traceStar4(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, waist = 0.18): void {
  const w = r * waist;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + w, cy - w, cx + r, cy);
  ctx.quadraticCurveTo(cx + w, cy + w, cx, cy + r);
  ctx.quadraticCurveTo(cx - w, cy + w, cx - r, cy);
  ctx.quadraticCurveTo(cx - w, cy - w, cx, cy - r);
  ctx.closePath();
}

function traceDiamond(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.lineTo(cx + rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx - rx, cy);
  ctx.closePath();
}

function diamondSvg(cx: number, cy: number, rx: number, ry: number): string {
  return `M${fmt(cx)} ${fmt(cy - ry)}L${fmt(cx + rx)} ${fmt(cy)}L${fmt(cx)} ${fmt(cy + ry)}L${fmt(cx - rx)} ${fmt(cy)}Z`;
}

/* ============================================================================
 * PART 1: HIGH-DPI 3D CANVAS + OPTICAL MASK DUAL PAINTER (768 × 1075)
 *   - `albedo` receives crisp flat graphic print inks
 *   - `mask`   receives synchronized optical channels:
 *       R = Metallic hot-foil intensity (0..255)
 *       G = Embossed guilloché relief elevation (0..255)
 *       B = Collector optical inlay zone (nacre / turquoise cloisonné / corona / aurora)
 * ========================================================================== */

interface DualBrush {
  a: CanvasRenderingContext2D;
  m: CanvasRenderingContext2D;
  ed: CardBackEdition;
  w: number;
  h: number;
}

function maskColor(foil: number, relief: number, holo = 0): string {
  return `rgb(${Math.round(foil * 255)},${Math.round(relief * 255)},${Math.round(holo * 255)})`;
}

function strokeBoth(
  b: DualBrush,
  trace: (ctx: CanvasRenderingContext2D) => void,
  color: string,
  lineWidth: number,
  foil = 0.9,
  relief = 0.85,
  holo = 0,
  alpha = 1,
  dash?: number[],
): void {
  b.a.save();
  b.a.strokeStyle = color;
  b.a.lineWidth = lineWidth;
  b.a.globalAlpha = alpha;
  if (dash) b.a.setLineDash(dash);
  trace(b.a);
  b.a.stroke();
  b.a.restore();

  if (foil > 0.01 || relief > 0.01 || holo > 0.01) {
    b.m.save();
    b.m.strokeStyle = maskColor(foil, relief, holo);
    b.m.lineWidth = lineWidth + 0.5;
    b.m.globalAlpha = Math.min(1, alpha * 1.05);
    if (dash) b.m.setLineDash(dash);
    trace(b.m);
    b.m.stroke();
    b.m.restore();
  }
}

function fillBoth(
  b: DualBrush,
  trace: (ctx: CanvasRenderingContext2D) => void,
  color: string,
  foil = 0,
  relief = 0,
  holo = 0,
  alpha = 1,
  rule?: CanvasFillRule,
): void {
  b.a.save();
  b.a.fillStyle = color;
  b.a.globalAlpha = alpha;
  trace(b.a);
  if (rule) b.a.fill(rule);
  else b.a.fill();
  b.a.restore();

  if (foil > 0.01 || relief > 0.01 || holo > 0.01) {
    b.m.save();
    b.m.fillStyle = maskColor(foil, relief, holo);
    b.m.globalAlpha = alpha;
    trace(b.m);
    if (rule) b.m.fill(rule);
    else b.m.fill();
    b.m.restore();
  }
}

/** Paint shared outer card stock & crisp architectural double border */
function paintBaseBorder(b: DualBrush): void {
  const { a, m, ed, w, h } = b;
  const p = ed.palette;

  a.fillStyle = p.stock;
  a.fillRect(0, 0, w, h);

  m.fillStyle = '#000000';
  m.fillRect(0, 0, w, h);

  // Subtle recessed inner gallery field
  a.save();
  a.fillStyle = p.stockDeep;
  a.beginPath();
  a.roundRect(38, 38, w - 76, h - 76, 22);
  a.fill();
  a.fillStyle = p.stock;
  a.beginPath();
  a.roundRect(48, 48, w - 96, h - 96, 16);
  a.fill();
  a.restore();

  // Outer hot-foil double frame
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.roundRect(26, 26, w - 52, h - 52, 28);
    },
    p.foil,
    3.6,
    0.96,
    0.92,
    ed.tier === 'collector-rare' ? 0.25 : 0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.roundRect(40, 40, w - 80, h - 80, 20);
    },
    p.foilBright,
    1.5,
    0.85,
    0.72,
    0,
    0.88,
  );
}

/** Clip helper for interior artwork field */
function withInnerFieldClip(b: DualBrush, fn: () => void): void {
  const { a, m, w, h } = b;
  a.save();
  m.save();
  a.beginPath();
  a.roundRect(48, 48, w - 96, h - 96, 16);
  a.clip();
  m.beginPath();
  m.roundRect(48, 48, w - 96, h - 96, 16);
  m.clip();
  fn();
  a.restore();
  m.restore();
}

/** Paint 4-way mirrored corner ornaments cleanly */
function withFourCorners(
  b: DualBrush,
  drawCorner: (ctx: CanvasRenderingContext2D, isMask: boolean) => void,
): void {
  const { w, h } = b;
  const transforms: Array<[number, number, number, number]> = [
    [0, 0, 1, 1],
    [w, 0, -1, 1],
    [0, h, 1, -1],
    [w, h, -1, -1],
  ];
  for (const [tx, ty, sx, sy] of transforms) {
    b.a.save();
    b.a.translate(tx, ty);
    b.a.scale(sx, sy);
    drawCorner(b.a, false);
    b.a.restore();

    b.m.save();
    b.m.translate(tx, ty);
    b.m.scale(sx, sy);
    drawCorner(b.m, true);
    b.m.restore();
  }
}

/* ---------- 1. CELESTIAL ASTROLABE (星海星盘) ---------- */
function paintCelestialAstrolabe(b: DualBrush, cx: number, cy: number): void {
  const { ed, w, h } = b;
  const p = ed.palette;

  withInnerFieldClip(b, () => {
    // Subtle stippled starfield
    const stars: Array<[number, number, number]> = [
      [112, 180, 2.5], [164, 240, 1.8], [656, 186, 2.4], [608, 250, 1.8],
      [96, 360, 2.0], [672, 345, 2.1], [120, 560, 2.4], [648, 570, 2.2],
      [172, 690, 2.0], [596, 684, 2.0], [108, 760, 1.8], [662, 755, 2.1],
      [230, 162, 1.8], [538, 166, 1.8], [134, 468, 1.8], [634, 468, 1.8],
    ];
    for (const [sx, sy, sr] of stars) {
      fillBoth(
        b,
        (ctx) => {
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        },
        p.foilMuted,
        0.55,
        0.4,
        0.2,
        0.72,
      );
    }

    // Large sweeping tilted celestial orbits
    for (const ang of [0.54, -0.54]) {
      strokeBoth(
        b,
        (ctx) => {
          ctx.beginPath();
          ctx.ellipse(cx, cy, 208, 342, ang, 0, Math.PI * 2);
        },
        p.foil,
        1.7,
        0.75,
        0.65,
        0,
        0.68,
      );
    }
  });

  // Baroque celestial quadrant corner brackets
  withFourCorners(b, (ctx, isMask) => {
    ctx.strokeStyle = isMask ? maskColor(0.9, 0.82, 0) : p.foil;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(50, 224);
    ctx.lineTo(50, 132);
    ctx.quadraticCurveTo(132, 126, 132, 50);
    ctx.lineTo(246, 50);
    ctx.stroke();

    ctx.lineWidth = 1.4;
    ctx.strokeStyle = isMask ? maskColor(0.7, 0.6, 0) : p.foilMuted;
    ctx.beginPath();
    ctx.moveTo(62, 260);
    ctx.lineTo(62, 144);
    ctx.quadraticCurveTo(140, 140, 144, 62);
    ctx.lineTo(222, 62);
    ctx.stroke();

    ctx.fillStyle = isMask ? maskColor(1, 0.95, 0.2) : p.foilBright;
    traceStar4(ctx, 84, 84, 22, 0.22);
    ctx.fill();

    ctx.fillStyle = isMask ? maskColor(0.85, 0.8, 0.4) : p.gem;
    traceDiamond(ctx, 144, 144, 8, 8);
    ctx.fill();
  });

  // Concentric astrolabe chapter rings & 120 precision vernier degree ticks
  for (const [r, lw, col, dash] of [
    [264, 2.8, p.foil, undefined],
    [252, 1.4, p.foilMuted, [3, 9]],
    [232, 2.2, p.foil, undefined],
    [194, 2.4, p.foil, undefined],
    [176, 1.3, p.foilMuted, [2, 7]],
    [122, 2.6, p.foilBright, undefined],
  ] as Array<[number, number, string, number[] | undefined]>) {
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
      },
      col,
      lw,
      0.92,
      0.86,
      0,
      1,
      dash,
    );
  }

  // 120 radial vernier ticks + 8 cardinal stars
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const major = i % 15 === 0;
    const mid = i % 5 === 0;
    const r0 = major ? 228 : mid ? 238 : 244;
    const r1 = 262;
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      },
      major ? p.foilBright : p.foil,
      major ? 2.4 : 1.3,
      0.9,
      0.85,
    );
    if (major) {
      fillBoth(
        b,
        (ctx) => traceStar4(ctx, cx + Math.cos(a) * 264, cy + Math.sin(a) * 264, 11, 0.22),
        p.foilBright,
        1,
        0.95,
        0.2,
      );
    }
  }

  // Solid deep sea core disc to anchor the 8-point mariner's compass rose
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 190, 0, Math.PI * 2);
    },
    p.stockDeep,
    0,
    0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 190, 0, Math.PI * 2);
    },
    p.foil,
    2.4,
    0.95,
    0.9,
  );

  // 8-Point Two-Tone Compass Rose (Alternating Brass / Deep Ultramarine Facets)
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const isCard = i % 2 === 0;
    const tipR = isCard ? 182 : 138;
    const sideR = isCard ? 28 : 20;
    const aL = ang - Math.PI / 8;
    const aR = ang + Math.PI / 8;
    const tx = cx + Math.sin(ang) * tipR;
    const ty = cy - Math.cos(ang) * tipR;
    const lx = cx + Math.sin(aL) * sideR;
    const ly = cy - Math.cos(aL) * sideR;
    const rx = cx + Math.sin(aR) * sideR;
    const ry = cy - Math.cos(aR) * sideR;

    // Bright right facet
    fillBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tx, ty);
        ctx.lineTo(rx, ry);
        ctx.closePath();
      },
      isCard ? p.foil : p.foilMuted,
      0.98,
      0.95,
      isCard ? 0.25 : 0.15,
    );
    // Shaded left facet
    fillBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tx, ty);
        ctx.lineTo(lx, ly);
        ctx.closePath();
      },
      p.stock,
      0.22,
      0.4,
      0,
    );
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tx, ty);
        ctx.lineTo(rx, ry);
        ctx.lineTo(cx, cy);
        ctx.lineTo(lx, ly);
        ctx.lineTo(tx, ty);
      },
      p.foilBright,
      1.5,
      0.95,
      0.9,
    );
  }

  // Central Star-Dial Jewel
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    },
    p.stockDeep,
    0,
    0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    },
    p.foilBright,
    3,
    1,
    0.96,
  );
  fillBoth(
    b,
    (ctx) => traceStar4(ctx, cx, cy, 31, 0.22),
    p.gemLight,
    1,
    1,
    0.7,
  );

  // Subtle side mid-edge jewel brackets
  for (const x of [48, w - 48]) {
    fillBoth(
      b,
      (ctx) => traceDiamond(ctx, x, cy, 9, 26),
      p.foil,
      0.95,
      0.9,
    );
  }
  void h;
}

/* ---------- 2. KYOTO URUSHI (漆金青海) ---------- */
function paintKyotoUrushi(b: DualBrush, cx: number, cy: number): void {
  const { ed, w, h } = b;
  const p = ed.palette;

  withInnerFieldClip(b, () => {
    // Authentic Seigaiha (青海波) concentric lacquer wave lattice
    const stepX = 112;
    const stepY = 56;
    for (let row = 0; row < 20; row++) {
      const y = 78 + row * stepY;
      const offX = row % 2 === 0 ? 0 : stepX * 0.5;
      for (let col = -1; col <= 8; col++) {
        const x = col * stepX + offX;
        // Solid sumi half-disc hides waves behind for true overlapping Seigaiha depth
        fillBoth(
          b,
          (ctx) => {
            ctx.beginPath();
            ctx.arc(x, y, 54, Math.PI, Math.PI * 2);
            ctx.closePath();
          },
          p.stock,
          0,
          0,
        );
        for (const [r, alpha] of [
          [52, 0.34],
          [40, 0.26],
          [28, 0.22],
          [16, 0.28],
        ] as Array<[number, number]>) {
          strokeBoth(
            b,
            (ctx) => {
              ctx.beginPath();
              ctx.arc(x, y, r, Math.PI, Math.PI * 2);
            },
            p.foilMuted,
            1.5,
            0.52,
            0.42,
            0,
            alpha,
          );
        }
      }
    }
  });

  // Stepped Japanese Kanagu (金具) brass corner mounts with vermilion lacquer rivets
  withFourCorners(b, (ctx, isMask) => {
    ctx.strokeStyle = isMask ? maskColor(0.95, 0.9, 0) : p.foil;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(52, 168);
    ctx.lineTo(52, 82);
    ctx.lineTo(82, 82);
    ctx.lineTo(82, 52);
    ctx.lineTo(168, 52);
    ctx.stroke();

    ctx.fillStyle = isMask ? maskColor(0.95, 0.9, 0) : p.foil;
    ctx.fillRect(58, 58, 18, 18);
    ctx.fillStyle = isMask ? maskColor(0.6, 0.85, 0.45) : p.gem;
    ctx.beginPath();
    ctx.arc(67, 67, 5, 0, Math.PI * 2);
    ctx.fill();

    // Inner step accent hairline
    ctx.strokeStyle = isMask ? maskColor(0.75, 0.7, 0) : p.foilMuted;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(64, 152);
    ctx.lineTo(64, 96);
    ctx.lineTo(96, 96);
    ctx.lineTo(96, 64);
    ctx.lineTo(152, 64);
    ctx.stroke();
  });

  // Octagonal Bamboo-Node Lacquer Cartouche framing the Chrysanthemum Kamon
  const drawOct = (ctx: CanvasRenderingContext2D, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  fillBoth(b, (ctx) => drawOct(ctx, 254), p.stockDeep, 0, 0);
  strokeBoth(b, (ctx) => drawOct(ctx, 254), p.foil, 3.4, 0.98, 0.94);
  strokeBoth(b, (ctx) => drawOct(ctx, 236), p.foilMuted, 1.5, 0.8, 0.72);
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 206, 0, Math.PI * 2);
    },
    p.foil,
    2.2,
    0.95,
    0.9,
  );

  // 16-Petal Maki-e Gold Imperial Chrysanthemum Kamon (十六瓣菊纹)
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const drawPetal = (ctx: CanvasRenderingContext2D) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(-12, -46);
      ctx.quadraticCurveTo(-22, -135, 0, -176);
      ctx.quadraticCurveTo(22, -135, 12, -46);
      ctx.closePath();
      ctx.restore();
    };
    fillBoth(b, drawPetal, i % 2 === 0 ? p.stock : p.stockDeep, 0.12, 0.3);
    strokeBoth(b, drawPetal, p.foil, 2.4, 0.98, 0.95);
    // Inner petal spine vein
    strokeBoth(
      b,
      (ctx) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(0, -56);
        ctx.lineTo(0, -154);
        ctx.restore();
      },
      p.foilBright,
      1.3,
      0.92,
      0.85,
    );
  }

  // Vermilion Urushi Hanko Sun Core
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    },
    p.gem,
    0.35,
    0.85,
    0.55,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    },
    p.foilBright,
    3.2,
    1,
    0.98,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    },
    p.foil,
    1.5,
    0.95,
    0.9,
  );
  fillBoth(b, (ctx) => traceStar4(ctx, cx, cy, 22, 0.24), p.foilBright, 1, 1, 0.2);

  // Subtle gold side brackets
  for (const x of [66, w - 66]) {
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(x, 220);
        ctx.lineTo(x, h - 320);
      },
      p.foilMuted,
      1.2,
      0.7,
      0.6,
      0,
      0.55,
    );
  }
}

/* ---------- 3. VELVET CRIMSON (绯绒宫殿) ---------- */
function paintVelvetCrimson(b: DualBrush, cx: number, cy: number): void {
  const { ed, w, h } = b;
  const p = ed.palette;

  withInnerFieldClip(b, () => {
    // Fine diamond Imperial Brocade weave with gilded quatrefoil intersections
    const step = 48;
    for (let d = -h; d < w + h; d += step) {
      strokeBoth(
        b,
        (ctx) => {
          ctx.beginPath();
          ctx.moveTo(d, 48);
          ctx.lineTo(d + h, 48 + h);
          ctx.moveTo(d + h, 48);
          ctx.lineTo(d, 48 + h);
        },
        p.stockPattern,
        1.1,
        0.18,
        0.2,
        0,
        0.48,
      );
    }
    for (let y = 96; y < h - 96; y += step) {
      for (let x = 96; x < w - 96; x += step) {
        fillBoth(b, (ctx) => traceDiamond(ctx, x, y, 3.2, 3.2), p.foilMuted, 0.45, 0.35, 0, 0.4);
      }
    }
  });

  // Stepped Palace Octagonal Vault Frame
  const traceVault = (ctx: CanvasRenderingContext2D, pad: number, bevel: number) => {
    const l = pad;
    const r = w - pad;
    const t = pad;
    const bt = h - pad;
    ctx.beginPath();
    ctx.moveTo(l + bevel, t);
    ctx.lineTo(r - bevel, t);
    ctx.lineTo(r, t + bevel);
    ctx.lineTo(r, bt - bevel);
    ctx.lineTo(r - bevel, bt);
    ctx.lineTo(l + bevel, bt);
    ctx.lineTo(l, bt - bevel);
    ctx.lineTo(l, t + bevel);
    ctx.closePath();
  };
  strokeBoth(b, (ctx) => traceVault(ctx, 56, 62), p.foil, 3.2, 0.96, 0.92);
  strokeBoth(b, (ctx) => traceVault(ctx, 68, 54), p.foilMuted, 1.5, 0.8, 0.72);

  // Corner Baroque Fleur-Acanthus Finials
  withFourCorners(b, (ctx, isMask) => {
    ctx.fillStyle = isMask ? maskColor(0.95, 0.92, 0) : p.foil;
    ctx.beginPath();
    ctx.moveTo(68, 68);
    ctx.quadraticCurveTo(108, 64, 128, 86);
    ctx.quadraticCurveTo(96, 98, 92, 128);
    ctx.quadraticCurveTo(64, 108, 68, 68);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isMask ? maskColor(0.85, 0.8, 0) : p.foilBright;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(82, 82, 10, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Central Royal Diamond Lozenge + Rich Double-Interlaced Baroque Guilloché Rosette
  fillBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 224, 294), p.stockDeep, 0, 0);
  strokeBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 224, 294), p.foil, 3.6, 0.98, 0.95);
  strokeBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 206, 272), p.foilBright, 1.5, 0.88, 0.82);
  strokeBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 184, 242), p.foilMuted, 1.1, 0.72, 0.65, 0, 0.72, [4, 7]);

  // 12-petal baroque guilloché rosette filling the imperial lozenge with Cartier precision
  const guillocheOuter = hypotrochoidPoints(cx, cy, 148, 12.333, 46, 420, 1);
  strokeBoth(b, (ctx) => tracePoints(ctx, guillocheOuter, true), p.foilMuted, 1.3, 0.85, 0.86, 0, 0.85);
  const guillocheMid = hypotrochoidPoints(cx, cy, 126, 15.75, 42, 360, 1);
  strokeBoth(b, (ctx) => tracePoints(ctx, guillocheMid, true), p.foil, 1.7, 0.94, 0.92);
  const guillocheInner = hypotrochoidPoints(cx, cy, 88, 11, 28, 300, 1);
  strokeBoth(b, (ctx) => tracePoints(ctx, guillocheInner, true), p.foilBright, 1.35, 0.96, 0.94);

  // Crowned center garnet/gold medallion
  fillBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 52, 68), p.stock, 0, 0);
  strokeBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 52, 68), p.foilBright, 3, 1, 0.98);
  fillBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 28, 38), p.gem, 0.92, 0.95, 0.45);
  fillBoth(b, (ctx) => traceStar4(ctx, cx, cy, 18, 0.22), p.gemLight, 1, 1, 0.4);

  // Symmetrical Polar Crown Finials above & below medallion + flanking filigree pillars
  for (const dir of [-1, 1]) {
    const py = cy + dir * 246;
    fillBoth(b, (ctx) => traceDiamond(ctx, cx, py, 16, 26), p.foil, 0.96, 0.92);
    fillBoth(b, (ctx) => traceDiamond(ctx, cx - 28, py - dir * 8, 9, 14), p.foilMuted, 0.85, 0.8);
    fillBoth(b, (ctx) => traceDiamond(ctx, cx + 28, py - dir * 8, 9, 14), p.foilMuted, 0.85, 0.8);
  }
  for (const side of [-1, 1]) {
    const sx = cx + side * 268;
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(sx, cy - 168);
        ctx.lineTo(sx, cy + 168);
      },
      p.foilMuted,
      1.3,
      0.78,
      0.7,
      0,
      0.72,
    );
    fillBoth(b, (ctx) => traceDiamond(ctx, sx, cy, 8, 20), p.foil, 0.95, 0.9);
  }
}

/* ---------- 4. IVORY ATELIER (象牙高定) ---------- */
function paintIvoryAtelier(b: DualBrush, cx: number, cy: number): void {
  const { ed, w, h } = b;
  const p = ed.palette;

  // Blind-debossed Parisian passe-partout gallery mat
  fillBoth(
    b,
    (ctx) => {
      ctx.fillRect(62, 62, w - 124, h - 124);
    },
    p.stockDeep,
    0,
    0.15,
  );
  fillBoth(
    b,
    (ctx) => {
      ctx.fillRect(80, 80, w - 160, h - 160);
    },
    p.stock,
    0,
    0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.strokeRect(80, 80, w - 160, h - 160);
    },
    p.foil,
    2,
    0.88,
    0.92,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.strokeRect(92, 92, w - 184, h - 184);
    },
    p.plateBg,
    1.2,
    0.3,
    0.7,
    0,
    0.72,
  );

  // Subtle architectural drafting lines in linen tone
  withInnerFieldClip(b, () => {
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(cx, 92);
        ctx.lineTo(cx, h - 325);
        ctx.moveTo(92, cy);
        ctx.lineTo(w - 92, cy);
      },
      p.stockPattern,
      1.1,
      0.2,
      0.3,
      0,
      0.55,
    );
  });

  // Haute-couture L-bracket registration marks & corner brass pips
  withFourCorners(b, (ctx, isMask) => {
    ctx.strokeStyle = isMask ? maskColor(0.92, 0.9, 0) : p.foil;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(106, 152);
    ctx.lineTo(106, 106);
    ctx.lineTo(152, 106);
    ctx.stroke();

    ctx.fillStyle = isMask ? maskColor(0.4, 0.8, 0) : p.plateBg;
    traceDiamond(ctx, 120, 120, 5.5, 5.5);
    ctx.fill();
  });

  // Oval Parisian Ex-Libris Heraldic Crest
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 198, 250, 0, 0, Math.PI * 2);
    },
    p.foil,
    3,
    0.95,
    0.94,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 184, 236, 0, 0, Math.PI * 2);
    },
    p.plateBg,
    1.5,
    0.35,
    0.75,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 170, 222, 0, 0, Math.PI * 2);
    },
    p.foil,
    1.2,
    0.85,
    0.8,
    0,
    0.9,
    [3, 8],
  );

  // Fine botanical-compass sunburst rays inside oval
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const major = i % 3 === 0;
    const r0 = major ? 76 : 108;
    const r1 = 152;
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0 * 0.84, cy + Math.sin(a) * r0 * 1.08);
        ctx.lineTo(cx + Math.cos(a) * r1 * 0.84, cy + Math.sin(a) * r1 * 1.08);
      },
      major ? p.foil : p.foilMuted,
      major ? 1.8 : 1.0,
      major ? 0.9 : 0.4,
      0.78,
    );
  }

  // Deep Navy & Wax-Crimson Central Seal
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    },
    p.plateBg,
    0.2,
    0.45,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    },
    p.foil,
    3.2,
    0.98,
    0.96,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 60, 0, Math.PI * 2);
    },
    p.foilBright,
    1.4,
    0.92,
    0.85,
  );
  fillBoth(b, (ctx) => traceStar4(ctx, cx, cy, 46, 0.2), p.foilBright, 0.98, 0.98, 0.2);
  fillBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 13, 13), p.gem, 0.55, 0.9, 0.45);
}

/* ---------- 5. CELADON JADE (翠玉镂窗) ---------- */
function paintCeladonJade(b: DualBrush, cx: number, cy: number): void {
  const { ed, w, h } = b;
  const p = ed.palette;

  withInnerFieldClip(b, () => {
    // Suzhou Kumiko / Cloisonné diamond lattice
    const step = 58;
    for (let d = -h; d < w + h; d += step) {
      strokeBoth(
        b,
        (ctx) => {
          ctx.beginPath();
          ctx.moveTo(d, 48);
          ctx.lineTo(d + h * 0.72, 48 + h);
          ctx.moveTo(d + h * 0.72, 48);
          ctx.lineTo(d, 48 + h);
        },
        p.foilMuted,
        1.2,
        0.38,
        0.35,
        0,
        0.24,
      );
    }
  });

  // Soaring Pointed Lancet Arch framing the jade field with generous header crown room
  const traceLancet = (ctx: CanvasRenderingContext2D, inset: number) => {
    const l = inset;
    const r = w - inset;
    const springY = 232;
    const topY = 64 + (inset - 62);
    const botY = h - 64 - (inset - 62) * 0.5;
    ctx.beginPath();
    ctx.moveTo(l, botY);
    ctx.lineTo(l, springY);
    ctx.quadraticCurveTo(l, topY + 26, cx, topY);
    ctx.quadraticCurveTo(r, topY + 26, r, springY);
    ctx.lineTo(r, botY);
    ctx.closePath();
  };
  strokeBoth(b, (ctx) => traceLancet(ctx, 62), p.foil, 3.2, 0.96, 0.92);
  strokeBoth(b, (ctx) => traceLancet(ctx, 76), p.foilMuted, 1.5, 0.72, 0.65);

  // Faceted jade diamond corner studs
  withFourCorners(b, (ctx, isMask) => {
    ctx.fillStyle = isMask ? maskColor(0.95, 0.9, 0) : p.foil;
    traceDiamond(ctx, 94, 94, 16, 16);
    ctx.fill();
    ctx.fillStyle = isMask ? maskColor(0.45, 0.85, 0.5) : p.gem;
    traceDiamond(ctx, 94, 94, 7, 7);
    ctx.fill();
  });

  // Central Cloisonné 12-Petal Lotus Mandala
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 222, 0, Math.PI * 2);
    },
    p.stockDeep,
    0,
    0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 222, 0, Math.PI * 2);
    },
    p.foil,
    3.2,
    0.98,
    0.94,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 206, 0, Math.PI * 2);
    },
    p.foilMuted,
    1.5,
    0.72,
    0.66,
  );

  // Outer 12 lotus petals + inner 12 offset celadon enamel petals
  for (const [count, outerR, innerR, rotOff, fillCol, holo] of [
    [12, 198, 62, 0, p.stockPattern, 0.3],
    [12, 148, 44, Math.PI / 12, p.stock, 0.45],
  ] as Array<[number, number, number, number, string, number]>) {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + rotOff;
      const drawLotus = (ctx: CanvasRenderingContext2D) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(0, -innerR);
        ctx.quadraticCurveTo(32, -(innerR + outerR) * 0.52, 0, -outerR);
        ctx.quadraticCurveTo(-32, -(innerR + outerR) * 0.52, 0, -innerR);
        ctx.closePath();
        ctx.restore();
      };
      fillBoth(b, drawLotus, fillCol, 0.14, 0.4, holo);
      strokeBoth(b, drawLotus, p.foil, 2.2, 0.96, 0.94);
    }
  }

  // Central Jade & Cinnabar Cloisonné Jewel
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    },
    p.stockDeep,
    0,
    0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    },
    p.foilBright,
    3,
    1,
    0.96,
  );
  fillBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 24, 24), p.foilMuted, 0.72, 0.85, 0.65);
  fillBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 11, 11), p.gem, 0.65, 0.9, 0.55);
}

/* ---------- 6. AMETHYST CATHEDRAL (暮紫尖塔) ---------- */
function paintAmethystCathedral(b: DualBrush, cx: number, cy: number): void {
  const { ed, w, h } = b;
  const p = ed.palette;

  withInnerFieldClip(b, () => {
    // Nested faceted diamond cathedral web
    for (const [rx, ry, alpha] of [
      [340, 480, 0.28],
      [284, 404, 0.36],
      [228, 326, 0.44],
    ] as Array<[number, number, number]>) {
      strokeBoth(
        b,
        (ctx) => traceDiamond(ctx, cx, cy, rx, ry),
        p.foilMuted,
        1.5,
        0.65,
        0.55,
        0.2,
        alpha,
      );
    }
  });

  // Flanking Platinum Cathedral Colonnettes
  for (const rx of [74, 88, w - 88, w - 74]) {
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(rx, 86);
        ctx.lineTo(rx, h - 86);
      },
      p.foil,
      rx === 74 || rx === w - 74 ? 2.4 : 1.2,
      0.9,
      0.84,
      0.15,
      0.82,
    );
  }

  // Pointed Gothic corner finials
  withFourCorners(b, (ctx, isMask) => {
    ctx.strokeStyle = isMask ? maskColor(0.92, 0.88, 0.2) : p.foil;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(64, 152);
    ctx.lineTo(64, 64);
    ctx.lineTo(152, 64);
    ctx.stroke();

    ctx.fillStyle = isMask ? maskColor(1, 0.96, 0.35) : p.foilBright;
    traceStar4(ctx, 108, 108, 18, 0.16);
    ctx.fill();
  });

  // 16-Petal Gothic Stained-Glass Rose Window with Pointed Lancet Tracery
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 228, 0, Math.PI * 2);
    },
    p.stockDeep,
    0,
    0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 228, 0, Math.PI * 2);
    },
    p.foil,
    3.4,
    0.98,
    0.95,
    0.2,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 212, 0, Math.PI * 2);
    },
    p.foilMuted,
    1.5,
    0.78,
    0.7,
    0.2,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 134, 0, Math.PI * 2);
    },
    p.foil,
    2,
    0.92,
    0.88,
  );

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const isAlt = i % 2 === 0;
    // Pointed Gothic stained-glass lancet petal spanning r=60..204
    const drawLancetPetal = (ctx: CanvasRenderingContext2D) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -60);
      ctx.lineTo(13, -124);
      ctx.quadraticCurveTo(22, -168, 0, -204);
      ctx.quadraticCurveTo(-22, -168, -13, -124);
      ctx.closePath();
      ctx.restore();
    };
    fillBoth(b, drawLancetPetal, isAlt ? p.stockPattern : p.stock, 0.28, 0.52, isAlt ? 0.42 : 0.18);
    strokeBoth(b, drawLancetPetal, p.foil, 1.8, 0.94, 0.9);

    // Faceted rose-quartz / lavender stained-glass diamond pane in outer tracery
    const drawGlassPane = (ctx: CanvasRenderingContext2D) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      traceDiamond(ctx, 0, -164, 9.5, 22);
      ctx.restore();
    };
    fillBoth(b, drawGlassPane, isAlt ? p.gem : p.foilMuted, 0.55, 0.85, isAlt ? 0.8 : 0.45);
    strokeBoth(b, drawGlassPane, p.foilBright, 1.2, 0.96, 0.92);
  }

  // Pointed Cathedral Ogee Pinnacles crowning north & south of the rose window
  for (const dir of [-1, 1]) {
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(cx - 122, cy + dir * 204);
        ctx.quadraticCurveTo(cx - 38, cy + dir * 228, cx, cy + dir * 268);
        ctx.quadraticCurveTo(cx + 38, cy + dir * 228, cx + 122, cy + dir * 204);
      },
      p.foil,
      2.2,
      0.95,
      0.9,
      0.2,
    );
    fillBoth(b, (ctx) => traceStar4(ctx, cx, cy + dir * 268, 12, 0.18), p.foilBright, 1, 0.96, 0.4);
  }

  // Platinum Diamond Star Heart
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    },
    p.stock,
    0,
    0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    },
    p.foilBright,
    3,
    1,
    0.98,
    0.3,
  );
  fillBoth(b, (ctx) => traceStar4(ctx, cx, cy, 42, 0.16), p.foilBright, 1, 1, 0.4);
  fillBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 11, 11), p.gem, 0.6, 0.9, 0.7);
}

/* ---------- 7. SOLARIS ART DECO (琥珀曜金) ---------- */
function paintSolarisDeco(b: DualBrush, cx: number, cy: number): void {
  const { ed, w, h } = b;
  const p = ed.palette;

  withInnerFieldClip(b, () => {
    // 32 Alternating Art Deco Sunburst Rays
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const major = i % 2 === 0;
      if (major) {
        const halfSpread = Math.PI / 64;
        fillBoth(
          b,
          (ctx) => {
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(a - halfSpread) * 460, cy + Math.sin(a - halfSpread) * 460);
            ctx.lineTo(cx + Math.cos(a + halfSpread) * 460, cy + Math.sin(a + halfSpread) * 460);
            ctx.closePath();
          },
          p.stockPattern,
          0.26,
          0.3,
          0,
          0.42,
        );
      }
      strokeBoth(
        b,
        (ctx) => {
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 140, cy + Math.sin(a) * 140);
          ctx.lineTo(cx + Math.cos(a) * (major ? 440 : 340), cy + Math.sin(a) * (major ? 440 : 340));
        },
        major ? p.foil : p.foilMuted,
        major ? 2.0 : 1.2,
        major ? 0.88 : 0.55,
        0.75,
        0,
        major ? 0.75 : 0.45,
      );
    }

    // Art Deco Side Chevron Columns
    for (const side of [-1, 1]) {
      const xBase = side < 0 ? 70 : w - 70;
      for (let y = 190; y < h - 310; y += 34) {
        strokeBoth(
          b,
          (ctx) => {
            ctx.beginPath();
            ctx.moveTo(xBase, y);
            ctx.lineTo(xBase + side * 20, y + 17);
            ctx.lineTo(xBase, y + 34);
          },
          p.foil,
          1.8,
          0.85,
          0.78,
          0,
          0.65,
        );
      }
    }
  });

  // Stepped Ziggurat Art Deco Corner Pilasters
  withFourCorners(b, (ctx, isMask) => {
    ctx.strokeStyle = isMask ? maskColor(0.96, 0.92, 0) : p.foil;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(56, 174);
    ctx.lineTo(78, 174);
    ctx.lineTo(78, 120);
    ctx.lineTo(120, 120);
    ctx.lineTo(120, 78);
    ctx.lineTo(174, 78);
    ctx.lineTo(174, 56);
    ctx.stroke();

    ctx.fillStyle = isMask ? maskColor(0.98, 0.95, 0) : p.foilBright;
    ctx.fillRect(62, 62, 34, 34);
    ctx.fillStyle = isMask ? maskColor(0, 0, 0) : p.stockDeep;
    ctx.fillRect(71, 71, 16, 16);
  });

  // Terraced Octagonal Deco Sunburst Medallion
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 192, 0, Math.PI * 2);
    },
    p.stockDeep,
    0,
    0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 192, 0, Math.PI * 2);
    },
    p.foil,
    3.6,
    1,
    0.96,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 174, 0, Math.PI * 2);
    },
    p.foilMuted,
    1.6,
    0.85,
    0.8,
  );

  // 16-Ray Golden Sunburst Star inside medallion
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const longRay = i % 2 === 0;
    const rOuter = longRay ? 166 : 122;
    const halfW = longRay ? 13 : 9;
    const drawRay = (ctx: CanvasRenderingContext2D) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -rOuter);
      ctx.lineTo(halfW, -44);
      ctx.lineTo(-halfW, -44);
      ctx.closePath();
      ctx.restore();
    };
    fillBoth(b, drawRay, longRay ? p.foil : p.foilMuted, 0.96, 0.92, longRay ? 0.2 : 0);
  }

  // Sun-Core Coral & Gold Seal
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    },
    p.stockDeep,
    0,
    0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    },
    p.foilBright,
    3.2,
    1,
    0.98,
  );
  fillBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 26, 26), p.gem, 0.55, 0.9, 0.4);
  fillBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 12, 12), p.foilBright, 1, 1, 0.2);
}

/* ---------- 8. SAKURA PORCELAIN (樱瓷霞染) ---------- */
function paintSakuraPorcelain(b: DualBrush, cx: number, cy: number): void {
  const { ed, w, h } = b;
  const p = ed.palette;

  withInnerFieldClip(b, () => {
    // Shippo-tsunagi (七宝繋ぎ) interlocking Edo porcelain circles
    const r = 46;
    for (let y = 48; y <= h; y += r) {
      for (let x = 48; x <= w; x += r) {
        strokeBoth(
          b,
          (ctx) => {
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
          },
          p.foilMuted,
          1.1,
          0.32,
          0.26,
          0,
          0.22,
        );
      }
    }
  });

  // Graceful Wide Tea-House Dome Arch Frame with clean top typography clearance
  const traceDome = (ctx: CanvasRenderingContext2D, inset: number) => {
    const l = inset;
    const r = w - inset;
    const springY = 214;
    const topY = 64 + (inset - 64);
    const botY = h - 64 - (inset - 64) * 0.5;
    ctx.beginPath();
    ctx.moveTo(l, botY);
    ctx.lineTo(l, springY);
    ctx.bezierCurveTo(l, topY + 24, l + 110, topY, cx, topY);
    ctx.bezierCurveTo(r - 110, topY, r, topY + 24, r, springY);
    ctx.lineTo(r, botY);
    ctx.closePath();
  };
  strokeBoth(b, (ctx) => traceDome(ctx, 64), p.foil, 3.2, 0.96, 0.92);
  strokeBoth(b, (ctx) => traceDome(ctx, 78), p.foilMuted, 1.4, 0.72, 0.65);

  // Corner 5-petal rose-gold sakura blossoms
  const drawMiniSakura = (ctx: CanvasRenderingContext2D, sx: number, sy: number, size: number) => {
    ctx.save();
    ctx.translate(sx, sy);
    for (let i = 0; i < 5; i++) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.25);
      ctx.quadraticCurveTo(size * 0.45, -size * 0.75, size * 0.14, -size);
      ctx.lineTo(0, -size * 0.82);
      ctx.lineTo(-size * 0.14, -size);
      ctx.quadraticCurveTo(-size * 0.45, -size * 0.75, 0, -size * 0.25);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };
  withFourCorners(b, (ctx, isMask) => {
    ctx.fillStyle = isMask ? maskColor(0.95, 0.92, 0.2) : p.foil;
    drawMiniSakura(ctx, 102, 102, 22);
    ctx.fillStyle = isMask ? maskColor(1, 0.98, 0.4) : p.gemLight;
    ctx.beginPath();
    ctx.arc(102, 102, 4.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Central Blooming Sakura Porcelain Medallion
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 214, 0, Math.PI * 2);
    },
    p.stockDeep,
    0,
    0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 214, 0, Math.PI * 2);
    },
    p.foil,
    3.2,
    0.96,
    0.94,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 198, 0, Math.PI * 2);
    },
    p.foilMuted,
    1.5,
    0.72,
    0.68,
    0,
    1,
    [4, 8],
  );

  // 5 Large Notched Sakura Petals with Rose-Gold Embossed Veins
  for (let i = 0; i < 5; i++) {
    const ang = (i * Math.PI * 2) / 5;
    const drawPetal = (ctx: CanvasRenderingContext2D) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.bezierCurveTo(64, -74, 82, -158, 22, -180);
      ctx.lineTo(0, -148);
      ctx.lineTo(-22, -180);
      ctx.bezierCurveTo(-82, -158, -64, -74, 0, -34);
      ctx.closePath();
      ctx.restore();
    };
    fillBoth(b, drawPetal, p.stock, 0.16, 0.45, 0.25);
    strokeBoth(b, drawPetal, p.foil, 2.8, 0.98, 0.95);

    // Delicate rose-gold petal stamens & inner arch
    strokeBoth(
      b,
      (ctx) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(0, -48);
        ctx.lineTo(0, -132);
        ctx.moveTo(0, -56);
        ctx.lineTo(20, -112);
        ctx.moveTo(0, -56);
        ctx.lineTo(-20, -112);
        ctx.restore();
      },
      p.foilBright,
      1.4,
      0.92,
      0.86,
    );
  }

  // Porcelain Pearl Center
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    },
    p.stockDeep,
    0,
    0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    },
    p.foilBright,
    2.8,
    1,
    0.96,
  );
  fillBoth(b, (ctx) => traceStar4(ctx, cx, cy, 22, 0.25), p.gem, 0.96, 0.98, 0.45);
}

/* ============================================================================
 * PART 1B: 4 COLLECTOR RARE MASTERPIECES (珍藏稀有版)
 * ========================================================================== */

/* ---------- 9. [RARE I] ECLIPSE ORRERY (日蚀星仪 · 珍藏限定) ---------- */
function paintRareEclipseOrrery(b: DualBrush, cx: number, cy: number): void {
  const { ed, w, h } = b;
  const p = ed.palette;

  withInnerFieldClip(b, () => {
    // Deep horological background: subtle concentric compass arcs & meridian lines
    for (const r of [310, 355, 405, 460]) {
      strokeBoth(
        b,
        (ctx) => {
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
        },
        p.stockPattern,
        1.2,
        0.24,
        0.22,
        0,
        0.75,
      );
    }
    // 12 radial zodiacal meridian hairlines
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      strokeBoth(
        b,
        (ctx) => {
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 265, cy + Math.sin(a) * 265);
          ctx.lineTo(cx + Math.cos(a) * 480, cy + Math.sin(a) * 480);
        },
        p.foilMuted,
        1.1,
        0.4,
        0.35,
        0,
        0.32,
      );
    }
  });

  // Grand-Complication Watchmaker Corner Bezels with Horological Screw Studs
  withFourCorners(b, (ctx, isMask) => {
    ctx.strokeStyle = isMask ? maskColor(0.98, 0.96, 0.25) : p.foil;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(52, 192);
    ctx.lineTo(52, 108);
    ctx.arc(52, 52, 56, Math.PI * 0.5, 0, true);
    ctx.lineTo(192, 52);
    ctx.stroke();

    // Horological bezel screw stud
    ctx.fillStyle = isMask ? maskColor(1, 0.98, 0.4) : p.foilBright;
    ctx.beginPath();
    ctx.arc(78, 78, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isMask ? maskColor(0, 0, 0) : p.stock;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(71, 71);
    ctx.lineTo(85, 85);
    ctx.stroke();

    // Fine quarter-dial ticks inside corner arc
    ctx.strokeStyle = isMask ? maskColor(0.85, 0.8, 0.2) : p.foilMuted;
    ctx.lineWidth = 1.4;
    for (let i = 1; i <= 5; i++) {
      const a = (i / 6) * (Math.PI * 0.5);
      ctx.beginPath();
      ctx.moveTo(52 + Math.cos(a) * 66, 52 + Math.sin(a) * 66);
      ctx.lineTo(52 + Math.cos(a) * 76, 52 + Math.sin(a) * 76);
      ctx.stroke();
    }
  });

  // Outer Astronomical Chapter Ring (r = 272..242) with 144 fine ticks & 12 golden lozenges
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 272, 0, Math.PI * 2);
    },
    p.stockDeep,
    0,
    0,
  );
  for (const [r, lw, col] of [
    [272, 3.2, p.foil],
    [264, 1.2, p.foilMuted],
    [234, 2.2, p.foil],
    [186, 2.0, p.foil],
  ] as Array<[number, number, string]>) {
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
      },
      col,
      lw,
      0.98,
      0.95,
      0.28,
    );
  }

  for (let i = 0; i < 144; i++) {
    const a = (i / 144) * Math.PI * 2;
    const isHour = i % 12 === 0;
    const isSub = i % 3 === 0;
    const r0 = isHour ? 236 : isSub ? 248 : 254;
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * 263, cy + Math.sin(a) * 263);
      },
      isHour ? p.foilBright : p.foil,
      isHour ? 2.4 : 1.1,
      0.95,
      0.9,
      isHour ? 0.35 : 0,
    );
  }

  // Intricate Mathematical Hypotrochoid Guilloché Wave behind the Eclipse
  const g1 = hypotrochoidPoints(cx, cy, 174, 14.5, 42, 420, 1);
  strokeBoth(b, (ctx) => tracePoints(ctx, g1, true), p.foilMuted, 1.4, 0.85, 0.92, 0.3);
  const g2 = hypotrochoidPoints(cx, cy, 160, 20, 34, 360, 1);
  strokeBoth(b, (ctx) => tracePoints(ctx, g2, true), p.foil, 1.5, 0.95, 0.96, 0.45);

  // 8-Phase Lunar Ring orbiting at r = 210 (New -> Crescent -> Quarter -> Gibbous -> Full)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI * 0.5;
    const mx = cx + Math.cos(a) * 210;
    const my = cy + Math.sin(a) * 210;
    const mr = 16;

    // Dark obsidian disc base
    fillBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
      },
      p.stockDeep,
      0,
      0,
    );

    // Phase illumination (0=new, 4=full, 1..3 waxing, 5..7 waning)
    if (i === 4) {
      fillBoth(
        b,
        (ctx) => {
          ctx.beginPath();
          ctx.arc(mx, my, mr - 2, 0, Math.PI * 2);
        },
        p.foilBright,
        1,
        1,
        0.9,
      );
    } else if (i !== 0) {
      const litLeft = i > 4;
      fillBoth(
        b,
        (ctx) => {
          ctx.save();
          ctx.beginPath();
          ctx.arc(mx, my, mr - 2, 0, Math.PI * 2);
          ctx.clip();
          ctx.beginPath();
          ctx.arc(mx, my, mr - 2, litLeft ? Math.PI * 0.5 : -Math.PI * 0.5, litLeft ? Math.PI * 1.5 : Math.PI * 0.5);
          ctx.fill();
          ctx.restore();
        },
        p.foil,
        0.95,
        0.92,
        0.8,
      );
      if (i === 1 || i === 7) {
        // Thin crescent cutout
        fillBoth(
          b,
          (ctx) => {
            ctx.beginPath();
            ctx.ellipse(mx, my, mr * 0.55, mr - 2, 0, 0, Math.PI * 2);
          },
          p.stockDeep,
          0,
          0,
        );
      } else if (i === 3 || i === 5) {
        // Gibbous swell
        fillBoth(
          b,
          (ctx) => {
            ctx.beginPath();
            ctx.ellipse(mx, my, mr * 0.5, mr - 2, 0, 0, Math.PI * 2);
          },
          p.foil,
          0.95,
          0.92,
          0.8,
        );
      }
    }

    // Precision gold bezel around each lunar disc
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
      },
      p.foil,
      2.0,
      0.98,
      0.95,
      0.4,
    );
  }

  // Blazing 24-Ray Asymmetric Solar Corona Flare (Blue channel = optical corona diffraction!)
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    const isCard = i % 6 === 0;
    const len = isCard ? 168 : isMajor ? 136 : 106;
    const baseHalf = isCard ? 12 : isMajor ? 8 : 5;
    const traceRay = (ctx: CanvasRenderingContext2D) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.lineTo(baseHalf, -58);
      ctx.lineTo(-baseHalf, -58);
      ctx.closePath();
      ctx.restore();
    };
    fillBoth(b, traceRay, isCard ? p.foilBright : p.foil, 1, 0.98, isCard ? 0.95 : 0.72);
  }

  // Total Solar Eclipse Black Disc + Blazing Diamond Ring Prominence
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    },
    p.foilBright,
    1,
    1,
    1,
  );
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx + 4, cy + 4, 67, 0, Math.PI * 2);
    },
    p.stockDeep,
    0,
    0,
  );
  // Subtle crimson solar prominence arc & diamond ring flash at upper-left limb
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 71, Math.PI * 1.05, Math.PI * 1.48);
    },
    p.gem,
    3.4,
    0.9,
    0.95,
    0.95,
  );
  fillBoth(b, (ctx) => traceStar4(ctx, cx - 50, cy - 50, 28, 0.16), p.foilBright, 1, 1, 1);

  void w;
  void h;
}

/* ---------- 10. [RARE II] IMPERIAL PHOENIX (金凤御玺 · 秘稀典藏) ---------- */
function paintRareImperialPhoenix(b: DualBrush, cx: number, cy: number): void {
  const { ed, w, h } = b;
  const p = ed.palette;

  withInnerFieldClip(b, () => {
    // Imperial vertical silk brocade micro-striping
    for (let x = 56; x < w - 56; x += 14) {
      strokeBoth(
        b,
        (ctx) => {
          ctx.beginPath();
          ctx.moveTo(x, 56);
          ctx.lineTo(x, h - 56);
        },
        p.stockPattern,
        1.1,
        0.16,
        0.18,
        0,
        0.42,
      );
    }
  });

  // Perfectly Centered Perimeter Palace Meander Fretwork (回纹) Border
  const drawMeanderUnit = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number) => {
    ctx.beginPath();
    ctx.moveTo(x, y + s);
    ctx.lineTo(x, y);
    ctx.lineTo(x + s * 0.85, y);
    ctx.lineTo(x + s * 0.85, y + s * 0.72);
    ctx.lineTo(x + s * 0.28, y + s * 0.72);
    ctx.lineTo(x + s * 0.28, y + s * 0.32);
    ctx.lineTo(x + s * 0.56, y + s * 0.32);
    ctx.stroke();
  };
  const pad = 54;
  const hSpan = w - (pad + 48) * 2;
  const hCount = 22;
  const hStep = hSpan / hCount;
  for (let i = 0; i < hCount; i++) {
    const x = pad + 48 + i * hStep;
    strokeBoth(b, (ctx) => drawMeanderUnit(ctx, x, pad, hStep - 2.5), p.foil, 1.7, 0.94, 0.9, 0.15);
    strokeBoth(b, (ctx) => drawMeanderUnit(ctx, x, h - pad - (hStep - 2.5), hStep - 2.5), p.foil, 1.7, 0.94, 0.9, 0.15);
  }
  const vSpan = h - (pad + 48) * 2;
  const vCount = 34;
  const vStep = vSpan / vCount;
  for (let i = 0; i < vCount; i++) {
    const y = pad + 48 + i * vStep;
    strokeBoth(b, (ctx) => drawMeanderUnit(ctx, pad, y, vStep - 2.5), p.foil, 1.7, 0.94, 0.9, 0.15);
    strokeBoth(b, (ctx) => drawMeanderUnit(ctx, w - pad - (vStep - 2.5), y, vStep - 2.5), p.foil, 1.7, 0.94, 0.9, 0.15);
  }

  // Ornate Corner Ruyi Cloud Medallions with Turquoise Cloisonné Cabochons
  withFourCorners(b, (ctx, isMask) => {
    ctx.fillStyle = isMask ? maskColor(0, 0, 0) : p.stockDeep;
    ctx.fillRect(50, 50, 48, 48);
    ctx.strokeStyle = isMask ? maskColor(0.98, 0.96, 0.2) : p.foil;
    ctx.lineWidth = 2.6;
    ctx.strokeRect(52, 52, 44, 44);

    // Ruyi cloud trefoil scroll
    ctx.fillStyle = isMask ? maskColor(0.75, 0.92, 0.95) : p.gem;
    ctx.beginPath();
    ctx.arc(74, 74, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isMask ? maskColor(1, 0.98, 0.2) : p.foilBright;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = isMask ? maskColor(1, 1, 0.95) : p.gemLight;
    traceDiamond(ctx, 74, 74, 5, 5);
    ctx.fill();
  });

  // Inner Imperial Palace Frame
  strokeBoth(b, (ctx) => ctx.strokeRect(84, 84, w - 168, h - 168), p.foil, 2.2, 0.96, 0.92);

  // Monumental Symmetrical Twin-Wing Cloisonné Phoenix Mandala
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 248, 0, Math.PI * 2);
    },
    p.stockDeep,
    0,
    0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 248, 0, Math.PI * 2);
    },
    p.foil,
    3.6,
    1,
    0.96,
    0.25,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 232, 0, Math.PI * 2);
    },
    p.foilMuted,
    1.5,
    0.85,
    0.8,
  );

  // 16 Sweeping Cloisonné Phoenix Plumes with Kingfisher-Turquoise (*Tian-tsui*) Eye Inlays
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const isPrimary = i % 2 === 0;
    const tipR = isPrimary ? 222 : 186;
    const drawPlume = (ctx: CanvasRenderingContext2D) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.bezierCurveTo(38, -96, 42, -(tipR - 24), 0, -tipR);
      ctx.bezierCurveTo(-42, -(tipR - 24), -38, -96, 0, -48);
      ctx.closePath();
      ctx.restore();
    };
    fillBoth(b, drawPlume, isPrimary ? p.stock : p.stockDeep, 0.16, 0.55, isPrimary ? 0.18 : 0);
    strokeBoth(b, drawPlume, p.foil, isPrimary ? 2.6 : 1.8, 0.98, 0.95);

    // Inner turquoise cloisonné feather eye (Blue channel = 1.0 for shimmering Tian-tsui iridescence!)
    if (isPrimary) {
      const drawEye = (ctx: CanvasRenderingContext2D) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(0, -152, 13, 28, 0, 0, Math.PI * 2);
        ctx.restore();
      };
      fillBoth(b, drawEye, p.gem, 0.55, 0.95, 1.0);
      strokeBoth(b, drawEye, p.foilBright, 2.0, 1, 0.98);
      fillBoth(
        b,
        (ctx) => {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          traceDiamond(ctx, 0, -158, 5, 10);
          ctx.restore();
        },
        p.gemLight,
        0.9,
        1,
        1.0,
      );
    } else {
      // Gold-wire feather rachis vein
      strokeBoth(
        b,
        (ctx) => {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(0, -64);
          ctx.lineTo(0, -162);
          ctx.restore();
        },
        p.foilBright,
        1.5,
        0.96,
        0.9,
      );
    }
  }

  // Delicate Gold-Wire Imperial Cloud-Scroll Brackets & Turquoise Diamonds flanking the mandala
  for (const side of [-1, 1]) {
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(cx + side * 260, cy - 122);
        ctx.bezierCurveTo(cx + side * 292, cy - 86, cx + side * 292, cy - 26, cx + side * 268, cy);
        ctx.bezierCurveTo(cx + side * 292, cy + 26, cx + side * 292, cy + 86, cx + side * 260, cy + 122);
      },
      p.foil,
      2.2,
      0.98,
      0.95,
      0.25,
    );
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(cx + side * 274, cy - 84);
        ctx.quadraticCurveTo(cx + side * 294, cy, cx + side * 274, cy + 84);
      },
      p.foilMuted,
      1.3,
      0.85,
      0.8,
    );
    fillBoth(b, (ctx) => traceDiamond(ctx, cx + side * 278, cy, 8, 16), p.gem, 0.65, 0.95, 1.0);
    strokeBoth(b, (ctx) => traceDiamond(ctx, cx + side * 278, cy, 8, 16), p.foilBright, 1.4, 1, 0.96);
  }

  // Imperial Pearl & Phoenix Seal Centerpiece
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    },
    p.stockDeep,
    0,
    0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    },
    p.foilBright,
    3.6,
    1,
    1,
    0.35,
  );
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    },
    p.gem,
    0.6,
    0.92,
    1.0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    },
    p.foil,
    2.2,
    1,
    0.96,
  );
  fillBoth(b, (ctx) => traceStar4(ctx, cx, cy, 30, 0.2), p.foilBright, 1, 1, 0.85);
}

/* ---------- 11. [RARE III] PRISM SERAPH (白金棱镜 · 曜世珍稀) ---------- */
function paintRarePrismSeraph(b: DualBrush, cx: number, cy: number): void {
  const { ed, w, h } = b;
  const p = ed.palette;

  withInnerFieldClip(b, () => {
    // Luminous Mother-of-Pearl Faceted Diamond Mosaic Tessellation
    const cellW = 76;
    const cellH = 104;
    for (let row = -1; row < 12; row++) {
      for (let col = -1; col < 12; col++) {
        const ox = col * cellW + (row % 2 === 0 ? 0 : cellW * 0.5);
        const oy = row * cellH;
        const facetTone = (row + col) % 3;
        // Left pearl facet
        fillBoth(
          b,
          (ctx) => {
            ctx.beginPath();
            ctx.moveTo(ox, oy - cellH * 0.5);
            ctx.lineTo(ox + cellW * 0.5, oy);
            ctx.lineTo(ox, oy + cellH * 0.5);
            ctx.closePath();
          },
          facetTone === 0 ? p.foilBright : facetTone === 1 ? p.stock : p.stockDeep,
          0.26,
          0.36 + facetTone * 0.14,
          0.55 + facetTone * 0.16,
        );
        // Right pearl facet
        fillBoth(
          b,
          (ctx) => {
            ctx.beginPath();
            ctx.moveTo(ox, oy - cellH * 0.5);
            ctx.lineTo(ox - cellW * 0.5, oy);
            ctx.lineTo(ox, oy + cellH * 0.5);
            ctx.closePath();
          },
          facetTone === 2 ? p.foilBright : facetTone === 0 ? p.stockDeep : p.stockPattern,
          0.22,
          0.24 + facetTone * 0.12,
          0.42 + facetTone * 0.18,
          0.65,
        );
        // Fine gilded lead-crystal facet seams
        strokeBoth(
          b,
          (ctx) => traceDiamond(ctx, ox, oy, cellW * 0.5, cellH * 0.5),
          p.foil,
          1.1,
          0.72,
          0.65,
          0.35,
          0.45,
        );
      }
    }
  });

  // Sapphire & Gold Baroque Crystal Corner Clasps
  withFourCorners(b, (ctx, isMask) => {
    // Faceted sapphire-enamel corner shield
    ctx.fillStyle = isMask ? maskColor(0.35, 0.8, 0.7) : p.plateBg;
    ctx.beginPath();
    ctx.moveTo(52, 52);
    ctx.lineTo(156, 52);
    ctx.lineTo(132, 76);
    ctx.lineTo(76, 132);
    ctx.lineTo(52, 156);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isMask ? maskColor(1, 0.96, 0.4) : p.foil;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Diamond marquise inset
    ctx.fillStyle = isMask ? maskColor(0.95, 1, 1) : p.gem;
    traceDiamond(ctx, 84, 84, 16, 16);
    ctx.fill();
    ctx.fillStyle = isMask ? maskColor(1, 1, 1) : p.gemLight;
    traceStar4(ctx, 84, 84, 12, 0.2);
    ctx.fill();
  });

  // Pointed Crystal Arch Double Frame
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.roundRect(62, 62, w - 124, h - 124, 18);
    },
    p.plateBg,
    2.4,
    0.45,
    0.85,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.roundRect(70, 70, w - 140, h - 140, 14);
    },
    p.foil,
    2.2,
    0.96,
    0.92,
    0.4,
  );

  // Monumental 12-Pointed Faceted Seraphim Starburst with Sapphire Enamel Ring
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 232, 0, Math.PI * 2);
    },
    p.plateBg,
    0.25,
    0.5,
    0.45,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 232, 0, Math.PI * 2);
    },
    p.foil,
    4.0,
    1,
    0.98,
    0.5,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 212, 0, Math.PI * 2);
    },
    p.gem,
    1.8,
    0.85,
    0.85,
    0.95,
    0.9,
    [4, 8],
  );

  // 12 Faceted Crystal Star Rays (Alternating Mother-of-Pearl & Ice-Diamond halves!)
  for (let i = 0; i < 12; i++) {
    const ang = (i * Math.PI) / 6;
    const isCard = i % 3 === 0;
    const tipR = isCard ? 222 : 176;
    const sideR = isCard ? 38 : 26;
    const aL = ang - Math.PI / 12;
    const aR = ang + Math.PI / 12;
    const tx = cx + Math.sin(ang) * tipR;
    const ty = cy - Math.cos(ang) * tipR;
    const lx = cx + Math.sin(aL) * sideR;
    const ly = cy - Math.cos(aL) * sideR;
    const rx = cx + Math.sin(aR) * sideR;
    const ry = cy - Math.cos(aR) * sideR;

    // Bright nacre right facet
    fillBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tx, ty);
        ctx.lineTo(rx, ry);
        ctx.closePath();
      },
      p.foilBright,
      0.95,
      1,
      1.0,
    );
    // Ice-cyan left facet
    fillBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tx, ty);
        ctx.lineTo(lx, ly);
        ctx.closePath();
      },
      isCard ? p.gem : p.stockDeep,
      0.78,
      0.85,
      0.95,
    );
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tx, ty);
        ctx.lineTo(rx, ry);
        ctx.moveTo(tx, ty);
        ctx.lineTo(lx, ly);
      },
      p.foil,
      1.8,
      1,
      0.96,
      0.4,
    );
  }

  // Central Brilliant-Cut Prism Jewel
  fillBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 56, 72), p.plateBg, 0.35, 0.7, 0.6);
  strokeBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 56, 72), p.foil, 3.6, 1, 1, 0.5);
  fillBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 38, 50), p.gem, 0.85, 1, 1);
  fillBoth(b, (ctx) => traceDiamond(ctx, cx, cy, 20, 28), p.foilBright, 1, 1, 1);
}

/* ---------- 12. [RARE IV] ASTRAL SOVEREIGN (星穹神谕 · 神话绝版) ---------- */
function paintRareAstralSovereign(b: DualBrush, cx: number, cy: number): void {
  const { ed, w, h } = b;
  const p = ed.palette;

  withInnerFieldClip(b, () => {
    // Deep Cosmos Fine-Line Sinusoidal Guilloché Wave Bands in upper & lower spandrels
    for (let wave = 0; wave < 9; wave++) {
      const yBaseTop = 80 + wave * 14;
      const yBaseBot = h - 220 + wave * 14;
      const drawSinBand = (yBase: number) => (ctx: CanvasRenderingContext2D) => {
        ctx.beginPath();
        for (let x = 48; x <= w - 48; x += 10) {
          const y = yBase + Math.sin((x / w) * Math.PI * 6 + wave * 0.55) * 14;
          if (x === 48) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      };
      strokeBoth(b, drawSinBand(yBaseTop), p.stockPattern, 1.1, 0.36, 0.32, 0.35, 0.65);
      strokeBoth(b, drawSinBand(yBaseBot), p.stockPattern, 1.1, 0.36, 0.32, 0.35, 0.55);
    }

    // Cosmic Star-Chart Constellation Nodes & Chords flanking the medallion
    const nodes: Array<[number, number]> = [
      [112, 232], [156, 294], [104, 384], [142, 474], [96, 572], [154, 650],
      [w - 112, 232], [w - 156, 294], [w - 104, 384], [w - 142, 474], [w - 96, 572], [w - 154, 650],
    ];
    for (let side = 0; side < 2; side++) {
      const off = side * 6;
      strokeBoth(
        b,
        (ctx) => {
          ctx.beginPath();
          for (let i = 0; i < 5; i++) {
            ctx.moveTo(nodes[off + i][0], nodes[off + i][1]);
            ctx.lineTo(nodes[off + i + 1][0], nodes[off + i + 1][1]);
          }
        },
        p.foilMuted,
        1.2,
        0.65,
        0.55,
        0.65,
        0.55,
      );
      for (let i = 0; i < 6; i++) {
        const [nx, ny] = nodes[off + i];
        fillBoth(b, (ctx) => traceStar4(ctx, nx, ny, i % 2 === 0 ? 9 : 6, 0.2), p.gemLight, 1, 0.95, 1);
      }
    }
  });

  // Ornate Astrolabe Compass-Quadrant Corners with Aurora Prism Gems
  withFourCorners(b, (ctx, isMask) => {
    ctx.strokeStyle = isMask ? maskColor(0.98, 0.95, 0.45) : p.foil;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(52, 204);
    ctx.lineTo(52, 124);
    ctx.quadraticCurveTo(124, 120, 124, 52);
    ctx.lineTo(204, 52);
    ctx.stroke();

    ctx.strokeStyle = isMask ? maskColor(0.75, 0.72, 0.85) : p.foilMuted;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(52, 52, 92, 0, Math.PI * 0.5);
    ctx.stroke();

    ctx.fillStyle = isMask ? maskColor(0.85, 0.96, 1) : p.gem;
    traceDiamond(ctx, 84, 84, 15, 15);
    ctx.fill();
    ctx.fillStyle = isMask ? maskColor(1, 1, 1) : p.foilBright;
    traceStar4(ctx, 84, 84, 11, 0.18);
    ctx.fill();
  });

  // Outer 24-Node Celestial Sovereign Ring (poised cleanly below top series label)
  const aCy = cy + 16;
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, aCy, 240, 0, Math.PI * 2);
    },
    p.stockDeep,
    0,
    0,
  );
  for (const [r, lw, col, holo] of [
    [240, 3.2, p.foil, 0.45],
    [226, 1.3, p.gemLight, 0.85],
    [202, 2.4, p.foil, 0.4],
    [118, 1.9, p.foilMuted, 0.7],
  ] as Array<[number, number, string, number]>) {
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.arc(cx, aCy, r, 0, Math.PI * 2);
      },
      col,
      lw,
      0.98,
      0.94,
      holo,
    );
  }

  // 24 Engraved Celestial Nodes around the outer ring
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const nx = cx + Math.cos(a) * 214;
    const ny = aCy + Math.sin(a) * 214;
    const major = i % 2 === 0;
    fillBoth(
      b,
      (ctx) => {
        if (major) traceStar4(ctx, nx, ny, 8.8, 0.2);
        else {
          ctx.beginPath();
          ctx.arc(nx, ny, 3.0, 0, Math.PI * 2);
        }
      },
      major ? p.foilBright : p.gemLight,
      1,
      0.96,
      0.95,
    );
  }

  // 12-Vertex Interlocking Sacred Dodecagram (4 rotated equilateral triangles + sacred chords!)
  for (let t = 0; t < 4; t++) {
    const baseAng = (t * Math.PI) / 6 - Math.PI * 0.5;
    const traceTri = (ctx: CanvasRenderingContext2D, rad: number) => {
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = baseAng + (k * Math.PI * 2) / 3;
        const px = cx + Math.cos(a) * rad;
        const py = aCy + Math.sin(a) * rad;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    strokeBoth(
      b,
      (ctx) => traceTri(ctx, 198),
      t % 2 === 0 ? p.foil : p.gemLight,
      t % 2 === 0 ? 2.5 : 1.6,
      0.98,
      0.96,
      t % 2 === 0 ? 0.55 : 0.95,
    );
    strokeBoth(
      b,
      (ctx) => traceTri(ctx, 152),
      t % 2 === 0 ? p.gem : p.foilBright,
      1.25,
      0.86,
      0.86,
      0.9,
    );
  }

  // Twin Tilted Orbital Ellipses with Aurora Glow
  for (const ang of [0.58, -0.58]) {
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.ellipse(cx, aCy, 224, 88, ang, 0, Math.PI * 2);
      },
      p.foil,
      1.5,
      0.92,
      0.88,
      0.7,
      0.85,
    );
  }

  // Central Astral Sovereign Core (Layered Star-Gold + Aurora Violet + Cyan Diamond)
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, aCy, 64, 0, Math.PI * 2);
    },
    p.stockDeep,
    0,
    0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, aCy, 64, 0, Math.PI * 2);
    },
    p.foilBright,
    3.2,
    1,
    1,
    0.75,
  );
  fillBoth(b, (ctx) => traceStar4(ctx, cx, aCy, 54, 0.16), p.foil, 1, 1, 0.8);
  fillBoth(
    b,
    (ctx) => {
      ctx.save();
      ctx.translate(cx, aCy);
      ctx.rotate(Math.PI / 4);
      traceStar4(ctx, 0, 0, 39, 0.22);
      ctx.restore();
    },
    p.gem,
    0.85,
    0.96,
    1.0,
  );
  fillBoth(b, (ctx) => traceDiamond(ctx, cx, aCy, 14, 14), p.gemLight, 1, 1, 1);

  // North Polar Crescent Finial poised cleanly at y = 198 (generous breathing room below top header!)
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, aCy - 266, 17, 0, Math.PI * 2);
    },
    p.foilBright,
    1,
    0.98,
    0.85,
  );
  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.arc(cx, aCy - 273, 14.5, 0, Math.PI * 2);
    },
    p.stock,
    0,
    0,
  );
  fillBoth(b, (ctx) => traceStar4(ctx, cx, aCy - 274, 8.5, 0.22), p.gemLight, 1, 1, 1);
}

/** Paint Museum-Grade Typography, Series Header & Collector Hallmark on 3D Backplate */
function paintCollectorTypography(b: DualBrush, card: ParallaxCardItem, pending?: Map<string, string>): void {
  const { a, m, ed, w } = b;
  const p = ed.palette;
  const cx = w * 0.5;
  const isRare = ed.tier === 'collector-rare';

  // Top Header: Series Label (or Rare Edition Crest Pill + Series)
  a.save();
  m.save();
  a.textAlign = 'center';
  m.textAlign = 'center';

  // Top decorative hairline rule framing the series title
  const topY = 122;
  const drawTextBoth = (
    text: string,
    x: number,
    y: number,
    maxW: number,
    font: string,
    color: string,
    foil: number,
    relief: number,
    holo = 0,
  ) => {
    a.font = font;
    a.fillStyle = color;
    a.fillText(text, x, y, maxW);
    if (pending && document.fonts?.status === 'loading' && !document.fonts.check(font, text)) {
      pending.set(font, (pending.get(font) ?? '') + text);
    }
    if (foil > 0.01 || relief > 0.01 || holo > 0.01) {
      m.font = font;
      m.fillStyle = maskColor(foil, relief, holo);
      m.fillText(text, x, y, maxW);
    }
  };

  if (isRare && ed.rareBadge && ed.rareCode) {
    // Prestigious Rare Edition Top Cartouche Pill
    const pillW = 312;
    const pillH = 38;
    const px = cx - pillW * 0.5;
    const py = 86;
    fillBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.roundRect(px, py, pillW, pillH, 19);
      },
      p.plateBg,
      0.15,
      0.3,
    );
    strokeBoth(
      b,
      (ctx) => {
        ctx.beginPath();
        ctx.roundRect(px, py, pillW, pillH, 19);
      },
      p.foil,
      2.2,
      1,
      0.95,
      0.55,
    );
    drawTextBoth(
      `${ed.rareBadge}  ·  ${ed.labelCn}  ·  ${ed.rareCode}`,
      cx,
      py + 26,
      pillW - 28,
      '700 18px "Shadowbox Sans", "Noto Sans SC", "PingFang SC", sans-serif',
      p.foilBright,
      0.96,
      0.92,
      0.4,
    );
    drawTextBoth(
      card.series.toUpperCase(),
      cx,
      154,
      w - 220,
      '700 19px "Shadowbox Mono", ui-monospace, Menlo, monospace',
      p.stockInk,
      0.72,
      0.78,
    );
  } else {
    drawTextBoth(
      card.series.toUpperCase(),
      cx,
      topY,
      w - 220,
      '700 21px "Shadowbox Mono", ui-monospace, Menlo, monospace',
      p.stockInk,
      0.82,
      0.8,
    );
  }

  // Lower Museum Nameplate Plaque (guaranteed crisp contrast on both dark & light stocks!)
  const plaqueX = 104;
  const plaqueY = 738;
  const plaqueW = w - 208;
  const plaqueH = 216;

  fillBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.roundRect(plaqueX, plaqueY, plaqueW, plaqueH, 18);
    },
    p.plateBg,
    0.05,
    0.18,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.roundRect(plaqueX, plaqueY, plaqueW, plaqueH, 18);
    },
    p.foil,
    isRare ? 2.8 : 2.0,
    0.96,
    0.92,
    isRare ? 0.45 : 0,
  );
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.roundRect(plaqueX + 8, plaqueY + 8, plaqueW - 16, plaqueH - 16, 12);
    },
    p.foilMuted,
    1.0,
    0.65,
    0.58,
    0,
    0.68,
  );

  // Small cardinal diamond pip anchored on top edge of nameplate
  fillBoth(b, (ctx) => traceDiamond(ctx, cx, plaqueY, 10, 10), p.foilBright, 1, 0.98, isRare ? 0.7 : 0.2);

  // Card Chinese / Display Title
  const cleanTitle = card.title.split(' · ')[0]?.trim() || card.title;
  drawTextBoth(
    cleanTitle,
    cx,
    plaqueY + 70,
    plaqueW - 52,
    '650 43px "Shadowbox Display", "Noto Serif SC", "Songti SC", Georgia, serif',
    p.plateInk,
    0.42,
    0.72,
  );

  // Subtitle / English line
  const subLine = card.subtitle || card.title.split(' · ')[1]?.trim() || ed.labelEn;
  drawTextBoth(
    subLine,
    cx,
    plaqueY + 112,
    plaqueW - 56,
    '500 21px "Shadowbox Sans", "Noto Sans SC", "PingFang SC", sans-serif',
    p.plateSub,
    0.62,
    0.65,
  );

  // Engraved metallic divider rule
  strokeBoth(
    b,
    (ctx) => {
      ctx.beginPath();
      ctx.moveTo(plaqueX + 44, plaqueY + 140);
      ctx.lineTo(plaqueX + plaqueW - 44, plaqueY + 140);
    },
    p.foil,
    1.8,
    0.95,
    0.9,
  );

  // Edition metadata footer line
  const footerMeta = `NO.${String(card.number).padStart(2, '0')}  ·  ${card.rarity}  ·  ${card.code}`;
  drawTextBoth(
    footerMeta,
    cx,
    plaqueY + 180,
    plaqueW - 52,
    '600 22px "Shadowbox Mono", ui-monospace, Menlo, monospace',
    p.plateSub,
    0.86,
    0.82,
  );

  // Crisp edition hallmark cleanly inside the lower inner frame (never touches borders!)
  drawTextBoth(
    isRare ? `SHADOWBOX VAULT · ${ed.labelEn.toUpperCase()}` : `SHADOWBOX · ${ed.labelEn.toUpperCase()}`,
    cx,
    981,
    w - 220,
    '700 14.5px "Shadowbox Mono", ui-monospace, Menlo, monospace',
    p.stockInk,
    0.76,
    0.75,
  );

  a.restore();
  m.restore();
}

/**
 * Synchronously paints the 768×1075 Collector Back Albedo + Foil/Relief/Optical Mask canvases
 * for a given card and resolved CardBackEdition.
 */
export function paintCollectorBackCanvases(
  albedoCanvas: HTMLCanvasElement,
  maskCanvas: HTMLCanvasElement,
  card: ParallaxCardItem,
  edition: CardBackEdition,
  pending?: Map<string, string>,
): void {
  albedoCanvas.width = CANVAS_W;
  albedoCanvas.height = CANVAS_H;
  maskCanvas.width = CANVAS_W;
  maskCanvas.height = CANVAS_H;

  const a = albedoCanvas.getContext('2d')!;
  const m = maskCanvas.getContext('2d')!;
  const brush: DualBrush = { a, m, ed: edition, w: CANVAS_W, h: CANVAS_H };

  paintBaseBorder(brush);

  const cx = CANVAS_W * 0.5;
  const cy = 448;

  switch (edition.id) {
    case 'celestial-astrolabe':
      paintCelestialAstrolabe(brush, cx, cy);
      break;
    case 'kyoto-urushi':
      paintKyotoUrushi(brush, cx, cy);
      break;
    case 'velvet-crimson':
      paintVelvetCrimson(brush, cx, cy);
      break;
    case 'ivory-atelier':
      paintIvoryAtelier(brush, cx, cy);
      break;
    case 'celadon-jade':
      paintCeladonJade(brush, cx, cy);
      break;
    case 'amethyst-cathedral':
      paintAmethystCathedral(brush, cx, cy);
      break;
    case 'solaris-deco':
      paintSolarisDeco(brush, cx, cy);
      break;
    case 'sakura-porcelain':
      paintSakuraPorcelain(brush, cx, cy);
      break;
    case 'rare-eclipse-orrery':
      paintRareEclipseOrrery(brush, cx, cy);
      break;
    case 'rare-imperial-phoenix':
      paintRareImperialPhoenix(brush, cx, cy);
      break;
    case 'rare-prism-seraph':
      paintRarePrismSeraph(brush, cx, cy);
      break;
    case 'rare-astral-sovereign':
      paintRareAstralSovereign(brush, cx, cy);
      break;
  }

  paintCollectorTypography(brush, card, pending);
}

/**
 * Builds a complete WebGL texture pair (`albedoTex` + `maskTex`) for a card's collector back.
 */
export function createCollectorBackTexturePair(
  card: ParallaxCardItem,
  editionOverride?: CardBackEdition,
  pending?: Map<string, string>,
): CollectorBackTexturePair {
  const edition = editionOverride ?? resolveDefaultCardBack(card);
  const albedoCanvas = document.createElement('canvas');
  const maskCanvas = document.createElement('canvas');
  paintCollectorBackCanvases(albedoCanvas, maskCanvas, card, edition, pending);

  const albedoTex = new THREE.CanvasTexture(albedoCanvas);
  albedoTex.colorSpace = THREE.NoColorSpace;
  albedoTex.anisotropy = 8;
  albedoTex.needsUpdate = true;

  const maskTex = new THREE.CanvasTexture(maskCanvas);
  maskTex.colorSpace = THREE.NoColorSpace;
  maskTex.anisotropy = 8;
  maskTex.needsUpdate = true;

  return {
    albedoTex,
    maskTex,
    edition,
    dispose: () => {
      albedoTex.dispose();
      maskTex.dispose();
    },
  };
}

/* ============================================================================
 * PART 2: PURE-VECTOR FLAT-INK SVG GENERATOR (360 × 504) FOR 2D SURFACES
 *   Used by Exhibition flip, PackDraw unrevealed cards, MatchRoom boards,
 *   and miniature swatches in Craft Atelier / SingleCardStage / PrintAlbum.
 * ========================================================================== */

const svgUrlCache = new Map<CardBackId, string>();

function buildSvgBody(ed: CardBackEdition): string {
  const p = ed.palette;
  const cx = SVG_W / 2;
  const cy = SVG_H / 2;
  const baseFrame = `
    <rect width="360" height="504" fill="${p.stock}"/>
    <rect x="14" y="14" width="332" height="476" rx="14" fill="${p.stockDeep}" stroke="${p.foil}" stroke-width="2.2"/>
    <rect x="21" y="21" width="318" height="462" rx="10" fill="${p.stock}" stroke="${p.foilBright}" stroke-width="0.9" opacity="0.85"/>
  `;

  let art = '';
  switch (ed.id) {
    case 'celestial-astrolabe': {
      let ticks = '';
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const major = i % 9 === 0;
        const r0 = major ? 110 : 118;
        ticks += `<line x1="${fmt(cx + Math.cos(a) * r0)}" y1="${fmt(cy + Math.sin(a) * r0)}" x2="${fmt(cx + Math.cos(a) * 126)}" y2="${fmt(cy + Math.sin(a) * 126)}" stroke="${major ? p.foilBright : p.foil}" stroke-width="${major ? 1.5 : 0.8}"/>`;
      }
      let compass = '';
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const isCard = i % 2 === 0;
        const tipR = isCard ? 92 : 68;
        const sideR = isCard ? 14 : 10;
        const tx = cx + Math.sin(ang) * tipR;
        const ty = cy - Math.cos(ang) * tipR;
        const lx = cx + Math.sin(ang - Math.PI / 8) * sideR;
        const ly = cy - Math.cos(ang - Math.PI / 8) * sideR;
        const rx = cx + Math.sin(ang + Math.PI / 8) * sideR;
        const ry = cy - Math.cos(ang + Math.PI / 8) * sideR;
        compass += `<path d="M${cx} ${cy}L${fmt(tx)} ${fmt(ty)}L${fmt(rx)} ${fmt(ry)}Z" fill="${isCard ? p.foil : p.foilMuted}"/>`;
        compass += `<path d="M${cx} ${cy}L${fmt(tx)} ${fmt(ty)}L${fmt(lx)} ${fmt(ly)}Z" fill="${p.stock}" stroke="${p.foilBright}" stroke-width="0.7"/>`;
      }
      const corner = `<path d="M24 114V68Q68 64 68 24H122" stroke="${p.foil}" stroke-width="1.5" fill="none"/><path d="${star4PathSvg(42, 42, 11)}" fill="${p.foilBright}"/>`;
      art = `
        <g opacity="0.72" stroke="${p.foil}" fill="none" stroke-width="1">
          <ellipse cx="${cx}" cy="${cy}" rx="98" ry="168" transform="rotate(30 ${cx} ${cy})"/>
          <ellipse cx="${cx}" cy="${cy}" rx="98" ry="168" transform="rotate(-30 ${cx} ${cy})"/>
        </g>
        <g>${corner}<g transform="translate(360 0) scale(-1 1)">${corner}</g><g transform="translate(0 504) scale(1 -1)">${corner}</g><g transform="translate(360 504) scale(-1 -1)">${corner}</g></g>
        <circle cx="${cx}" cy="${cy}" r="126" fill="none" stroke="${p.foil}" stroke-width="1.8"/>
        <circle cx="${cx}" cy="${cy}" r="96" fill="${p.stockDeep}" stroke="${p.foil}" stroke-width="1.5"/>
        ${ticks}${compass}
        <circle cx="${cx}" cy="${cy}" r="22" fill="${p.stockDeep}" stroke="${p.foilBright}" stroke-width="1.8"/>
        <path d="${star4PathSvg(cx, cy, 16)}" fill="${p.gemLight}"/>
      `;
      break;
    }

    case 'kyoto-urushi': {
      let waves = '';
      for (let r = 0; r < 11; r++) {
        const y = 52 + r * 44;
        const off = r % 2 === 0 ? 0 : 40;
        for (let c = 0; c <= 5; c++) {
          const x = c * 80 + off - 20;
          waves += `<path d="M${x - 36} ${y}A36 36 0 0 1 ${x + 36} ${y}Z" fill="${p.stock}"/>`;
          waves += `<path d="M${x - 35} ${y}A35 35 0 0 1 ${x + 35} ${y}M${x - 25} ${y}A25 25 0 0 1 ${x + 25} ${y}M${x - 15} ${y}A15 15 0 0 1 ${x + 15} ${y}" stroke="${p.foilMuted}" stroke-width="0.9" opacity="0.34" fill="none"/>`;
        }
      }
      const octPts: Array<[number, number]> = [];
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        octPts.push([cx + Math.cos(a) * 124, cy + Math.sin(a) * 124]);
      }
      let petals = '';
      for (let i = 0; i < 16; i++) {
        const deg = (i * 360) / 16;
        petals += `<path d="M-6 -24Q-11 -68 0 -90Q11 -68 6 -24Z" transform="translate(${cx} ${cy}) rotate(${deg})" fill="${i % 2 ? p.stockDeep : p.stock}" stroke="${p.foil}" stroke-width="1.3"/>`;
      }
      const corner = `<path d="M26 88V44H44V26H88" stroke="${p.foil}" stroke-width="1.8" fill="none"/><rect x="29" y="29" width="11" height="11" fill="${p.foil}"/><circle cx="34.5" cy="34.5" r="2.8" fill="${p.gem}"/>`;
      art = `
        <clipPath id="ku-c"><rect x="22" y="22" width="316" height="460" rx="9"/></clipPath>
        <g clip-path="url(#ku-c)">${waves}</g>
        <g>${corner}<g transform="translate(360 0) scale(-1 1)">${corner}</g><g transform="translate(0 504) scale(1 -1)">${corner}</g><g transform="translate(360 504) scale(-1 -1)">${corner}</g></g>
        <path d="${pointsToSvgPath(octPts)}" fill="${p.stockDeep}" stroke="${p.foil}" stroke-width="2"/>
        <circle cx="${cx}" cy="${cy}" r="102" fill="none" stroke="${p.foilMuted}" stroke-width="1.1"/>
        ${petals}
        <circle cx="${cx}" cy="${cy}" r="27" fill="${p.gem}" stroke="${p.foilBright}" stroke-width="2"/>
        <path d="${star4PathSvg(cx, cy, 12)}" fill="${p.foilBright}"/>
      `;
      break;
    }

    case 'velvet-crimson': {
      let lattice = '';
      for (let d = -480; d < 560; d += 34) {
        lattice += `<line x1="${d}" y1="22" x2="${d + 460}" y2="482" stroke="${p.stockPattern}" stroke-width="0.9" opacity="0.52"/>`;
        lattice += `<line x1="${d + 460}" y1="22" x2="${d}" y2="482" stroke="${p.stockPattern}" stroke-width="0.9" opacity="0.52"/>`;
      }
      const g1 = pointsToSvgPath(hypotrochoidPoints(cx, cy, 74, 6.166, 23, 280, 1));
      const g2 = pointsToSvgPath(hypotrochoidPoints(cx, cy, 56, 7, 19, 220, 1));
      const corner = `<path d="M32 32Q54 30 64 42Q48 48 44 64Q30 54 32 32Z" fill="${p.foil}"/>`;
      art = `
        <clipPath id="vc-c"><rect x="22" y="22" width="316" height="460" rx="9"/></clipPath>
        <g clip-path="url(#vc-c)">${lattice}</g>
        <path d="M58 28H302L332 58V446L302 476H58L28 446V58Z" fill="none" stroke="${p.foil}" stroke-width="1.8"/>
        <path d="M64 36H296L324 64V440L296 468H64L36 440V64Z" fill="none" stroke="${p.foilMuted}" stroke-width="0.9"/>
        <g>${corner}<g transform="translate(360 0) scale(-1 1)">${corner}</g><g transform="translate(0 504) scale(1 -1)">${corner}</g><g transform="translate(360 504) scale(-1 -1)">${corner}</g></g>
        <path d="${diamondSvg(cx, cy, 112, 150)}" fill="${p.stockDeep}" stroke="${p.foil}" stroke-width="2"/>
        <path d="${diamondSvg(cx, cy, 102, 138)}" fill="none" stroke="${p.foilBright}" stroke-width="0.9"/>
        <path d="${g1}" fill="none" stroke="${p.foilMuted}" stroke-width="0.85" opacity="0.88"/>
        <path d="${g2}" fill="none" stroke="${p.foil}" stroke-width="1.15"/>
        <path d="${diamondSvg(cx, cy, 28, 38)}" fill="${p.stock}" stroke="${p.foilBright}" stroke-width="1.8"/>
        <path d="${diamondSvg(cx, cy, 15, 22)}" fill="${p.gem}"/>
        <path d="${star4PathSvg(cx, cy, 10)}" fill="${p.gemLight}"/>
        <path d="${diamondSvg(cx, 82, 9, 15)}" fill="${p.foil}"/>
        <path d="${diamondSvg(cx, 422, 9, 15)}" fill="${p.foil}"/>
      `;
      break;
    }

    case 'ivory-atelier': {
      let rays = '';
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        rays += `<line x1="${fmt(cx + Math.cos(a) * 40)}" y1="${fmt(cy + Math.sin(a) * 52)}" x2="${fmt(cx + Math.cos(a) * 76)}" y2="${fmt(cy + Math.sin(a) * 98)}" stroke="${i % 2 ? p.foilMuted : p.foil}" stroke-width="${i % 2 ? 0.7 : 1.1}"/>`;
      }
      const corner = `<path d="M52 76V52H76" stroke="${p.foil}" stroke-width="1.6" fill="none"/><path d="${diamondSvg(60, 60, 3.5, 3.5)}" fill="${p.plateBg}"/>`;
      art = `
        <rect x="30" y="30" width="300" height="444" fill="${p.stockDeep}"/>
        <rect x="42" y="42" width="276" height="420" fill="${p.stock}" stroke="${p.foil}" stroke-width="1.4"/>
        <rect x="48" y="48" width="264" height="408" fill="none" stroke="${p.plateBg}" stroke-width="0.8" opacity="0.72"/>
        <line x1="${cx}" y1="48" x2="${cx}" y2="456" stroke="${p.stockPattern}" stroke-width="0.8"/>
        <line x1="48" y1="${cy}" x2="312" y2="${cy}" stroke="${p.stockPattern}" stroke-width="0.8"/>
        <g>${corner}<g transform="translate(360 0) scale(-1 1)">${corner}</g><g transform="translate(0 504) scale(1 -1)">${corner}</g><g transform="translate(360 504) scale(-1 -1)">${corner}</g></g>
        <ellipse cx="${cx}" cy="${cy}" rx="98" ry="128" fill="${p.stock}" stroke="${p.foil}" stroke-width="1.8"/>
        <ellipse cx="${cx}" cy="${cy}" rx="90" ry="120" fill="none" stroke="${p.plateBg}" stroke-width="1"/>
        <ellipse cx="${cx}" cy="${cy}" rx="82" ry="112" fill="none" stroke="${p.foil}" stroke-width="0.8" stroke-dasharray="2 5"/>
        ${rays}
        <circle cx="${cx}" cy="${cy}" r="38" fill="${p.plateBg}" stroke="${p.foil}" stroke-width="2"/>
        <path d="${star4PathSvg(cx, cy, 24)}" fill="${p.foilBright}"/>
        <path d="${diamondSvg(cx, cy, 7, 7)}" fill="${p.gem}"/>
      `;
      break;
    }

    case 'celadon-jade': {
      let trellis = '';
      for (let d = -400; d < 540; d += 38) {
        trellis += `<line x1="${d}" y1="22" x2="${d + 330}" y2="482" stroke="${p.foilMuted}" stroke-width="0.8" opacity="0.25"/>`;
        trellis += `<line x1="${d + 330}" y1="22" x2="${d}" y2="482" stroke="${p.foilMuted}" stroke-width="0.8" opacity="0.25"/>`;
      }
      let lotus = '';
      for (let i = 0; i < 12; i++) {
        const deg = i * 30;
        lotus += `<path d="M0 -30Q18 -64 0 -100Q-18 -64 0 -30Z" transform="translate(${cx} ${cy}) rotate(${deg})" fill="${p.stockPattern}" stroke="${p.foil}" stroke-width="1.2"/>`;
        lotus += `<path d="M0 -22Q14 -48 0 -74Q-14 -48 0 -22Z" transform="translate(${cx} ${cy}) rotate(${deg + 15})" fill="${p.stock}" stroke="${p.foil}" stroke-width="1.1"/>`;
      }
      const corner = `<path d="${diamondSvg(48, 48, 9, 9)}" fill="${p.foil}"/><path d="${diamondSvg(48, 48, 4, 4)}" fill="${p.gem}"/>`;
      art = `
        <clipPath id="cj-c"><rect x="22" y="22" width="316" height="460" rx="9"/></clipPath>
        <g clip-path="url(#cj-c)">${trellis}</g>
        <path d="M32 468V216Q32 96 180 38Q328 96 328 216V468Z" fill="none" stroke="${p.foil}" stroke-width="1.8"/>
        <path d="M40 460V220Q40 106 180 50Q320 106 320 220V460Z" fill="none" stroke="${p.foilMuted}" stroke-width="0.9"/>
        <g>${corner}<g transform="translate(360 0) scale(-1 1)">${corner}</g><g transform="translate(0 504) scale(1 -1)">${corner}</g><g transform="translate(360 504) scale(-1 -1)">${corner}</g></g>
        <circle cx="${cx}" cy="${cy}" r="112" fill="${p.stockDeep}" stroke="${p.foil}" stroke-width="2"/>
        ${lotus}
        <circle cx="${cx}" cy="${cy}" r="27" fill="${p.stockDeep}" stroke="${p.foilBright}" stroke-width="1.8"/>
        <path d="${diamondSvg(cx, cy, 13, 13)}" fill="${p.foilMuted}"/>
        <path d="${diamondSvg(cx, cy, 6, 6)}" fill="${p.gem}"/>
      `;
      break;
    }

    case 'amethyst-cathedral': {
      let petals = '';
      for (let i = 0; i < 16; i++) {
        const deg = (i * 360) / 16;
        const alt = i % 2 === 0;
        petals += `<path d="M0 -30L7 -62Q12 -85 0 -104Q-12 -85 -7 -62Z" transform="translate(${cx} ${cy}) rotate(${deg})" fill="${alt ? p.stockPattern : p.stock}" stroke="${p.foil}" stroke-width="1"/>`;
        petals += `<path d="${diamondSvg(0, -83, 5, 11)}" transform="translate(${cx} ${cy}) rotate(${deg})" fill="${alt ? p.gem : p.foilMuted}" stroke="${p.foilBright}" stroke-width="0.7"/>`;
      }
      const corner = `<path d="M32 76V32H76" stroke="${p.foil}" stroke-width="1.3" fill="none"/><path d="${star4PathSvg(54, 54, 9, 0.16)}" fill="${p.foilBright}"/>`;
      art = `
        <path d="${diamondSvg(cx, cy, 154, 220)}" fill="none" stroke="${p.foilMuted}" stroke-width="1" opacity="0.48"/>
        <path d="${diamondSvg(cx, cy, 126, 182)}" fill="none" stroke="${p.foilMuted}" stroke-width="0.9" opacity="0.56"/>
        <line x1="38" y1="42" x2="38" y2="462" stroke="${p.foil}" stroke-width="1.4" opacity="0.8"/>
        <line x1="46" y1="42" x2="46" y2="462" stroke="${p.foilMuted}" stroke-width="0.8" opacity="0.65"/>
        <line x1="322" y1="42" x2="322" y2="462" stroke="${p.foil}" stroke-width="1.4" opacity="0.8"/>
        <line x1="314" y1="42" x2="314" y2="462" stroke="${p.foilMuted}" stroke-width="0.8" opacity="0.65"/>
        <g>${corner}<g transform="translate(360 0) scale(-1 1)">${corner}</g><g transform="translate(0 504) scale(1 -1)">${corner}</g><g transform="translate(360 504) scale(-1 -1)">${corner}</g></g>
        <path d="M118 150Q160 136 180 112Q200 136 242 150M118 354Q160 368 180 392Q200 368 242 354" fill="none" stroke="${p.foil}" stroke-width="1.2"/>
        <circle cx="${cx}" cy="${cy}" r="114" fill="${p.stockDeep}" stroke="${p.foil}" stroke-width="2"/>
        <circle cx="${cx}" cy="${cy}" r="106" fill="none" stroke="${p.foilMuted}" stroke-width="0.9"/>
        ${petals}
        <circle cx="${cx}" cy="${cy}" r="28" fill="${p.stock}" stroke="${p.foilBright}" stroke-width="1.8"/>
        <path d="${star4PathSvg(cx, cy, 22, 0.16)}" fill="${p.foilBright}"/>
        <path d="${diamondSvg(cx, cy, 6, 6)}" fill="${p.gem}"/>
      `;
      break;
    }

    case 'solaris-deco': {
      let beams = '';
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        const major = i % 2 === 0;
        beams += `<line x1="${fmt(cx + Math.cos(a) * 68)}" y1="${fmt(cy + Math.sin(a) * 68)}" x2="${fmt(cx + Math.cos(a) * (major ? 225 : 175))}" y2="${fmt(cy + Math.sin(a) * (major ? 225 : 175))}" stroke="${major ? p.foil : p.foilMuted}" stroke-width="${major ? 1.2 : 0.7}" opacity="${major ? 0.72 : 0.45}"/>`;
      }
      let sun = '';
      for (let i = 0; i < 16; i++) {
        const deg = (i * 360) / 16;
        const longRay = i % 2 === 0;
        sun += `<path d="M0 ${longRay ? -86 : -62}L${longRay ? 7 : 5} -22L${longRay ? -7 : -5} -22Z" transform="translate(${cx} ${cy}) rotate(${deg})" fill="${longRay ? p.foil : p.foilMuted}"/>`;
      }
      const corner = `<path d="M28 90H42V62H62V42H90V28" stroke="${p.foil}" stroke-width="1.8" fill="none"/><rect x="32" y="32" width="18" height="18" fill="${p.foilBright}"/><rect x="37" y="37" width="8" height="8" fill="${p.stockDeep}"/>`;
      art = `
        <clipPath id="sd-c"><rect x="22" y="22" width="316" height="460" rx="9"/></clipPath>
        <g clip-path="url(#sd-c)">${beams}</g>
        <g>${corner}<g transform="translate(360 0) scale(-1 1)">${corner}</g><g transform="translate(0 504) scale(1 -1)">${corner}</g><g transform="translate(360 504) scale(-1 -1)">${corner}</g></g>
        <circle cx="${cx}" cy="${cy}" r="98" fill="${p.stockDeep}" stroke="${p.foil}" stroke-width="2.2"/>
        <circle cx="${cx}" cy="${cy}" r="90" fill="none" stroke="${p.foilMuted}" stroke-width="0.9"/>
        ${sun}
        <circle cx="${cx}" cy="${cy}" r="26" fill="${p.stockDeep}" stroke="${p.foilBright}" stroke-width="2"/>
        <path d="${diamondSvg(cx, cy, 13, 13)}" fill="${p.gem}"/>
        <path d="${diamondSvg(cx, cy, 6, 6)}" fill="${p.foilBright}"/>
      `;
      break;
    }

    case 'sakura-porcelain': {
      let shippo = '';
      for (let y = 24; y <= 480; y += 34) {
        for (let x = 24; x <= 336; x += 34) {
          shippo += `<circle cx="${x}" cy="${y}" r="34" fill="none" stroke="${p.foilMuted}" stroke-width="0.7" opacity="0.24"/>`;
        }
      }
      let petals = '';
      for (let i = 0; i < 5; i++) {
        const deg = i * 72;
        petals += `<path d="M0 -18C32 -38 42 -80 11 -92L0 -76L-11 -92C-42 -80 -32 -38 0 -18Z" transform="translate(${cx} ${cy}) rotate(${deg})" fill="${p.stock}" stroke="${p.foil}" stroke-width="1.6"/>`;
        petals += `<line x1="0" y1="-26" x2="0" y2="-66" transform="translate(${cx} ${cy}) rotate(${deg})" stroke="${p.foilBright}" stroke-width="0.9"/>`;
      }
      const corner = `<g transform="translate(52 52)">${[0, 72, 144, 216, 288]
        .map((d) => `<path d="M0 -3Q6 -10 2 -13L0 -10L-2 -13Q-6 -10 0 -3Z" transform="rotate(${d})" fill="${p.foil}"/>`)
        .join('')}<circle r="2.4" fill="${p.gemLight}"/></g>`;
      art = `
        <clipPath id="sp-c"><rect x="22" y="22" width="316" height="460" rx="9"/></clipPath>
        <g clip-path="url(#sp-c)">${shippo}</g>
        <path d="M32 466V180A148 148 0 0 1 328 180V466Z" fill="none" stroke="${p.foil}" stroke-width="1.8"/>
        <path d="M40 458V184A140 140 0 0 1 320 184V458Z" fill="none" stroke="${p.foilMuted}" stroke-width="0.9"/>
        <g>${corner}<g transform="translate(360 0) scale(-1 1)">${corner}</g><g transform="translate(0 504) scale(1 -1)">${corner}</g><g transform="translate(360 504) scale(-1 -1)">${corner}</g></g>
        <circle cx="${cx}" cy="${cy}" r="108" fill="${p.stockDeep}" stroke="${p.foil}" stroke-width="2"/>
        <circle cx="${cx}" cy="${cy}" r="100" fill="none" stroke="${p.foilMuted}" stroke-width="0.9" stroke-dasharray="2 5"/>
        ${petals}
        <circle cx="${cx}" cy="${cy}" r="20" fill="${p.stockDeep}" stroke="${p.foilBright}" stroke-width="1.6"/>
        <path d="${star4PathSvg(cx, cy, 12)}" fill="${p.gem}"/>
      `;
      break;
    }

    /* -------- 4 COLLECTOR RARE MASTERPIECES -------- */
    case 'rare-eclipse-orrery': {
      const g1 = pointsToSvgPath(hypotrochoidPoints(cx, cy, 88, 7.333, 21, 240, 1));
      let ticks = '';
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const hr = i % 6 === 0;
        const r0 = hr ? 118 : 126;
        ticks += `<line x1="${fmt(cx + Math.cos(a) * r0)}" y1="${fmt(cy + Math.sin(a) * r0)}" x2="${fmt(cx + Math.cos(a) * 134)}" y2="${fmt(cy + Math.sin(a) * 134)}" stroke="${hr ? p.foilBright : p.foil}" stroke-width="${hr ? 1.5 : 0.7}"/>`;
      }
      let moons = '';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI * 0.5;
        const mx = cx + Math.cos(a) * 105;
        const my = cy + Math.sin(a) * 105;
        moons += `<circle cx="${fmt(mx)}" cy="${fmt(my)}" r="8.5" fill="${i === 4 ? p.foilBright : p.stockDeep}" stroke="${p.foil}" stroke-width="1.2"/>`;
        if (i > 0 && i !== 4) {
          const left = i > 4;
          moons += `<path d="M${fmt(mx)} ${fmt(my - 7.5)}A7.5 7.5 0 0 ${left ? 0 : 1} ${fmt(mx)} ${fmt(my + 7.5)}Z" fill="${p.foil}"/>`;
        }
      }
      let corona = '';
      for (let i = 0; i < 24; i++) {
        const deg = i * 15;
        const isCard = i % 6 === 0;
        const isMaj = i % 3 === 0;
        const len = isCard ? 88 : isMaj ? 68 : 52;
        const hw = isCard ? 6 : isMaj ? 4 : 2.5;
        corona += `<path d="M0 ${-len}L${hw} -28L${-hw} -28Z" transform="translate(${cx} ${cy}) rotate(${deg})" fill="${isCard ? p.foilBright : p.foil}"/>`;
      }
      const corner = `<path d="M26 96V56A28 28 0 0 0 56 26H96" stroke="${p.foil}" stroke-width="1.6" fill="none"/><circle cx="38" cy="38" r="6" fill="${p.foilBright}"/><line x1="34" y1="34" x2="42" y2="42" stroke="${p.stock}" stroke-width="1.4"/>`;
      art = `
        <circle cx="${cx}" cy="${cy}" r="168" fill="none" stroke="${p.stockPattern}" stroke-width="0.9"/>
        <circle cx="${cx}" cy="${cy}" r="196" fill="none" stroke="${p.stockPattern}" stroke-width="0.9"/>
        <g>${corner}<g transform="translate(360 0) scale(-1 1)">${corner}</g><g transform="translate(0 504) scale(1 -1)">${corner}</g><g transform="translate(360 504) scale(-1 -1)">${corner}</g></g>
        <circle cx="${cx}" cy="${cy}" r="136" fill="${p.stockDeep}" stroke="${p.foil}" stroke-width="2"/>
        <circle cx="${cx}" cy="${cy}" r="118" fill="none" stroke="${p.foil}" stroke-width="1.2"/>
        <circle cx="${cx}" cy="${cy}" r="92" fill="none" stroke="${p.foilMuted}" stroke-width="1"/>
        <path d="${g1}" fill="none" stroke="${p.foilMuted}" stroke-width="0.9" opacity="0.88"/>
        ${ticks}${moons}${corona}
        <circle cx="${cx}" cy="${cy}" r="38" fill="${p.foilBright}"/>
        <circle cx="${cx + 2}" cy="${cy + 2}" r="34" fill="${p.stockDeep}"/>
        <path d="M${cx - 35} ${cy - 4}A35 35 0 0 1 ${cx - 4} ${cy - 35}" fill="none" stroke="${p.gem}" stroke-width="2.2"/>
        <path d="${star4PathSvg(cx - 25, cy - 25, 16, 0.16)}" fill="${p.foilBright}"/>
      `;
      break;
    }

    case 'rare-imperial-phoenix': {
      let stripes = '';
      for (let x = 32; x < 330; x += 9) {
        stripes += `<line x1="${x}" y1="26" x2="${x}" y2="478" stroke="${p.stockPattern}" stroke-width="0.8" opacity="0.45"/>`;
      }
      let fret = '';
      for (let i = 0; i < 16; i++) {
        const x = 52 + i * 16;
        fret += `<path d="M${x} 38V26H${x + 12}V35H${x + 4}V30H${x + 8}" stroke="${p.foil}" stroke-width="1.1" fill="none"/>`;
        fret += `<path d="M${x} 478V466H${x + 12}V475H${x + 4}V470H${x + 8}" stroke="${p.foil}" stroke-width="1.1" fill="none"/>`;
      }
      for (let i = 0; i < 25; i++) {
        const y = 52 + i * 16;
        fret += `<path d="M26 ${y + 12}V${y}H38V${y + 9}H30V${y + 4}H34" stroke="${p.foil}" stroke-width="1.1" fill="none"/>`;
        fret += `<path d="M322 ${y + 12}V${y}H334V${y + 9}H326V${y + 4}H330" stroke="${p.foil}" stroke-width="1.1" fill="none"/>`;
      }
      let plumes = '';
      for (let i = 0; i < 16; i++) {
        const deg = (i * 360) / 16;
        const pri = i % 2 === 0;
        const tip = pri ? 114 : 94;
        plumes += `<path d="M0 -24C20 -50 22 ${-(tip - 12)} 0 ${-tip}C-22 ${-(tip - 12)} -20 -50 0 -24Z" transform="translate(${cx} ${cy}) rotate(${deg})" fill="${pri ? p.stock : p.stockDeep}" stroke="${p.foil}" stroke-width="${pri ? 1.5 : 1}"/>`;
        if (pri) {
          plumes += `<ellipse cx="0" cy="-78" rx="6.5" ry="14" transform="translate(${cx} ${cy}) rotate(${deg})" fill="${p.gem}" stroke="${p.foilBright}" stroke-width="1.2"/>`;
        }
      }
      const corner = `<rect x="26" y="26" width="24" height="24" fill="${p.stockDeep}" stroke="${p.foil}" stroke-width="1.5"/><circle cx="38" cy="38" r="6.5" fill="${p.gem}" stroke="${p.foilBright}" stroke-width="1.2"/>`;
      art = `
        <clipPath id="ip-c"><rect x="22" y="22" width="316" height="460" rx="9"/></clipPath>
        <g clip-path="url(#ip-c)">${stripes}</g>
        ${fret}
        <rect x="44" y="44" width="272" height="416" fill="none" stroke="${p.foil}" stroke-width="1.4"/>
        <g>${corner}<g transform="translate(360 0) scale(-1 1)">${corner}</g><g transform="translate(0 504) scale(1 -1)">${corner}</g><g transform="translate(360 504) scale(-1 -1)">${corner}</g></g>
        <path d="M52 192C38 212 38 240 50 252C38 264 38 292 52 312M308 192C322 212 322 240 310 252C322 264 322 292 308 312" fill="none" stroke="${p.foil}" stroke-width="1.2"/>
        <circle cx="${cx}" cy="${cy}" r="126" fill="${p.stockDeep}" stroke="${p.foil}" stroke-width="2.2"/>
        <circle cx="${cx}" cy="${cy}" r="118" fill="none" stroke="${p.foilMuted}" stroke-width="0.9"/>
        ${plumes}
        <circle cx="${cx}" cy="${cy}" r="32" fill="${p.stockDeep}" stroke="${p.foilBright}" stroke-width="2"/>
        <circle cx="${cx}" cy="${cy}" r="22" fill="${p.gem}" stroke="${p.foil}" stroke-width="1.2"/>
        <path d="${star4PathSvg(cx, cy, 16, 0.2)}" fill="${p.foilBright}"/>
      `;
      break;
    }

    case 'rare-prism-seraph': {
      let mosaic = '';
      const cw = 44;
      const ch = 60;
      for (let r = -1; r < 10; r++) {
        for (let c = -1; c < 10; c++) {
          const ox = c * cw + (r % 2 === 0 ? 0 : cw * 0.5);
          const oy = r * ch;
          const t = (r + c) % 3;
          mosaic += `<path d="M${ox} ${oy - ch / 2}L${ox + cw / 2} ${oy}L${ox} ${oy + ch / 2}Z" fill="${t === 0 ? p.foilBright : t === 1 ? p.stock : p.stockDeep}"/>`;
          mosaic += `<path d="${diamondSvg(ox, oy, cw / 2, ch / 2)}" fill="none" stroke="${p.foil}" stroke-width="0.65" opacity="0.48"/>`;
        }
      }
      let rays = '';
      for (let i = 0; i < 12; i++) {
        const ang = (i * Math.PI) / 6;
        const isCard = i % 3 === 0;
        const tipR = isCard ? 114 : 90;
        const sideR = isCard ? 19 : 13;
        const tx = cx + Math.sin(ang) * tipR;
        const ty = cy - Math.cos(ang) * tipR;
        const lx = cx + Math.sin(ang - Math.PI / 12) * sideR;
        const ly = cy - Math.cos(ang - Math.PI / 12) * sideR;
        const rx = cx + Math.sin(ang + Math.PI / 12) * sideR;
        const ry = cy - Math.cos(ang + Math.PI / 12) * sideR;
        rays += `<path d="M${cx} ${cy}L${fmt(tx)} ${fmt(ty)}L${fmt(rx)} ${fmt(ry)}Z" fill="${p.foilBright}" stroke="${p.foil}" stroke-width="0.9"/>`;
        rays += `<path d="M${cx} ${cy}L${fmt(tx)} ${fmt(ty)}L${fmt(lx)} ${fmt(ly)}Z" fill="${isCard ? p.gem : p.stockDeep}" stroke="${p.foil}" stroke-width="0.9"/>`;
      }
      const corner = `<path d="M26 26H78L66 38L38 66L26 78Z" fill="${p.plateBg}" stroke="${p.foil}" stroke-width="1.5"/><path d="${diamondSvg(42, 42, 8, 8)}" fill="${p.gem}"/><path d="${star4PathSvg(42, 42, 6)}" fill="${p.gemLight}"/>`;
      art = `
        <clipPath id="ps-c"><rect x="22" y="22" width="316" height="460" rx="9"/></clipPath>
        <g clip-path="url(#ps-c)">${mosaic}</g>
        <rect x="30" y="30" width="300" height="444" rx="9" fill="none" stroke="${p.plateBg}" stroke-width="1.5"/>
        <rect x="35" y="35" width="290" height="434" rx="7" fill="none" stroke="${p.foil}" stroke-width="1.2"/>
        <g>${corner}<g transform="translate(360 0) scale(-1 1)">${corner}</g><g transform="translate(0 504) scale(1 -1)">${corner}</g><g transform="translate(360 504) scale(-1 -1)">${corner}</g></g>
        <circle cx="${cx}" cy="${cy}" r="118" fill="${p.plateBg}" stroke="${p.foil}" stroke-width="2.4"/>
        <circle cx="${cx}" cy="${cy}" r="108" fill="none" stroke="${p.gem}" stroke-width="1" stroke-dasharray="2 5"/>
        ${rays}
        <path d="${diamondSvg(cx, cy, 29, 38)}" fill="${p.plateBg}" stroke="${p.foil}" stroke-width="2"/>
        <path d="${diamondSvg(cx, cy, 19, 26)}" fill="${p.gem}"/>
        <path d="${diamondSvg(cx, cy, 10, 14)}" fill="${p.foilBright}"/>
      `;
      break;
    }

    case 'rare-astral-sovereign': {
      let dodeca = '';
      for (let t = 0; t < 4; t++) {
        const baseAng = (t * Math.PI) / 6 - Math.PI * 0.5;
        const pts: Array<[number, number]> = [];
        for (let k = 0; k < 3; k++) {
          const a = baseAng + (k * Math.PI * 2) / 3;
          pts.push([cx + Math.cos(a) * 112, cy + Math.sin(a) * 112]);
        }
        dodeca += `<path d="${pointsToSvgPath(pts)}" fill="none" stroke="${t % 2 === 0 ? p.foil : p.gemLight}" stroke-width="${t % 2 === 0 ? 1.5 : 1}"/>`;
      }
      let nodes = '';
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const nx = cx + Math.cos(a) * 123;
        const ny = cy + Math.sin(a) * 123;
        nodes += i % 2 === 0
          ? `<path d="${star4PathSvg(nx, ny, 5.5, 0.2)}" fill="${p.foilBright}"/>`
          : `<circle cx="${fmt(nx)}" cy="${fmt(ny)}" r="1.8" fill="${p.gemLight}"/>`;
      }
      const corner = `<path d="M26 102V64Q64 62 64 26H102" stroke="${p.foil}" stroke-width="1.5" fill="none"/><path d="${diamondSvg(42, 42, 8, 8)}" fill="${p.gem}"/><path d="${star4PathSvg(42, 42, 6)}" fill="${p.foilBright}"/>`;
      art = `
        <g opacity="0.78" stroke="${p.foil}" stroke-width="1" fill="none">
          <ellipse cx="${cx}" cy="${cy}" rx="126" ry="50" transform="rotate(34 ${cx} ${cy})"/>
          <ellipse cx="${cx}" cy="${cy}" rx="126" ry="50" transform="rotate(-34 ${cx} ${cy})"/>
        </g>
        <g>${corner}<g transform="translate(360 0) scale(-1 1)">${corner}</g><g transform="translate(0 504) scale(1 -1)">${corner}</g><g transform="translate(360 504) scale(-1 -1)">${corner}</g></g>
        <circle cx="${cx}" cy="${cy}" r="134" fill="${p.stockDeep}" stroke="${p.foil}" stroke-width="2"/>
        <circle cx="${cx}" cy="${cy}" r="114" fill="none" stroke="${p.foil}" stroke-width="1.3"/>
        <circle cx="${cx}" cy="${cy}" r="66" fill="none" stroke="${p.foilMuted}" stroke-width="1"/>
        ${nodes}${dodeca}
        <circle cx="${cx}" cy="${cy}" r="35" fill="${p.stockDeep}" stroke="${p.foilBright}" stroke-width="2"/>
        <path d="${star4PathSvg(cx, cy, 30, 0.16)}" fill="${p.foil}"/>
        <path d="${star4PathSvg(cx, cy, 22, 0.22)}" transform="rotate(45 ${cx} ${cy})" fill="${p.gem}"/>
        <path d="${diamondSvg(cx, cy, 8, 8)}" fill="${p.gemLight}"/>
        <circle cx="${cx}" cy="92" r="11" fill="${p.foilBright}"/>
        <circle cx="${cx}" cy="87" r="9.5" fill="${p.stock}"/>
        <circle cx="${cx}" cy="412" r="11" fill="${p.foilBright}"/>
        <circle cx="${cx}" cy="417" r="9.5" fill="${p.stock}"/>
      `;
      break;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SVG_W} ${SVG_H}" fill="none">${baseFrame}${art}</svg>`;
}

/**
 * Returns a cached `data:image/svg+xml` URL for any of the 12 curated Card Back Editions.
 */
export function getCardBackSvgUrl(editionId: CardBackId): string {
  const cached = svgUrlCache.get(editionId);
  if (cached) return cached;
  const edition = CARD_BACK_EDITIONS[editionId];
  const svg = buildSvgBody(edition);
  const url = 'data:image/svg+xml,' + encodeURIComponent(svg);
  svgUrlCache.set(editionId, url);
  return url;
}
