/**
 * @parallax-cards/ui — GLSL3 Multi-Layer Parallax, 11 Real-Time Collector Foil Crafts,
 * 2.38x Optical Jeweler's Loupe, De-Pixelation Mosaic Sweep, Fake-Out Silver Disguise,
 * Corner Edge Peek Glow, Real-Time 3D/2D Comparison Toggle, Analytical AA Double Metallic Rim (`n0`),
 * Chase Radial Engraving, and Per-Card Live VFX Shaders.
 */

import * as THREE from 'three';
import { CARD_GEOMETRY } from '../tokens/motionTokens';
import type { CardFoilFinish, CardFxProfile, CloseupCropRect } from '../types';

export const FX_PROFILE_INDEX: Record<CardFxProfile, number> = {
  'neon-sweep': 0,
  'alley-confetti': 1,
  'sky-motes': 2,
  'vault-sparks': 3,
  'ember-landing': 4,
  'dragon-aura': 5,
  'glass-clock': 6,
  'star-prism': 7,
  'golden-foil': 8,
  'blossom-parade': 9,
  'ash-spire': 10,
};

export const FOIL_FINISH_INDEX: Record<CardFoilFinish, number> = {
  enamel: 0,
  prism: 1,
  'brushed-gold': 2,
  sparkle: 3,
  'chase-engraved': 4,
  starlight: 5,
  cosmos: 6,
  qcsr: 7,
  etch: 8,
  rainbow: 9,
  'ink-split': 10,
};

export function createCardExtrudeGeometry(): THREE.ExtrudeGeometry {
  const w = CARD_GEOMETRY.width;
  const h = CARD_GEOMETRY.height;
  const r = CARD_GEOMETRY.cornerRadius;
  const hw = w * 0.5;
  const hh = h * 0.5;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: CARD_GEOMETRY.thickness,
    bevelEnabled: false,
    curveSegments: CARD_GEOMETRY.curveSegments,
  });

  geo.translate(0, 0, -CARD_GEOMETRY.thickness * 0.5);

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, (x + hw) / w, (y + hh) / h);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function createCardFaceGeometry(): THREE.PlaneGeometry {
  return new THREE.PlaneGeometry(CARD_GEOMETRY.width, CARD_GEOMETRY.height, 1, 1);
}

export function createCardEdgeMaterial(isChase = false): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: isChase ? 0xd9a8b8 : 0xbcccd4,
    metalness: 0.85,
    roughness: 0.22,
    clearcoat: 0.65,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.5,
  });
}

const CARD_VERTEX_SHADER = /* glsl */ `
  out vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CARD_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uFarTex;
  uniform sampler2D uMidTex;
  uniform sampler2D uNearTex;
  uniform sampler2D uForeTex;
  uniform sampler2D uLineartTex;
  uniform sampler2D uTextTex;
  uniform float uHasNear;
  uniform float uHasFore;
  uniform float uHasLineart;
  uniform float uHasText;
  uniform float uShowText;

  uniform vec2 uAngle;
  uniform float uPhase;
  uniform float uFoilWeight;
  uniform float uFoilTint;
  uniform float uSpecial;
  uniform float uFlash;
  uniform float uEclipse;
  uniform float uFaceMode; // 0.0 = frontFace, 1.0 = closeupArt
  uniform vec3 uCloseupRect; // (cx, cy_topdown, span)
  uniform float uFxMode;
  uniform float uFoilMode; // 0..10 real-time foil crafts
  uniform vec3 uAccentA;
  uniform vec3 uAccentB;
  uniform float uParallaxScale;

  // Fusion upgrades from booster-pack-kit:
  uniform float uPixelate;       // 0..1 top-to-bottom De-Pixelation Mosaic Sweep
  uniform vec3 uLoupe;           // (uvX, uvY, openAmount) 2.38x Optical Jeweler's Loupe
  uniform float uFakeoutSilver;  // 0..1 fake R-rank silver disguise before Chase shatter
  uniform float uFlat2D;         // 0 = Full 3D Holo, 1 = Pure 2D Flat A/B mode
  uniform float uPeekGlow;       // 0..1 edge highlight when corner-peeking next card
  uniform vec3 uPeekColor;       // rarity tint for edge peek
  uniform float uHover;          // 0..1 interactive pointer/tilt wake-up intensity

  in vec2 vUv;
  out vec4 fragColor;

  float gauss(float x) {
    return exp(-x * x);
  }

  float noise2(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  mat2 turn(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  float burst(vec2 p) {
    vec2 q = abs(p);
    float crossArm = exp(-q.x * 16.0 - q.y * 2.4) + exp(-q.y * 16.0 - q.x * 2.4);
    float core = exp(-dot(q, q) * 18.0);
    return clamp(crossArm * 0.72 + core * 0.9, 0.0, 1.4);
  }

  vec3 spectrum(float t) {
    return 0.52 + 0.48 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
  }

  // Collector Cosmos Holo bokeh orbs (uFoilMode == 6)
  float cosmosOrbs(vec2 p, vec2 tilt) {
    vec2 asp = vec2(p.x, p.y * 1.42);
    vec2 grid = (asp + tilt * 0.06) * 11.5;
    vec2 id = floor(grid);
    vec2 f = fract(grid) - 0.5;
    float rnd = noise2(id + 41.7);
    vec2 off = (vec2(noise2(id * 2.1 + 1.3), noise2(id * 1.4 + 8.9)) - 0.5) * 0.38;
    float rad = 0.14 + 0.16 * noise2(id + 9.2);
    float disc = smoothstep(rad, rad - 0.04, length(f - off));
    float catchAng = pow(0.5 + 0.5 * sin(rnd * 19.0 + tilt.x * 9.0 - tilt.y * 7.5 + uPhase), 3.0);
    return step(0.56, rnd) * disc * catchAng;
  }

  // Dual-plane 4-point starlight laser sparkles (uFoilMode == 5)
  float starlightField(vec2 p, vec2 tilt) {
    float stars = 0.0;
    vec2 asp = vec2(p.x, p.y * 1.42);
    for (int l = 0; l < 2; l++) {
      float fl = float(l);
      vec2 grid = (asp + tilt * (0.04 + fl * 0.032)) * (24.0 + fl * 18.0);
      vec2 id = floor(grid);
      vec2 f = fract(grid) - 0.5;
      float rnd = noise2(id + fl * 17.3);
      vec2 off = (vec2(noise2(id * 1.7 + 3.1), noise2(id * 2.3 + 9.7)) - 0.5) * 0.5;
      vec2 q = (f - off) * 3.8;
      float twinkle = pow(0.5 + 0.5 * sin(rnd * 24.0 + tilt.x * 10.5 - tilt.y * 8.5 + uPhase * 2.0), 4.0);
      stars += step(0.72, rnd) * burst(q) * twinkle;
    }
    return stars;
  }

  #ifdef CARD_INSPECTION
  float printMask(vec2 p) {
    vec2 face = vec2(uCloseupRect.x, 1.0 - uCloseupRect.y);
    return smoothstep(0.10, 0.25, length((p - face) * vec2(1.0, 1.42)));
  }
  #endif

  // 11-Craft Foil & Enamel Engine
  vec3 applyCollectorFoil(vec3 ink, vec2 p, float weight, float tint, float nearAlpha, float inLens) {
    vec2 a = p * vec2(1.0, 1.4);
    float v = 0.79 * p.x + 0.52 * p.y - 0.695 + 0.93 * uAngle.x - 0.42 * uAngle.y + 0.12 * sin(uPhase);
    vec3 opal = 0.54 + 0.46 * cos(vec3(0.0, 4.19, 2.09) + v * 9.7 + p.y * 2.3 + tint);
    float line = gauss(v * 4.1);
    float fine = gauss((v - 0.117) * 30.0);
    float light = 0.022 + 0.112 * line + 0.038 * fine;

    vec2 grid = turn(0.48) * a * 37.0;
    vec2 tile = floor(grid);
    float seed = noise2(tile);
    vec2 loc = fract(grid) - 0.16 - 0.68 * vec2(noise2(tile + 19.0), noise2(tile - 8.0));
    float fleck = (1.0 - smoothstep(0.026, 0.079, length(loc))) * step(0.51, seed);
    float shine = gauss((v + 0.44 * (seed - 0.5)) * 8.0);
    float glint = (seed > 0.85 ? burst(loc * 3.7) : 0.0) * shine;
    float prism = gauss(6.5 * (v + 0.54));

    int fm = int(uFoilMode + 0.5);
    vec3 extra = vec3(0.0);
    float bgWeight = 1.0 - nearAlpha * 0.72;

    if (fm == 2) {
      // Brushed 24K Gold anisotropic ruling diffraction
      float ruling = 0.5 + 0.5 * sin(p.y * 1475.0 + p.x * 18.0);
      float band = gauss((v - 0.08) * 4.8);
      vec3 goldCol = mix(vec3(1.0, 0.84, 0.44), spectrum(v * 1.4 + p.x * 0.4), 0.38);
      extra += goldCol * ruling * band * 0.36;
    } else if (fm == 5) {
      // Starlight Laser Holo
      float stars = starlightField(p, uAngle) * bgWeight;
      float laser = gauss(v * 18.0) + 0.65 * gauss((v + 0.12) * 28.0) + 0.55 * gauss((v - 0.18) * 22.0);
      extra += spectrum(v * 2.6 + p.y * 0.8) * (stars * 0.55 + laser * 0.24 * bgWeight);
    } else if (fm == 6) {
      // Vintage Cosmos Orbs
      float orbs = cosmosOrbs(p, uAngle) * bgWeight;
      extra += spectrum(v * 1.9 + p.x * 0.7) * orbs * 0.52;
    } else if (fm == 7) {
      // 25th Quarter Century Criss-Cross Diamond Lattice (qcsr)
      vec2 rot1 = turn(0.785) * a * 26.0;
      vec2 rot2 = turn(-0.785) * a * 26.0;
      float lat1 = pow(0.5 + 0.5 * sin(rot1.x * 6.283), 4.0);
      float lat2 = pow(0.5 + 0.5 * sin(rot2.x * 6.283), 4.0);
      float diamond = clamp(lat1 + lat2, 0.0, 1.0);
      float sweep = gauss(v * 3.4) + 0.55 * gauss((v + 0.28) * 5.2);
      extra += spectrum(v * 2.8 + (p.x + p.y) * 1.2) * diamond * (0.14 + 0.44 * sweep) * (0.45 + 0.55 * bgWeight);
    } else if (fm == 8) {
      // Japanese SAR Topographic Micro-Etch (etch) — fine fingerprint grooves magnified under Loupe!
      float flow1 = a.x * 0.78 + a.y * 0.56 + 0.055 * sin(a.y * 8.5 + a.x * 5.0);
      float flow2 = a.x * 0.52 - a.y * 0.82 + 0.045 * cos(a.x * 7.5 - a.y * 6.0);
      float silk = (0.5 + 0.5 * sin(flow1 * 116.0)) * 0.65 + (0.5 + 0.5 * sin(flow2 * 102.0)) * 0.35;
      float fine = 0.5 + 0.5 * sin(flow1 * 260.0);
      float pat = mix(silk, mix(silk, fine, 0.72), inLens);
      vec3 goldEtch = mix(vec3(1.0, 0.88, 0.58), opal, 0.45);
      extra += goldEtch * pat * (0.12 + 0.36 * line) * (0.45 + 0.55 * bgWeight);
    } else if (fm == 9) {
      // Secret Rainbow Thin-Film Iridescence (rainbow)
      float arc = p.x * 0.86 + p.y * 0.42 + dot(p - 0.5, p - 0.5) * 0.45 - uAngle.x * 0.68 + uAngle.y * 0.4;
      vec3 rain = spectrum(arc * 1.35 + 0.22);
      float rib = gauss((arc - 0.62) * 3.2) * 0.55 + gauss((arc - 0.34) * 5.0) * 0.28;
      extra += rain * rib * (0.32 + 0.38 * bgWeight);
    }

    #ifdef CARD_INSPECTION
    if (fm == 1) {
      extra += spectrum(v + p.x * 0.8) * gauss((v + 0.12) * 4.2) * 0.42;
    } else if (fm == 3) {
      extra += spectrum(seed + v) * (fleck + glint * 2.0) * (0.3 + shine);
    }
    #endif

    float hoverLit = clamp(uHover, 0.0, 1.0);
    float f = 0.13 * prism + light + 0.6 * fleck * (0.16 + shine) + glint * 0.76;
    float activeW = weight * (1.0 + 0.24 * hoverLit) * (1.0 - uFakeoutSilver * 0.78);
    float glareBand = gauss((v - 0.04) * 5.2) * 0.15 + gauss((v + 0.18) * 10.5) * 0.065;
    vec3 glare = mix(vec3(1.0, 0.99, 0.96), opal, 0.28) * glareBand * (0.24 + 0.76 * hoverLit) * (1.0 - nearAlpha * 0.36) * (1.0 - uFakeoutSilver * 0.85);
    return ink + activeW * (0.1 + 0.9 * opal) * f * (1.0 - ink * 0.77) + 0.041 * activeW * line + extra * (1.0 + 0.18 * hoverLit) * (1.0 - ink * 0.58) * (1.0 - uFakeoutSilver * 0.85) + glare * (1.0 - ink * 0.45);
  }

  vec3 cardLiveVfx(vec2 p, vec3 baseCol) {
    vec3 fx = vec3(0.0);
    int mode = int(uFxMode + 0.5);
    vec2 faceDelta = (p - vec2(0.52, 0.72)) * vec2(1.0, 1.3);
    float faceSafeMask = smoothstep(0.11, 0.25, length(faceDelta));

    if (mode == 0) {
      float sweep = gauss((p.x - 0.5 - 0.42 * sin(uPhase * 2.0) + uAngle.x * 0.25) * 6.5);
      fx += uAccentA * sweep * 0.12;
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        vec2 c = vec2(fract(0.18 + fi * 0.17 + uPhase * 0.03), fract(0.15 + fi * 0.23 - uPhase * 0.05));
        float d = length((p - c) * vec2(1.0, 1.4));
        fx += mix(uAccentA, uAccentB, fract(fi * 0.37)) * exp(-d * 48.0) * (0.35 + 0.35 * sin(uPhase * 3.0 + fi)) * faceSafeMask;
      }
    } else if (mode == 1) {
      for (int i = 0; i < 14; i++) {
        float fi = float(i);
        float px = fract(noise2(vec2(fi, 3.1)) + sin(uPhase + fi) * 0.06 + uAngle.x * 0.05);
        float py = fract(noise2(vec2(fi, 7.4)) - uPhase * (0.08 + fract(fi * 0.31) * 0.09));
        vec2 d = turn(uPhase * 2.0 + fi * 1.7) * ((p - vec2(px, py)) * vec2(1.0, 1.4));
        float chip = smoothstep(0.014, 0.007, max(abs(d.x) * 1.8, abs(d.y)));
        vec3 col = mod(fi, 2.0) < 0.5 ? uAccentA : uAccentB;
        fx += col * chip * 0.58 * faceSafeMask;
      }
    } else if (mode == 2) {
      for (int i = 0; i < 12; i++) {
        float fi = float(i);
        vec2 c = vec2(
          fract(noise2(vec2(fi, 1.2)) + sin(uPhase + fi * 1.3) * 0.045 - uAngle.x * 0.04),
          fract(noise2(vec2(fi, 5.7)) + uPhase * 0.045)
        );
        float d = length((p - c) * vec2(1.0, 1.4));
        fx += mix(vec3(1.0, 0.96, 0.9), uAccentA, 0.45) * exp(-d * 44.0) * 0.48 * faceSafeMask;
      }
    } else if (mode == 3 || mode == 4) {
      for (int i = 0; i < 16; i++) {
        float fi = float(i);
        float seed = noise2(vec2(fi, 9.2));
        float py = fract(seed + uPhase * (0.14 + fract(fi * 0.27) * 0.12));
        float px = fract(noise2(vec2(fi, 2.4)) + sin(uPhase * 2.0 + fi * 2.1) * 0.05 - uAngle.x * 0.045);
        vec2 diff = (p - vec2(px, py)) * vec2(1.0, 1.4);
        float spark = exp(-dot(diff, diff) * 4200.0) * (1.0 - py * 0.65) * faceSafeMask;
        fx += mix(uAccentB, uAccentA, fract(fi * 0.43)) * spark * 1.05;
      }
    } else if (mode == 5) {
      float wave = sin(p.y * 12.0 - uPhase * 2.0 + p.x * 5.0 + uAngle.x * 2.2);
      float mist = gauss((p.x - 0.5 + wave * 0.14) * 3.8) * smoothstep(0.1, 0.85, p.y);
      fx += mix(uAccentA, uAccentB, 0.5 + 0.5 * wave) * mist * 0.11;
    } else if (mode == 6) {
      for (int i = 0; i < 12; i++) {
        float fi = float(i);
        float colX = mod(fi, 2.0) < 0.5 ? 0.14 + fract(fi * 0.37) * 0.1 : 0.78 + fract(fi * 0.29) * 0.1;
        float yPos = fract(noise2(vec2(fi, 4.3)) + uPhase * (0.12 + fract(fi * 0.19) * 0.08));
        float r = 0.008 + fract(fi * 0.41) * 0.011;
        float d = length((p - vec2(colX, yPos)) * vec2(1.0, 1.4));
        float ring = smoothstep(r + 0.003, r, d) * smoothstep(r - 0.004, r - 0.001, d);
        fx += vec3(0.95, 0.99, 1.0) * ring * 0.55;
      }
    } else if (mode == 7 || mode == 8) {
      for (int i = 0; i < 10; i++) {
        float fi = float(i);
        vec2 c = vec2(noise2(vec2(fi, 11.3)), noise2(vec2(fi, 17.9)));
        float twinkle = pow(0.5 + 0.5 * sin(uPhase * 3.0 + fi * 1.9 + uAngle.x * 3.0), 4.0);
        vec2 q = (p - c - uAngle * 0.025) * vec2(1.0, 1.4) * 14.0;
        fx += mix(vec3(1.0, 0.98, 0.9), uAccentA, 0.45) * burst(q) * twinkle * 0.58 * faceSafeMask;
      }
    } else if (mode == 9) {
      for (int i = 0; i < 14; i++) {
        float fi = float(i);
        float px = fract(noise2(vec2(fi, 6.1)) + uPhase * 0.07 + sin(uPhase * 2.0 + fi) * 0.04);
        float py = fract(noise2(vec2(fi, 2.9)) - uPhase * (0.09 + fract(fi * 0.23) * 0.07));
        vec2 q = turn(uPhase * 1.5 + fi) * ((p - vec2(px, py)) * vec2(1.0, 1.4));
        float petal = smoothstep(0.015, 0.006, length(q * vec2(1.0, 1.9)));
        fx += mix(uAccentA, vec3(1.0, 0.92, 0.96), 0.35) * petal * 0.65 * faceSafeMask;
      }
    } else {
      for (int i = 0; i < 18; i++) {
        float fi = float(i);
        float py = fract(noise2(vec2(fi, 8.7)) + uPhase * (0.16 + fract(fi * 0.29) * 0.14));
        float px = fract(noise2(vec2(fi, 4.1)) + sin(uPhase * 2.0 + fi * 2.4) * 0.065 - uAngle.x * 0.055);
        vec2 diff = (p - vec2(px, py)) * vec2(1.0, 1.4);
        float spark = exp(-dot(diff, diff) * 3800.0) * faceSafeMask;
        fx += mix(uAccentA, uAccentB, fract(fi * 0.53)) * spark * 1.2;
      }
      float plumeX = 0.52 + 0.08 * sin(p.y * 6.0 - uPhase * 2.0) - uAngle.x * 0.03;
      float plume = gauss((p.x - plumeX) * 4.5) * smoothstep(0.05, 0.72, p.y) * (1.0 - smoothstep(0.75, 1.0, p.y)) * faceSafeMask;
      fx += uAccentA * plume * 0.14;
    }

    return baseCol + fx * (1.0 - baseCol * 0.42);
  }

  // Voronoi crystalline background starlight (inspired by holo-card-studio)
  float voronoiStarlight(vec2 p, vec2 tilt) {
    vec2 q = (p * vec2(1.0, 1.42) + tilt * 0.03) * 68.0;
    vec2 id = floor(q);
    vec2 f = fract(q);
    float first = 9.0;
    float second = 9.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y));
        vec2 o = vec2(noise2(id + g), noise2(id + g + 43.3));
        float d = length(g + o - f);
        if (d < first) {
          second = first;
          first = d;
        } else {
          second = min(second, d);
        }
      }
    }
    float edge = 1.0 - smoothstep(0.012, 0.042, second - first);
    float sparse = step(0.86, noise2(id + 8.8));
    float twinkle = pow(0.5 + 0.5 * sin(uPhase * 2.0 + noise2(id) * 28.0 + tilt.x * 16.0 - tilt.y * 12.0), 5.0);
    return edge * sparse * twinkle;
  }

  vec3 sampleScene(vec2 p, float inLens) {
    float active3D = 1.0 - clamp(uFlat2D, 0.0, 1.0);
    float depthGain = clamp(uParallaxScale, 0.4, 2.8);
    vec2 tilt = uAngle * depthGain * active3D;
    vec2 drift = vec2(sin(uPhase) * 0.0055, cos(uPhase) * 0.0042) * active3D;

    // Safe inner zoom expands gracefully for deep 5-plane shadowbox cards so edges never smear
    float baseZoom = mix(0.90, 0.855, clamp((depthGain - 1.0) / 1.2, 0.0, 1.0));
    #ifdef CARD_INSPECTION
    baseZoom = mix(1.0, 0.906, active3D);
    tilt = clamp(tilt, -1.92, 1.92);
    #endif
    vec2 centeredP = (p - 0.5) * baseZoom + 0.5;

    // Plane 1 (Z = -0.38): Deep recessed far world (AI-inpainted, zero smudges!)
    vec2 farUv = clamp(centeredP + tilt * 0.056 + drift * 1.35, 0.002, 0.998);
    #ifdef CARD_INSPECTION
    farUv = centeredP + clamp(tilt * 0.039 + drift, -0.045, 0.045);
    #endif
    vec3 col = texture(uFarTex, farUv).rgb;

    // Optional Comic Ink Split (uFoilMode == 10): high-contrast manga halftone B&W background!
    if (int(uFoilMode + 0.5) == 10 && active3D > 0.5) {
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      float dots = 0.5 + 0.5 * sin(p.x * 165.0) * sin(p.y * 235.0);
      float inkTone = smoothstep(0.25, 0.78, lum + (dots - 0.5) * 0.22);
      col = mix(vec3(0.09, 0.11, 0.14), vec3(0.95, 0.96, 0.98), inkTone);
    }

    // Subtle Voronoi crystalline shimmer deep in L1 background (holo-card-studio signature)
    if (active3D > 0.05) {
      float vStar = voronoiStarlight(farUv, uAngle);
      col += mix(vec3(0.76, 0.90, 1.0), uAccentB, 0.4) * vStar * 0.55 * active3D * (1.0 - uFakeoutSilver * 0.85);
    }

    // Plane 2 (Z = -0.14): Midground architectural arches / lanterns / rings
    vec2 midUv = clamp(centeredP + tilt * 0.022 + drift * 0.55, 0.002, 0.998);
    vec4 mid = texture(uMidTex, midUv);
    col = mix(col, mid.rgb, mid.a);

    // Plane 3 (Z = +0.24): Heroine core + Dynamic 3D shadow + Face-Protected 24K Gold Lineart Sweep!
    float nearAlpha = 0.0;
    if (uHasNear > 0.5) {
      vec2 nearUv = centeredP - tilt * 0.032 - drift * 0.35;
      #ifdef CARD_INSPECTION
      nearUv = centeredP - tilt * 0.022 - drift * 0.35;
      #endif
      if (active3D > 0.05) {
        // Depth-projected soft cast shadow onto L1+L2 behind the heroine
        vec2 shUv = nearUv + tilt * 0.034 + vec2(0.010, -0.012);
        if (shUv.x > 0.004 && shUv.x < 0.996 && shUv.y > 0.004 && shUv.y < 0.996) {
          float shAlpha = texture(uNearTex, shUv).a;
          col *= (1.0 - shAlpha * 0.28 * active3D);
        }
      }

      if (nearUv.x > 0.002 && nearUv.x < 0.998 && nearUv.y > 0.002 && nearUv.y < 0.998) {
        vec4 near = texture(uNearTex, nearUv);
        nearAlpha = near.a;
        float edgeA = near.a;
        float offsetA = texture(uNearTex, clamp(nearUv + vec2(0.004 * sign(uAngle.x + 0.001), -0.004), 0.002, 0.998)).a;
        float rimMask = clamp(edgeA - offsetA, 0.0, 1.0) * smoothstep(0.15, 0.85, length(uAngle) + 0.28) * active3D;
        vec3 nearCol = near.rgb + mix(vec3(1.0), uAccentA, 0.42) * rimMask * 0.34;

        // Face-Protected 24K Gold Foil Lineart Sweep (holo-card-studio crown jewel!)
        if (uHasLineart > 0.5 && active3D > 0.05) {
          float lineIntensity = texture(uLineartTex, nearUv).r;
          float sweepArg = p.x * 0.84 + p.y * 0.44 - 0.62 + uAngle.x * 0.96 - uAngle.y * 0.36 + 0.14 * sin(uPhase);
          float goldSweep = gauss(sweepArg * 3.8) + 0.48 * gauss((sweepArg - 0.24) * 7.5);
          float loupeBoost = 1.0 + inLens * 0.45;
          vec3 goldInk = mix(vec3(1.0, 0.92, 0.68), mix(uAccentB, vec3(1.0), 0.45), 0.32);
          float lineGlow = lineIntensity * near.a * (0.14 + 0.86 * goldSweep) * (0.34 + 0.24 * uSpecial) * loupeBoost * (1.0 - uFakeoutSilver * 0.85);
          #ifdef CARD_INSPECTION
          lineGlow *= 0.7 * printMask(nearUv) * (1.0 - max(nearCol.r, nearCol.g) * 0.7);
          #endif
          nearCol += goldInk * lineGlow;
        }

        col = mix(col, nearCol, near.a);
      }
    }

    if (active3D > 0.05) {
      #ifdef CARD_INSPECTION
      float inkMask = printMask(centeredP - tilt * 0.022);
      float reflectance = (0.12 + 0.88 * inkMask) * (0.86 - nearAlpha * 0.42);
      col = mix(col, cardLiveVfx(p, col), reflectance);
      col = mix(col, applyCollectorFoil(col, p, uFoilWeight, uFoilTint, nearAlpha, inLens), reflectance);
      #else
      col = mix(col, cardLiveVfx(p, col), active3D);
      col = mix(col, applyCollectorFoil(col, p, uFoilWeight, uFoilTint, nearAlpha, inLens), active3D);
      #endif
    }

    // Plane 4 (Z = +0.52): Extreme Near Foreground Framing (petals, sumi-e ink arcs, ribbons, sparks!)
    // Dramatic counter-parallax glides physically IN FRONT of the heroine for jaw-dropping shadowbox 3D!
    if (uHasFore > 0.5 && uFaceMode < 0.5) {
      vec2 foreSway = vec2(sin(uPhase * 2.0 + 0.6) * 0.008, cos(uPhase * 2.0) * 0.006) * active3D;
      vec2 foreUv = centeredP - tilt * 0.072 - foreSway;
      if (active3D > 0.05) {
        vec2 fShUv = foreUv + tilt * 0.022 + vec2(0.008, -0.010);
        if (fShUv.x > 0.004 && fShUv.x < 0.996 && fShUv.y > 0.004 && fShUv.y < 0.996) {
          float fShA = texture(uForeTex, fShUv).a;
          col *= (1.0 - fShA * 0.16 * active3D);
        }
      }
      if (foreUv.x > 0.002 && foreUv.x < 0.998 && foreUv.y > 0.002 && foreUv.y < 0.998) {
        vec4 fore = texture(uForeTex, foreUv);
        // Foremost elements catch crisp iridescent specular gleam as they sweep past the light
        float fV = 0.79 * p.x + 0.52 * p.y - 0.65 + 0.95 * uAngle.x - 0.4 * uAngle.y;
        float fGlint = gauss(fV * 4.5) * 0.24 * active3D;
        vec3 foreRgb = fore.rgb + mix(vec3(1.0, 0.95, 0.82), uAccentB, 0.4) * fGlint;
        col = mix(col, foreRgb, fore.a);
      }
    }

    // Plane 5 (Z = 0.00): Zero-Parallax Luxury Glass Surface Typography (anchored cleanly to crystal pane!)
    if (uHasText > 0.5 && uShowText > 0.5 && uFaceMode < 0.5) {
      vec4 txt = texture(uTextTex, p);
      if (txt.a > 0.01) {
        float tV = 0.82 * p.x + 0.45 * p.y - 0.64 + 0.95 * uAngle.x - 0.35 * uAngle.y;
        float tShimmer = gauss(tV * 5.2) * 0.38 * active3D;
        vec3 foilTxt = txt.rgb + vec3(1.0, 0.96, 0.84) * tShimmer;
        col = mix(col, foilTxt, txt.a);
      }
    }

    return col;
  }

  void main() {
    vec2 p = vUv;

    // 1. De-Pixelation Mosaic Sweep (from Voxel Rebuild)
    float pixScanGlow = 0.0;
    float pix = clamp(uPixelate, 0.0, 1.0);
    if (pix > 0.002) {
      float scanLine = 1.0 - pix;
      float inMosaic = smoothstep(scanLine - 0.08, scanLine + 0.04, 1.0 - p.y);
      float localPix = pix * mix(0.25, 1.0, inMosaic);
      if (localPix > 0.01) {
        float cols = mix(118.0, 14.0, localPix * localPix);
        vec2 grid = vec2(cols, cols * 1.42);
        p = clamp((floor(p * grid) + 0.5) / grid, vec2(0.004), vec2(0.996));
      }
      float distScan = abs((1.0 - vUv.y) - scanLine);
      pixScanGlow = exp(-distScan * 44.0) * (0.55 + 0.45 * exp(-abs(vUv.x - 0.5) * 4.0)) * smoothstep(0.0, 0.1, pix);
    }

    // 2. 2.38x Optical Jeweler's Loupe magnifying lens (sapphire bezel + curved glass specular)
    float lensOpen = clamp(uLoupe.z, 0.0, 1.0);
    float inLens = 0.0;
    float lensRing = 0.0;
    float lensShadow = 0.0;
    float lensGlint = 0.0;
    if (lensOpen > 0.01) {
      vec2 dLens = vec2((vUv.x - uLoupe.x), (vUv.y - uLoupe.y) * 1.421);
      float rLens = length(dLens);
      float lensR = 0.22 * lensOpen;
      if (rLens < lensR) {
        inLens = 1.0;
        float rNorm = rLens / max(lensR, 0.001);
        float magInv = mix(0.42, 0.48, rNorm * rNorm);
        p = clamp(uLoupe.xy + (vUv - uLoupe.xy) * magInv, vec2(0.004), vec2(0.996));
        vec2 glintDelta = dLens - vec2(-0.075, 0.085) * lensOpen;
        lensGlint = exp(-dot(glintDelta, glintDelta) * 190.0) * 0.26 * lensOpen;
      }
      lensShadow = exp(-pow((rLens - (lensR + 0.012)) / 0.014, 2.0)) * 0.48 * lensOpen;
      lensRing = exp(-pow((rLens - lensR) / 0.0075, 2.0)) * lensOpen;
    }

    // 3. Closeup portrait transform on flipped face
    vec2 sampleP = p;
    if (uFaceMode > 0.5) {
      float sweep = 0.5 - 0.5 * cos(uPhase * 2.0);
      float span = clamp(uCloseupRect.z + (sweep - 0.5) * 0.055, 0.26, 0.72);
      vec2 center = vec2(uCloseupRect.x, 1.0 - uCloseupRect.y);
      vec2 orbit = vec2(0.014 * sin(uPhase * 2.0), 0.012 * cos(uPhase * 2.0));
      sampleP = clamp((p - 0.5) * span + center + orbit, 0.01, 0.99);
    }

    vec3 c = sampleScene(sampleP, inLens);

    // 4. Analytical SDF Double Metallic Rim (n0) + fwidth AA + Fake-Out Silver / Corner Peek Glow
    vec2 s = abs((vUv - 0.5) * vec2(1.0, 1.421)) - vec2(0.445, 0.6555);
    float d = 0.055 - (length(max(vec2(0.0), s)) + min(0.0, max(s.x, s.y)));
    float aa = max(fwidth(d), 0.0012);

    float active3D = 1.0 - clamp(uFlat2D, 0.0, 1.0);
    float hoverLit = clamp(uHover, 0.0, 1.0);
    float v = dot(vUv, vec2(1.0, 0.51)) - 0.74 + uAngle.x * 0.95 - uAngle.y * 0.22;
    vec3 iridescence = 0.58 + 0.42 * cos(vec3(0.4, 2.9, 5.1) + v * 11.0 + uAngle.y * 4.0);
    float line = gauss((v + 0.08) * 14.0);
    vec3 holoMetal = clamp(vec3(0.64) + (0.34 + 0.12 * hoverLit) * iridescence + 0.16 * cos(22.0 * v) + (0.34 + 0.14 * hoverLit) * line, 0.0, 1.12);
    vec3 flatBorder = vec3(0.84, 0.86, 0.89);
    vec3 silverFake = vec3(0.76, 0.80, 0.86) + 0.2 * line;

    vec3 metal = mix(flatBorder, holoMetal, active3D);
    metal = mix(metal, silverFake, clamp(uFakeoutSilver, 0.0, 1.0));
    metal = mix(metal, uPeekColor * 1.25, clamp(uPeekGlow, 0.0, 1.0));

    vec3 rim = mix(metal, vec3(0.032, 0.075, 0.105), smoothstep(0.009 - aa, 0.011 + aa, d));
    rim = mix(
      rim,
      metal,
      smoothstep(0.014 - aa, 0.0155 + aa, d) * (1.0 - smoothstep(0.0195 - aa, 0.021 + aa, d))
    );

    // Chase radial micro-engraving (suppressed during fake-out silver disguise, erupts on shatter!)
    vec2 uv = (vUv - vec2(0.52, 0.42)) * vec2(1.0, 1.42);
    float ridges = 0.5 + 0.5 * cos(length(uv) * 541.0 + uv.x * 13.0);
    float bloom = gauss(8.0 * (v - 0.27));
    float chaseFactor = uSpecial * (1.0 - clamp(uFakeoutSilver, 0.0, 1.0)) * active3D;
    #ifdef CARD_INSPECTION
    chaseFactor = (int(uFoilMode + 0.5) == 4 ? 0.4 : 0.0) * active3D;
    line *= 0.45;
    iridescence *= printMask(sampleP);
    #endif
    c += iridescence * (
      0.067 * line * active3D * (1.0 + 0.32 * hoverLit) * (1.0 - uFakeoutSilver * 0.8)
      + chaseFactor * (ridges * 0.165 + 0.052) * bloom
      + 0.14 * uFlash * gauss(v * 3.7)
    ) * (1.0 - 0.85 * c);

    // De-Pixelation scanline flash & Sapphire Jeweler's Loupe bezel + outer shadow + glint
    c += mix(uAccentA, vec3(0.75, 0.96, 1.0), 0.5) * pixScanGlow * 0.85;
    c = mix(c, c * 0.42, clamp(lensShadow, 0.0, 0.55));
    c += vec3(0.92, 0.97, 1.0) * lensGlint;
    c = mix(c, mix(vec3(0.96, 0.99, 1.0), iridescence, 0.35), clamp(lensRing * 0.92, 0.0, 0.92));

    float innerMask = smoothstep(0.021 - aa, 0.0225 + aa, d);
    float outerAlpha = smoothstep(-aa, aa * 1.4, d);
    vec3 finalRgb = mix(rim, c, innerMask) * (1.0 - 0.56 * uEclipse);

    if (outerAlpha < 0.01) discard;
    fragColor = vec4(finalRgb, outerAlpha);
  }
`;

export interface ParallaxCardMaterialOptions {
  farTex: THREE.Texture;
  midTex: THREE.Texture;
  nearTex: THREE.Texture;
  foreTex?: THREE.Texture;
  lineartTex?: THREE.Texture;
  textTex?: THREE.Texture;
  hasNear: boolean;
  hasFore?: boolean;
  hasLineart?: boolean;
  hasText?: boolean;
  showText?: boolean;
  foilWeight: number;
  foilTint: number;
  isChase: boolean;
  fxProfile: CardFxProfile;
  foilFinish: CardFoilFinish;
  closeupCrop: CloseupCropRect;
  accentA: string;
  accentB: string;
  faceMode?: 'front' | 'closeup';
  parallaxScale?: number;
}

export function createParallaxCardMaterial(
  opts: ParallaxCardMaterialOptions,
): THREE.ShaderMaterial {
  const cA = new THREE.Color(opts.accentA);
  const cB = new THREE.Color(opts.accentB);

  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    side: THREE.FrontSide,
    uniforms: {
      uFarTex: { value: opts.farTex },
      uMidTex: { value: opts.midTex },
      uNearTex: { value: opts.nearTex },
      uForeTex: { value: opts.foreTex ?? opts.midTex },
      uLineartTex: { value: opts.lineartTex ?? opts.midTex },
      uTextTex: { value: opts.textTex ?? opts.midTex },
      uHasNear: { value: opts.hasNear ? 1.0 : 0.0 },
      uHasFore: { value: opts.hasFore ? 1.0 : 0.0 },
      uHasLineart: { value: opts.hasLineart ? 1.0 : 0.0 },
      uHasText: { value: opts.hasText ? 1.0 : 0.0 },
      uShowText: { value: opts.showText === false ? 0.0 : 1.0 },
      uAngle: { value: new THREE.Vector2(0, 0) },
      uPhase: { value: 0 },
      uFoilWeight: { value: opts.foilWeight },
      uFoilTint: { value: opts.foilTint },
      uSpecial: { value: opts.isChase ? 1.0 : 0.0 },
      uFlash: { value: 0 },
      uEclipse: { value: 0 },
      uFaceMode: { value: opts.faceMode === 'closeup' ? 1.0 : 0.0 },
      uCloseupRect: {
        value: new THREE.Vector3(opts.closeupCrop.cx, opts.closeupCrop.cy, opts.closeupCrop.span),
      },
      uFxMode: { value: FX_PROFILE_INDEX[opts.fxProfile] },
      uFoilMode: { value: FOIL_FINISH_INDEX[opts.foilFinish] },
      uAccentA: { value: cA },
      uAccentB: { value: cB },
      uParallaxScale: { value: opts.parallaxScale ?? 1.0 },
      uPixelate: { value: 0 },
      uLoupe: { value: new THREE.Vector3(0.5, 0.5, 0) },
      uFakeoutSilver: { value: 0 },
      uFlat2D: { value: 0 },
      uPeekGlow: { value: 0 },
      uPeekColor: { value: new THREE.Color('#ff386b') },
      uHover: { value: 0 },
    },
    vertexShader: CARD_VERTEX_SHADER,
    fragmentShader: CARD_FRAGMENT_SHADER,
  });
}

export function createCollectorBackMaterial(
  backTexture: THREE.Texture,
  isChase = false,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    side: THREE.FrontSide,
    uniforms: {
      uBackTex: { value: backTexture },
      uLoupe: { value: new THREE.Vector3(0.5, 0.5, 0) },
      uAngle: { value: new THREE.Vector2(0, 0) },
      uPhase: { value: 0 },
      uSpecial: { value: isChase ? 1.0 : 0.0 },
      uEclipse: { value: 0 },
      uFlat2D: { value: 0 },
      uHover: { value: 0 },
    },
    vertexShader: CARD_VERTEX_SHADER,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uBackTex;
      uniform vec3 uLoupe;
      uniform vec2 uAngle;
      uniform float uPhase;
      uniform float uSpecial;
      uniform float uEclipse;
      uniform float uFlat2D;
      uniform float uHover;
      in vec2 vUv;
      out vec4 fragColor;

      float gauss(float x) { return exp(-x * x); }

      void main() {
        vec2 p = vUv;
        vec2 s = abs((p - 0.5) * vec2(1.0, 1.421)) - vec2(0.445, 0.6555);
        float d = 0.055 - (length(max(vec2(0.0), s)) + min(0.0, max(s.x, s.y)));
        float aa = max(fwidth(d), 0.0012);
        float outerAlpha = smoothstep(-aa, aa * 1.4, d);
        if (outerAlpha < 0.01) discard;

        float active3D = 1.0 - clamp(uFlat2D, 0.0, 1.0);
        float hoverLit = clamp(uHover, 0.0, 1.0);
        float ring = 0.0;
        if (uLoupe.z > 0.01) {
          float radius = 0.22 * uLoupe.z;
          float dist = length((p - uLoupe.xy) * vec2(1.0, 1.421));
          if (dist < radius) p = mix(uLoupe.xy, p, 0.42);
          ring = gauss((dist - radius) / 0.0075) * uLoupe.z;
        }
        vec3 base = texture(uBackTex, p).rgb;
        float v = dot(p, vec2(1.0, 0.51)) - 0.74 - uAngle.x * 0.95 - uAngle.y * 0.22;
        vec3 irid = 0.56 + 0.44 * cos(vec3(0.4, 2.9, 5.1) + v * 11.0 + uAngle.y * 4.0);
        float line = gauss((v + 0.06) * 12.0);
        vec3 metal = mix(vec3(0.75), 0.51 + (0.36 + 0.1 * hoverLit) * irid + 0.2 * cos(22.0 * v) + 0.31 * line, active3D);

        vec2 uv = (p - 0.5) * vec2(1.0, 1.42);
        float rings = 0.5 + 0.5 * cos(length(uv) * 280.0);
        float sheen = gauss((v - 0.1) * 5.0) * (0.22 + 0.16 * uSpecial) * (1.0 + 0.32 * hoverLit) * active3D;
        base += irid * (sheen * (0.4 + 0.6 * rings) + 0.06 * line * active3D) * (0.25 + 0.75 * base);

        base = mix(base, vec3(0.96, 0.99, 1.0), ring * 0.9);
        vec3 rim = mix(metal, vec3(0.026, 0.067, 0.095), smoothstep(0.008 - aa, 0.010 + aa, d));
        rim = mix(rim, metal, smoothstep(0.013 - aa, 0.014 + aa, d) * (1.0 - smoothstep(0.017 - aa, 0.018 + aa, d)));
        float innerMask = smoothstep(0.019 - aa, 0.020 + aa, d);
        fragColor = vec4(mix(rim, base, innerMask) * (1.0 - 0.56 * uEclipse), outerAlpha);
      }
    `,
  });
}
