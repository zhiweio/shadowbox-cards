/**
 * @parallax-cards/ui — Pluggable 3D Rip VFX, Tear-Charge Plasma, Fake-Out Shatter,
 * Laser Slab Grading & Obsidian Studio Pedestal Engine (`RipVfxEngine`).
 *
 * Inspired by BlacksoilShi/booster-pack-kit's 5 pluggable 3D Rip VFX schemes,
 * re-engineered in strict TypeScript with zero per-frame GC allocations,
 * dual light-gallery / dark-obsidian studio blend awareness, and seamless
 * synchronization with our 120Hz Three.js parallax card & foil pack stage.
 */

import * as THREE from 'three';
import { PRINT_INK } from '../tokens/motionTokens';

const _m4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _col = new THREE.Color();
const _tmpA = new THREE.Vector3();

function seededRand(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function sampleCanvasGrid(
  source: HTMLCanvasElement | HTMLImageElement | null,
  cols: number,
  rows: number,
): Float32Array {
  const out = new Float32Array(cols * rows * 3);
  if (!source) {
    for (let i = 0; i < cols * rows; i++) {
      out[i * 3] = 0.85;
      out[i * 3 + 1] = 0.25;
      out[i * 3 + 2] = 0.45;
    }
    return out;
  }
  const c = document.createElement('canvas');
  c.width = cols;
  c.height = rows;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return out;
  ctx.drawImage(source, 0, 0, cols, rows);
  const data = ctx.getImageData(0, 0, cols, rows).data;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const srcY = rows - 1 - r;
      const sp = (srcY * cols + col) * 4;
      const dp = (r * cols + col) * 3;
      out[dp] = data[sp] / 255;
      out[dp + 1] = data[sp + 1] / 255;
      out[dp + 2] = data[sp + 2] / 255;
    }
  }
  return out;
}

interface DebrisParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  size: number;
  sx: number;
  sy: number;
  sz: number;
  life: number;
  maxLife: number;
  gravity: number;
  r: number;
  g: number;
  b: number;
}

interface VoxelItem {
  bx: number;
  by: number;
  ex: number;
  ey: number;
  ez: number;
  rx: number;
  ry: number;
  rz: number;
  delay: number;
  tx: number;
  ty: number;
  srcR: number;
  srcG: number;
  srcB: number;
  dstR: number;
  dstG: number;
  dstB: number;
}

interface BoltItem {
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  mat: THREE.ShaderMaterial;
  active: boolean;
  delay: number;
  age: number;
  duration: number;
  seed: number;
  start: THREE.Vector3;
  end: THREE.Vector3;
  width: number;
}

interface SlashSpark {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

interface CrystalShard {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  sx: number;
  sy: number;
  sz: number;
}

interface VortexStar {
  ang: number;
  spd: number;
  zSpd: number;
  r: number;
  g: number;
  b: number;
}

interface NitrogenMistPuff {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  vrot: number;
  startSize: number;
  endSize: number;
  life: number;
  maxLife: number;
  peakAlpha: number;
}

export class RipVfxEngine {
  public readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose(): void }> = [];

  private time = 0;
  private isDarkStudio = false;

  // 0. Obsidian Studio Pedestal Ring + Twin Volumetric Side Rim Curtains + Shockwave + Laser Grade Beam
  private pedestalMat!: THREE.ShaderMaterial;
  private pedestalMesh!: THREE.Mesh;
  private curtainLeftMat!: THREE.ShaderMaterial;
  private curtainRightMat!: THREE.ShaderMaterial;
  private curtainLeftMesh!: THREE.Mesh;
  private curtainRightMesh!: THREE.Mesh;
  private shockMat!: THREE.ShaderMaterial;
  private shockMesh!: THREE.Mesh;
  private shockAnim = { active: false, age: 0, duration: 0.56 };

  private laserMat!: THREE.ShaderMaterial;
  private laserMesh!: THREE.Mesh;
  private laserAnim = { active: false, age: 0, duration: 0.78 };

  private tearRayMat!: THREE.ShaderMaterial;
  private tearRayMesh!: THREE.Mesh;

  // 1. Pooled 3D Debris / Foil Shards / Fake-Out Burst (180 instances)
  private readonly maxDebris = 180;
  private debrisMesh!: THREE.InstancedMesh;
  private debrisPool: DebrisParticle[] = [];
  private debrisCursor = 0;

  // 1b. Translucent Nitrogen Vapor Mist Pool (48 soft drifting wisps escaping torn foil seam)
  private readonly maxMist = 48;
  private mistMesh!: THREE.InstancedMesh;
  private mistAlphaAttr!: THREE.InstancedBufferAttribute;
  private mistMat!: THREE.ShaderMaterial;
  private mistPool: NitrogenMistPuff[] = [];
  private mistCursor = 0;

  // 2. Archetype `voxel`: 16x22 (352) 3D Voxel Shatter -> Target Card Reconstruction
  private readonly vCols = 16;
  private readonly vRows = 22;
  private voxelMat!: THREE.MeshStandardMaterial;
  private voxelMesh!: THREE.InstancedMesh;
  private voxels: VoxelItem[] = [];
  private voxelAnim = {
    active: false,
    age: 0,
    duration: 1.05,
    firedConverged: false,
    onConverged: null as (() => void) | null,
  };

  // 3. Archetype `lightning`: 3 Stepped 24fps 3D Fractal Bolts + Heroine Aura Silhouette
  private readonly boltSegs = 22;
  private bolts: BoltItem[] = [];
  private silMat!: THREE.ShaderMaterial;
  private silMesh!: THREE.Mesh;
  private silAnim = { active: false, age: 0, duration: 0.88 };

  // 4. Archetype `slash`: 31° Katana Crescent Arc + Diagonal Fault-Line Rift + 48 Razor Sparks
  private slashArcMat!: THREE.ShaderMaterial;
  private slashArcMesh!: THREE.Mesh;
  private riftMat!: THREE.ShaderMaterial;
  private riftMesh!: THREE.Mesh;
  private readonly slashSparkCount = 48;
  private slashSparksMesh!: THREE.InstancedMesh;
  private slashSparks: SlashSpark[] = [];
  private slashAnim = { active: false, age: 0, duration: 0.76 };

  // 5. Archetype `crystal`: Cross Fracture Flash + 72 Faceted 3D Octahedron Shards
  private crossMat!: THREE.ShaderMaterial;
  private crossMesh!: THREE.Mesh;
  private readonly shardCount = 72;
  private shardMat!: THREE.MeshStandardMaterial;
  private shardMesh!: THREE.InstancedMesh;
  private shards: CrystalShard[] = [];
  private shatterAnim = {
    active: false,
    age: 0,
    duration: 0.92,
    firedReveal: false,
    onReveal: null as (() => void) | null,
  };

  // 6. Archetype `vortex`: 6 Inward Spiral Tendrils -> 60 Structured 8-Lane Starlight Splinters
  private readonly tendrilCount = 6;
  private readonly tendrilSegs = 28;
  private tendrilMat!: THREE.ShaderMaterial;
  private tendrils: THREE.Mesh[] = [];
  private readonly starCount = 60;
  private starMesh!: THREE.InstancedMesh;
  private stars: VortexStar[] = [];
  private vortexAnim = {
    active: false,
    age: 0,
    duration: 0.94,
    firedPop: false,
    onImplosionPop: null as (() => void) | null,
  };

  /** Camera shake impulse vector read by the parent Pack scene */
  public shakeIntensity = 0;

  constructor(scene: THREE.Scene) {
    scene.add(this.root);
    this.buildStageHelpers();
    this.buildDebrisPool();
    this.buildNitrogenMistPool();
    this.buildVoxelMatrix();
    this.buildLightningSystem();
    this.buildSlashRupture();
    this.buildCrystalShatter();
    this.buildVortexGate();
  }

  public setStudioTheme(isDark: boolean, accentA: string = PRINT_INK.vermilion, accentB: string = PRINT_INK.sky, isVoxelStyle = false): void {
    this.isDarkStudio = isDark;
    this.pedestalMat.uniforms.uColorA.value.set(accentA);
    this.pedestalMat.uniforms.uColorB.value.set(accentB);
    this.pedestalMat.uniforms.uStyle.value = isVoxelStyle ? 1 : 0;
    this.pedestalMesh.visible = isDark;
    this.curtainLeftMat.uniforms.uColor.value.set(accentB);
    this.curtainRightMat.uniforms.uColor.value.set(accentA);
    this.curtainLeftMesh.visible = isDark;
    this.curtainRightMesh.visible = isDark;

    const mode = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    for (const mat of [
      this.shockMat,
      this.laserMat,
      this.tearRayMat,
      this.silMat,
      this.slashArcMat,
      this.riftMat,
      this.crossMat,
      this.tendrilMat,
      ...this.bolts.map((b) => b.mat),
    ]) {
      mat.blending = mode;
      mat.needsUpdate = true;
    }
  }

  private buildStageHelpers(): void {
    // 1. Obsidian studio dual-style pedestal (carved rotating rune altar OR minimalist dual neon rings)
    this.pedestalMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
      uniforms: {
        uColorA: { value: new THREE.Color(PRINT_INK.vermilion) },
        uColorB: { value: new THREE.Color(PRINT_INK.sky) },
        uTime: { value: 0 },
        uIntensity: { value: 0.84 },
        uStyle: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uTime;
        uniform float uIntensity;
        uniform int uStyle;
        varying vec2 vUv;
        float ringGlow(float r, float t, float w) { float d = (r - t) / w; return exp(-(d * d)); }
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float ang = atan(p.y, p.x);
          float outer = ringGlow(r, 0.84, 0.0095);
          float inner = ringGlow(r, 0.62, 0.008);
          float halo = exp(-(r * r) * 4.5) * 0.16;
          vec3 col = vec3(0.0);
          float alpha = 0.0;
          if (uStyle == 1) {
            float softO = ringGlow(r, 0.84, 0.042) * 0.22;
            float softI = ringGlow(r, 0.62, 0.036) * 0.18;
            float scan = 0.88 + 0.12 * sin(ang * 4.0 - uTime * 1.6);
            col = uColorA * (outer * 1.25 + softO) * scan + uColorB * (inner * 1.15 + softI + halo);
            alpha = clamp((outer * 0.82 + inner * 0.68 + softO + halo) * uIntensity, 0.0, 1.0);
          } else {
            float ticks = smoothstep(0.68, 0.96, cos(ang * 24.0 + uTime * 0.42));
            float runeBand = ringGlow(r, 0.73, 0.018) * ticks * 0.48;
            col = uColorA * (outer * 1.18 + runeBand) + uColorB * (inner * 0.95 + halo);
            alpha = clamp((outer * 0.76 + inner * 0.60 + runeBand * 0.48 + halo) * uIntensity, 0.0, 1.0);
          }
          float edge = 1.0 - smoothstep(0.88, 1.0, r);
          gl_FragColor = vec4(col * uIntensity, alpha * edge);
        }
      `,
    });
    const pedGeo = new THREE.PlaneGeometry(4.6, 4.6);
    this.pedestalMesh = new THREE.Mesh(pedGeo, this.pedestalMat);
    this.pedestalMesh.rotation.x = -Math.PI * 0.44;
    this.pedestalMesh.position.set(0, -1.86, -0.45);
    this.pedestalMesh.visible = false;
    this.root.add(this.pedestalMesh);
    this.disposables.push(pedGeo, this.pedestalMat);

    // 1b. Twin soft wide-feathered volumetric side rim atmosphere (never reads as harsh vertical bars on widescreen!)
    const makeCurtain = (hex: string) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(hex) },
          uOpacity: { value: 0.11 },
          uTime: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          precision highp float;
          uniform vec3 uColor;
          uniform float uOpacity;
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            float xf = sin(vUv.x * 3.14159);
            float yf = sin(vUv.y * 3.14159);
            float pulse = 0.88 + 0.12 * sin(uTime * 1.25 + vUv.y * 3.2);
            float soft = xf * xf * xf * yf * yf;
            gl_FragColor = vec4(uColor, soft * uOpacity * pulse);
          }
        `,
      });
    const curGeo = new THREE.PlaneGeometry(3.4, 7.6);
    this.curtainLeftMat = makeCurtain(PRINT_INK.sky);
    this.curtainRightMat = makeCurtain(PRINT_INK.vermilion);
    this.curtainLeftMesh = new THREE.Mesh(curGeo, this.curtainLeftMat);
    this.curtainLeftMesh.position.set(-5.3, 0.1, -2.5);
    this.curtainLeftMesh.rotation.y = 0.35;
    this.curtainLeftMesh.visible = false;
    this.curtainRightMesh = new THREE.Mesh(curGeo, this.curtainRightMat);
    this.curtainRightMesh.position.set(5.3, 0.1, -2.5);
    this.curtainRightMesh.rotation.y = -0.35;
    this.curtainRightMesh.visible = false;
    this.root.add(this.curtainLeftMesh, this.curtainRightMesh);
    this.disposables.push(curGeo, this.curtainLeftMat, this.curtainRightMat);

    // 2. Tear-charge energy leak ray pouring upward out of the ripping foil seam
    this.tearRayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uColor: { value: new THREE.Color(PRINT_INK.vermilion) },
        uIntensity: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform vec3 uColor;
        uniform float uIntensity;
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          if (uIntensity <= 0.002) discard;
          vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
          float r = length(vec2(p.x * 1.25, max(0.0, p.y)));
          float ang = atan(p.x, max(0.05, p.y));
          float rays = 0.55 + 0.45 * sin(ang * 14.0 + uTime * 3.0) * cos(ang * 7.0 - uTime * 1.8);
          float edgeX = smoothstep(0.0, 0.28, vUv.x) * smoothstep(1.0, 0.72, vUv.x);
          float edgeY = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
          float mask = edgeX * edgeX * edgeY;
          float fan = exp(-r * 2.4) * mask;
          float core = exp(-((p.x * 3.2) * (p.x * 3.2) + (p.y * 5.2) * (p.y * 5.2))) * mask;
          float val = (fan * (0.45 + 0.7 * rays) + core * 1.35) * uIntensity;
          vec3 col = mix(uColor, vec3(1.0, 0.96, 0.88), clamp(core * 0.85, 0.0, 1.0));
          gl_FragColor = vec4(col, clamp(val * 0.82, 0.0, 0.92));
        }
      `,
    });
    const rayGeo = new THREE.PlaneGeometry(3.8, 2.5);
    this.tearRayMesh = new THREE.Mesh(rayGeo, this.tearRayMat);
    this.tearRayMesh.position.set(0, 1.95, 0.05);
    this.tearRayMesh.renderOrder = 6;
    this.root.add(this.tearRayMesh);
    this.disposables.push(rayGeo, this.tearRayMat);

    // 3. Expanding 3D Impact Shockwave Ring (fires on rip climax, fake-out break, & slab lock!)
    this.shockMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(PRINT_INK.vermilion) },
        uAccent: { value: new THREE.Color(PRINT_INK.brass) },
        uProgress: { value: 0 },
        uAlpha: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform vec3 uColor;
        uniform vec3 uAccent;
        uniform float uProgress;
        uniform float uAlpha;
        varying vec2 vUv;
        void main() {
          if (uAlpha <= 0.002) discard;
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float rad = 0.08 + uProgress * 0.88;
          float band = exp(-pow((r - rad) / mix(0.055, 0.022, uProgress), 2.0));
          float subRing = exp(-pow((r - rad * 0.82) / 0.018, 2.0)) * 0.45;
          float a = clamp((band + subRing) * uAlpha, 0.0, 0.92);
          vec3 col = mix(uColor, uAccent, clamp(band * 0.75, 0.0, 1.0));
          gl_FragColor = vec4(col, a);
        }
      `,
    });
    const shockGeo = new THREE.PlaneGeometry(6.8, 6.8);
    this.shockMesh = new THREE.Mesh(shockGeo, this.shockMat);
    this.shockMesh.position.set(0, 0, 0.75);
    this.shockMesh.visible = false;
    this.shockMesh.renderOrder = 14;
    this.root.add(this.shockMesh);
    this.disposables.push(shockGeo, this.shockMat);

    // 4. Ultrasonic GEM MT 10 Slab Laser Grading Scan Plane
    this.laserMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(PRINT_INK.sky) },
        uAccent: { value: new THREE.Color(PRINT_INK.vermilion) },
        uScanY: { value: 1.0 },
        uAlpha: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform vec3 uColor;
        uniform vec3 uAccent;
        uniform float uScanY;
        uniform float uAlpha;
        varying vec2 vUv;
        void main() {
          if (uAlpha <= 0.002) discard;
          float dy = vUv.y - uScanY;
          float beam = exp(-pow(dy / 0.018, 2.0));
          float trail = smoothstep(0.16, 0.0, dy) * smoothstep(-0.02, 0.01, dy) * 0.42;
          float grid = 0.5 + 0.5 * sin(vUv.x * 95.0) * sin(vUv.y * 140.0);
          float edgeX = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
          vec3 col = mix(uColor, vec3(1.0), beam * 0.7) + uAccent * trail * grid * 0.5;
          float a = clamp((beam + trail * (0.45 + 0.55 * grid)) * edgeX * uAlpha, 0.0, 0.95);
          gl_FragColor = vec4(col, a);
        }
      `,
    });
    const laserGeo = new THREE.PlaneGeometry(2.58, 3.82);
    this.laserMesh = new THREE.Mesh(laserGeo, this.laserMat);
    this.laserMesh.position.set(0, -0.14, 0.52);
    this.laserMesh.visible = false;
    this.laserMesh.renderOrder = 18;
    this.root.add(this.laserMesh);
    this.disposables.push(laserGeo, this.laserMat);
  }

  private buildDebrisPool(): void {
    const geo = new THREE.BoxGeometry(0.068, 0.068, 0.068);
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    });
    this.debrisMesh = new THREE.InstancedMesh(geo, mat, this.maxDebris);
    this.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debrisMesh.frustumCulled = false;
    this.debrisMesh.renderOrder = 15;

    for (let i = 0; i < this.maxDebris; i++) {
      this.debrisPool.push({
        active: false,
        x: 0,
        y: -99,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        size: 1,
        sx: 1,
        sy: 1,
        sz: 1,
        life: 0,
        maxLife: 1,
        gravity: 2.2,
        r: 1,
        g: 0.3,
        b: 0.5,
      });
      _scale.set(0, 0, 0);
      _m4.compose(_pos.set(0, -99, 0), _quat, _scale);
      this.debrisMesh.setMatrixAt(i, _m4);
      this.debrisMesh.setColorAt(i, _col.setRGB(1, 1, 1));
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
    this.root.add(this.debrisMesh);
    this.disposables.push(geo, mat);
  }

  public emitDebrisBurst(
    wx: number,
    wy: number,
    wz: number,
    opts: { count?: number; dirX?: number; colors?: string[]; isVoxel?: boolean; radial?: boolean } = {},
  ): void {
    const count = opts.count ?? 12;
    const dirX = opts.dirX ?? 1;
    const isVoxel = Boolean(opts.isVoxel);
    const palette = (opts.colors?.length ? opts.colors : [PRINT_INK.vermilion, PRINT_INK.brass, PRINT_INK.sky, '#ffffff']).map(
      (hex) => new THREE.Color(hex),
    );

    for (let i = 0; i < count; i++) {
      const p = this.debrisPool[this.debrisCursor];
      this.debrisCursor = (this.debrisCursor + 1) % this.maxDebris;
      const c = palette[i % palette.length];
      p.active = true;
      p.life = 0;
      p.maxLife = 0.52 + Math.random() * 0.44;
      p.x = wx + (Math.random() - 0.5) * (opts.radial ? 0.9 : 0.2);
      p.y = wy + (Math.random() - 0.5) * (opts.radial ? 1.2 : 0.1);
      p.z = wz + 0.16 + Math.random() * 0.25;

      if (opts.radial) {
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
        const spd = 1.6 + Math.random() * 2.6;
        p.vx = Math.cos(ang) * spd;
        p.vy = Math.sin(ang) * spd + 0.65;
        p.vz = 0.6 + Math.random() * 1.5;
      } else {
        p.vx = dirX * (0.9 + Math.random() * 2.1) + (Math.random() - 0.5) * 1.4;
        p.vy = (isVoxel ? 1.4 : 0.9) + Math.random() * 2.2;
        p.vz = (Math.random() - 0.25) * 1.6;
      }

      p.rx = Math.random() * 6.28;
      p.ry = Math.random() * 6.28;
      p.rz = Math.random() * 6.28;
      p.vrx = (Math.random() - 0.5) * 10;
      p.vry = (Math.random() - 0.5) * 10;
      p.vrz = (Math.random() - 0.5) * 10;
      p.size = isVoxel ? 0.8 + Math.random() * 1.1 : 0.65 + Math.random() * 0.85;
      p.sx = isVoxel ? 1 : 1.55;
      p.sy = isVoxel ? 1 : 0.48;
      p.sz = isVoxel ? 1 : 0.24;
      p.gravity = isVoxel ? 1.7 : 2.8;
      p.r = c.r;
      p.g = c.g;
      p.b = c.b;
    }
  }

  private buildVoxelMatrix(): void {
    const count = this.vCols * this.vRows; // 352 cubes
    const w = 1.94;
    const h = 2.84;
    const cw = w / this.vCols;
    const ch = h / this.vRows;
    const geo = new THREE.BoxGeometry(cw * 0.88, ch * 0.88, cw * 0.88);
    this.voxelMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.3,
      metalness: 0.15,
      transparent: true,
      opacity: 1,
    });
    this.voxelMesh = new THREE.InstancedMesh(geo, this.voxelMat, count);
    this.voxelMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.voxelMesh.frustumCulled = false;
    this.voxelMesh.visible = false;
    this.voxelMesh.renderOrder = 12;

    for (let r = 0; r < this.vRows; r++) {
      for (let c = 0; c < this.vCols; c++) {
        const idx = r * this.vCols + c;
        const bx = (c + 0.5 - this.vCols * 0.5) * cw;
        const by = (r + 0.5 - this.vRows * 0.5) * ch;
        const dist = Math.hypot(bx, by);
        const ang = Math.atan2(by, bx);
        const s1 = seededRand(idx * 3.1 + 1.7);
        const s2 = seededRand(idx * 5.3 + 9.2);
        const s3 = seededRand(idx * 7.9 + 4.1);
        this.voxels.push({
          bx,
          by,
          ex: bx + Math.cos(ang) * (0.18 + s1 * 0.52) + (s2 - 0.5) * 0.24,
          ey: by + Math.sin(ang) * (0.16 + s2 * 0.48) + (s3 - 0.5) * 0.22,
          ez: (s1 - 0.34) * 1.55 + (1.2 - dist) * 0.36,
          rx: (s1 - 0.5) * 10,
          ry: (s2 - 0.5) * 10,
          rz: (s3 - 0.5) * 7,
          delay: (1 - r / this.vRows) * 0.15 + s3 * 0.05,
          tx: bx * 0.96,
          ty: by * 0.96,
          srcR: 0.9,
          srcG: 0.3,
          srcB: 0.5,
          dstR: 0.9,
          dstG: 0.3,
          dstB: 0.5,
        });
        _m4.identity();
        this.voxelMesh.setMatrixAt(idx, _m4);
        this.voxelMesh.setColorAt(idx, _col.setRGB(1, 1, 1));
      }
    }
    this.voxelMesh.instanceMatrix.needsUpdate = true;
    if (this.voxelMesh.instanceColor) this.voxelMesh.instanceColor.needsUpdate = true;
    this.root.add(this.voxelMesh);
    this.disposables.push(geo, this.voxelMat);
  }

  public triggerVoxelRebuild(
    packCanvas: HTMLCanvasElement | null,
    targetCanvas: HTMLCanvasElement | null,
    accentHex: string,
    onConverged?: () => void,
  ): void {
    const src = sampleCanvasGrid(packCanvas, this.vCols, this.vRows);
    const dst = sampleCanvasGrid(targetCanvas, this.vCols, this.vRows);
    const acc = new THREE.Color(accentHex);

    for (let i = 0; i < this.voxels.length; i++) {
      const v = this.voxels[i];
      v.srcR = src[i * 3] * 0.35 + dst[i * 3] * 0.55 + acc.r * 0.1;
      v.srcG = src[i * 3 + 1] * 0.35 + dst[i * 3 + 1] * 0.55 + acc.g * 0.1;
      v.srcB = src[i * 3 + 2] * 0.35 + dst[i * 3 + 2] * 0.55 + acc.b * 0.1;
      v.dstR = dst[i * 3];
      v.dstG = dst[i * 3 + 1];
      v.dstB = dst[i * 3 + 2];
    }

    this.voxelAnim.active = true;
    this.voxelAnim.age = 0;
    this.voxelAnim.firedConverged = false;
    this.voxelAnim.onConverged = onConverged ?? null;
    this.voxelMesh.visible = true;
    this.voxelMat.opacity = 1;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
    this.triggerShockwave(accentHex, PRINT_INK.sky);
  }

  private buildLightningSystem(): void {
    for (let b = 0; b < 3; b++) {
      const vertCount = (this.boltSegs + 1) * 2;
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(vertCount * 3);
      const uvs = new Float32Array(vertCount * 2);
      const idx: number[] = [];
      for (let i = 0; i <= this.boltSegs; i++) {
        const t = i / this.boltSegs;
        uvs[i * 4] = 0;
        uvs[i * 4 + 1] = t;
        uvs[i * 4 + 2] = 1;
        uvs[i * 4 + 3] = t;
        if (i < this.boltSegs) {
          const a = i * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(idx);

      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        uniforms: {
          uCoreColor: { value: new THREE.Color('#ffffff') },
          uEdgeColor: { value: new THREE.Color(PRINT_INK.sky) },
          uAlpha: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          precision highp float;
          uniform vec3 uCoreColor;
          uniform vec3 uEdgeColor;
          uniform float uAlpha;
          varying vec2 vUv;
          void main() {
            if (uAlpha <= 0.002) discard;
            float d = abs(vUv.x - 0.5) * 2.0;
            float core = exp(-(d * d) * 14.0);
            float halo = exp(-(d * d) * 2.8);
            float tip = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));
            vec3 col = mix(uEdgeColor * 1.4, uCoreColor * 1.8, core);
            gl_FragColor = vec4(col, clamp((halo * 0.85 + core * 0.55) * tip * uAlpha, 0.0, 1.0));
          }
        `,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 16;
      this.root.add(mesh);
      this.bolts.push({
        mesh,
        geo,
        mat,
        active: false,
        delay: 0,
        age: 0,
        duration: 0.45,
        seed: b * 17.3 + 1.1,
        start: new THREE.Vector3(),
        end: new THREE.Vector3(),
        width: 0.16,
      });
      this.disposables.push(geo, mat);
    }

    // Heroine Alpha Silhouette Flash Plane (reuses card's near alpha texture!)
    this.silMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      toneMapped: false,
      uniforms: {
        uNearTex: { value: null },
        uColor: { value: new THREE.Color(PRINT_INK.vermilion) },
        uAlpha: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform sampler2D uNearTex;
        uniform vec3 uColor;
        uniform float uAlpha;
        varying vec2 vUv;
        void main() {
          if (uAlpha <= 0.002) discard;
          float m = texture2D(uNearTex, vUv).a;
          float edgeMask = smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x)
                         * smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
          float mL = texture2D(uNearTex, vUv + vec2(-0.008, 0.0)).a;
          float mR = texture2D(uNearTex, vUv + vec2(0.008, 0.0)).a;
          float mU = texture2D(uNearTex, vUv + vec2(0.0, 0.008)).a;
          float mD = texture2D(uNearTex, vUv + vec2(0.0, -0.008)).a;
          float rim = clamp((abs(mL - mR) + abs(mU - mD)) * 2.4, 0.0, 1.0);
          float body = smoothstep(0.35, 0.75, m);
          float val = (body * 0.35 + rim * 1.45) * edgeMask;
          vec3 col = mix(uColor, vec3(1.0, 0.95, 0.85), rim * 0.65);
          gl_FragColor = vec4(col, clamp(val * uAlpha, 0.0, 0.9));
        }
      `,
    });
    const silGeo = new THREE.PlaneGeometry(3.5, 4.9);
    this.silMesh = new THREE.Mesh(silGeo, this.silMat);
    this.silMesh.position.set(0, 0.08, -0.75);
    this.silMesh.visible = false;
    this.silMesh.renderOrder = 3;
    this.root.add(this.silMesh);
    this.disposables.push(silGeo, this.silMat);
  }

  private rebuildBolt(bolt: BoltItem, jitterSeed: number): void {
    const posAttr = bolt.geo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const N = this.boltSegs;
    let ptr = 0;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      _tmpA.lerpVectors(bolt.start, bolt.end, t);
      const env = Math.sin(t * Math.PI);
      _tmpA.x += (seededRand(bolt.seed + i * 3.7 + jitterSeed * 19.1) - 0.5) * 0.72 * env;
      _tmpA.y += (seededRand(bolt.seed + i * 5.1 + jitterSeed * 11.7) - 0.5) * 0.18 * env;
      _tmpA.z += (seededRand(bolt.seed + i * 8.3 + jitterSeed * 7.3) - 0.5) * 0.42 * env;
      const hw = bolt.width * (0.42 + 0.58 * (1 - t * 0.55));
      arr[ptr++] = _tmpA.x - hw;
      arr[ptr++] = _tmpA.y;
      arr[ptr++] = _tmpA.z;
      arr[ptr++] = _tmpA.x + hw;
      arr[ptr++] = _tmpA.y;
      arr[ptr++] = _tmpA.z;
    }
    posAttr.needsUpdate = true;
  }

  public triggerLightning(
    color: string = PRINT_INK.sky,
    accent: string = PRINT_INK.vermilion,
    heroNearTex?: THREE.Texture | null,
  ): void {
    const starts = [
      new THREE.Vector3(-0.32, 3.6, 0.45),
      new THREE.Vector3(1.15, 3.5, 0.55),
      new THREE.Vector3(-1.25, 3.4, 0.5),
    ];
    const ends = [
      new THREE.Vector3(0.04, -0.5, 0.5),
      new THREE.Vector3(0.42, -1.0, 0.35),
      new THREE.Vector3(-0.48, -0.95, 0.4),
    ];
    this.bolts.forEach((bolt, i) => {
      bolt.active = true;
      bolt.delay = i * 0.1;
      bolt.age = 0;
      bolt.duration = 0.44;
      bolt.start.copy(starts[i]);
      bolt.end.copy(ends[i]);
      bolt.width = i === 0 ? 0.2 : 0.14;
      bolt.mat.uniforms.uEdgeColor.value.set(i === 1 ? accent : color);
      bolt.mesh.visible = false;
    });

    if (heroNearTex) {
      this.silMat.uniforms.uNearTex.value = heroNearTex;
      this.silMat.uniforms.uColor.value.set(accent);
      this.silAnim.active = true;
      this.silAnim.age = 0;
      this.silMesh.visible = true;
    }

    this.shakeIntensity = Math.max(this.shakeIntensity, 0.34);
    this.triggerShockwave(color, accent);
    this.emitDebrisBurst(0, 0.2, 0.4, { count: 28, radial: true, colors: [color, accent, '#ffffff'] });
  }

  private buildSlashRupture(): void {
    this.slashArcMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
      uniforms: {
        uColor: { value: new THREE.Color(PRINT_INK.vermilion) },
        uCore: { value: new THREE.Color(PRINT_INK.paper) },
        uProgress: { value: 0 },
        uAlpha: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform vec3 uColor;
        uniform vec3 uCore;
        uniform float uProgress;
        uniform float uAlpha;
        varying vec2 vUv;
        void main() {
          if (uAlpha <= 0.002) discard;
          float head = smoothstep(uProgress + 0.06, uProgress - 0.14, vUv.x);
          float tail = smoothstep(max(0.0, uProgress - 0.62), max(0.02, uProgress - 0.12), vUv.x);
          float span = head * tail;
          float arch = sin(vUv.x * 3.14159) * 0.24;
          float dy = abs((vUv.y - 0.5) - arch * 0.65);
          float width = mix(0.02, 0.22, pow(max(0.0001, sin(vUv.x * 3.14159)), 0.7));
          float blade = exp(-pow(dy / max(width, 0.005), 2.0) * 5.2);
          float core = exp(-pow(dy / max(width * 0.28, 0.003), 2.0) * 8.0);
          float a = clamp((blade * 0.92 + core * 0.85) * span * uAlpha, 0.0, 1.0);
          vec3 col = mix(uColor * 1.35, uCore * 1.65, clamp(core, 0.0, 1.0));
          gl_FragColor = vec4(col, a);
        }
      `,
    });
    const arcGeo = new THREE.PlaneGeometry(5.6, 1.75);
    this.slashArcMesh = new THREE.Mesh(arcGeo, this.slashArcMat);
    this.slashArcMesh.rotation.z = 0.54; // 31° diagonal Iaido cut!
    this.slashArcMesh.position.set(0, 0.06, 0.78);
    this.slashArcMesh.visible = false;
    this.slashArcMesh.renderOrder = 17;
    this.root.add(this.slashArcMesh);

    this.riftMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
      uniforms: {
        uColor: { value: new THREE.Color(PRINT_INK.vermilion) },
        uAlpha: { value: 0 },
        uWidth: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform vec3 uColor;
        uniform float uAlpha;
        uniform float uWidth;
        varying vec2 vUv;
        void main() {
          if (uAlpha <= 0.002) discard;
          float endFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
          float dy = abs(vUv.y - 0.5) * 2.0;
          float core = exp(-pow(dy / max(0.08 * uWidth, 0.008), 2.0) * 6.0);
          float halo = exp(-pow(dy / max(0.45 * uWidth, 0.04), 2.0) * 2.5);
          vec3 col = mix(uColor * 1.35, vec3(1.0, 0.96, 0.88), core);
          gl_FragColor = vec4(col, clamp((core + halo * 0.58) * endFade * uAlpha, 0.0, 1.0));
        }
      `,
    });
    const riftGeo = new THREE.PlaneGeometry(4.6, 0.54);
    this.riftMesh = new THREE.Mesh(riftGeo, this.riftMat);
    this.riftMesh.rotation.z = 0.54;
    this.riftMesh.position.set(0, 0.06, 0.72);
    this.riftMesh.visible = false;
    this.riftMesh.renderOrder = 16;
    this.root.add(this.riftMesh);

    const spGeo = new THREE.BoxGeometry(0.32, 0.024, 0.024);
    const spMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.96, toneMapped: false });
    this.slashSparksMesh = new THREE.InstancedMesh(spGeo, spMat, this.slashSparkCount);
    this.slashSparksMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.slashSparksMesh.frustumCulled = false;
    this.slashSparksMesh.visible = false;
    this.slashSparksMesh.renderOrder = 17;
    this.root.add(this.slashSparksMesh);
    for (let i = 0; i < this.slashSparkCount; i++) {
      this.slashSparks.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.5, r: 1, g: 0.3, b: 0.4 });
    }
    this.disposables.push(arcGeo, this.slashArcMat, riftGeo, this.riftMat, spGeo, spMat);
  }

  public triggerSlashRupture(color: string = PRINT_INK.vermilion, accent: string = PRINT_INK.brass): void {
    this.slashAnim.active = true;
    this.slashAnim.age = 0;
    this.slashArcMesh.visible = true;
    this.riftMesh.visible = true;
    this.slashSparksMesh.visible = true;
    this.slashArcMat.uniforms.uColor.value.set(color);
    this.slashArcMat.uniforms.uCore.value.set(accent);
    this.riftMat.uniforms.uColor.value.set(color);

    const cMain = new THREE.Color(color);
    const cAcc = new THREE.Color(accent);
    const cW = new THREE.Color('#ffffff');
    const cosA = Math.cos(0.54);
    const sinA = Math.sin(0.54);

    for (let i = 0; i < this.slashSparkCount; i++) {
      const s = this.slashSparks[i];
      const u = (i / this.slashSparkCount) * 2 - 1;
      const r1 = seededRand(i * 4.7 + 1.3);
      const r2 = seededRand(i * 9.1 + 2.9);
      const sign = i % 2 === 0 ? 1 : -1;
      const spd = 2.6 + r1 * 4.8;
      s.active = true;
      s.x = u * 1.45 * cosA;
      s.y = 0.06 + u * 1.45 * sinA;
      s.z = 0.65 + (r2 - 0.5) * 0.25;
      s.vx = sign * cosA * spd + (r2 - 0.5) * 1.1;
      s.vy = sign * sinA * spd + (r1 - 0.3) * 1.2;
      s.vz = (r2 - 0.35) * 1.8;
      s.life = 0;
      s.maxLife = 0.36 + r1 * 0.34;
      const pick = i % 4 === 0 ? cW : i % 2 === 0 ? cAcc : cMain;
      s.r = pick.r;
      s.g = pick.g;
      s.b = pick.b;
    }

    this.shakeIntensity = Math.max(this.shakeIntensity, 0.32);
    this.triggerShockwave(color, accent);
  }

  private buildCrystalShatter(): void {
    this.crossMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
      uniforms: {
        uColor: { value: new THREE.Color(PRINT_INK.brass) },
        uAlpha: { value: 0 },
        uSpread: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform vec3 uColor;
        uniform float uAlpha;
        uniform float uSpread;
        varying vec2 vUv;
        void main() {
          if (uAlpha <= 0.002) discard;
          vec2 p = vUv * 2.0 - 1.0;
          float lim = max(0.05, uSpread);
          float hArm = exp(-abs(p.y) * 26.0) * smoothstep(lim, lim * 0.2, abs(p.x));
          float vArm = exp(-abs(p.x) * 26.0) * smoothstep(lim, lim * 0.2, abs(p.y));
          float core = exp(-dot(p, p) * 18.0);
          float v = clamp((hArm + vArm) * 0.95 + core * 1.35, 0.0, 1.0);
          vec3 col = mix(uColor * 1.35, vec3(1.0, 0.96, 0.84), clamp(core, 0.0, 1.0));
          gl_FragColor = vec4(col, v * uAlpha);
        }
      `,
    });
    const crossGeo = new THREE.PlaneGeometry(3.4, 4.2);
    this.crossMesh = new THREE.Mesh(crossGeo, this.crossMat);
    this.crossMesh.position.set(0, 0, 0.72);
    this.crossMesh.visible = false;
    this.crossMesh.renderOrder = 16;
    this.root.add(this.crossMesh);

    const shardGeo = new THREE.OctahedronGeometry(0.155, 0);
    this.shardMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      metalness: 0.82,
      roughness: 0.16,
      transparent: true,
      opacity: 1,
    });
    this.shardMesh = new THREE.InstancedMesh(shardGeo, this.shardMat, this.shardCount);
    this.shardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shardMesh.frustumCulled = false;
    this.shardMesh.visible = false;
    this.shardMesh.renderOrder = 17;
    this.root.add(this.shardMesh);

    for (let i = 0; i < this.shardCount; i++) {
      this.shards.push({
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        sx: 1,
        sy: 1,
        sz: 1,
      });
    }
    this.disposables.push(crossGeo, this.crossMat, shardGeo, this.shardMat);
  }

  public triggerCrystalShatter(color: string = PRINT_INK.brass, accent: string = PRINT_INK.vermilion, onReveal?: () => void): void {
    this.shatterAnim.active = true;
    this.shatterAnim.age = 0;
    this.shatterAnim.firedReveal = false;
    this.shatterAnim.onReveal = onReveal ?? null;
    this.crossMesh.visible = true;
    this.shardMesh.visible = true;
    this.shardMat.opacity = 1;
    this.crossMat.uniforms.uColor.value.set(color);

    const cGold = new THREE.Color(color);
    const cAcc = new THREE.Color(accent);
    const cObs = new THREE.Color('#221e24');

    for (let i = 0; i < this.shardCount; i++) {
      const s = this.shards[i];
      const r1 = seededRand(i * 3.7 + 0.5);
      const r2 = seededRand(i * 6.3 + 4.1);
      const r3 = seededRand(i * 8.9 + 1.9);
      const col = i % 6;
      const row = Math.floor(i / 6);
      const bx = ((col + 0.5) / 6 - 0.5) * 1.95;
      const by = ((row + 0.5) / 12 - 0.5) * 2.85;
      const ang = Math.atan2(by, bx) + (r1 - 0.5) * 0.45;
      const radialSpd = 1.9 + Math.hypot(bx, by) * 1.9 + r2 * 2.3;
      s.x = bx;
      s.y = by;
      s.z = 0.25 + r3 * 0.2;
      s.vx = Math.cos(ang) * radialSpd;
      s.vy = Math.sin(ang) * radialSpd + 1.0;
      s.vz = 1.1 + r1 * 2.5;
      s.rx = r1 * 6.28;
      s.ry = r2 * 6.28;
      s.rz = r3 * 6.28;
      s.vrx = (r1 - 0.5) * 14;
      s.vry = (r2 - 0.5) * 14;
      s.vrz = (r3 - 0.5) * 12;
      s.sx = 0.52 + r1 * 0.9;
      s.sy = 1.1 + r2 * 1.3;
      s.sz = 0.24 + r3 * 0.28;
      const pick = i % 4 === 0 ? cAcc : i % 2 === 0 ? cGold : cObs;
      this.shardMesh.setColorAt(i, pick);
    }
    if (this.shardMesh.instanceColor) this.shardMesh.instanceColor.needsUpdate = true;

    this.shakeIntensity = Math.max(this.shakeIntensity, 0.34);
    this.triggerShockwave(color, accent);
  }

  private buildVortexGate(): void {
    this.tendrilMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
      uniforms: {
        uColor: { value: new THREE.Color(PRINT_INK.sky) },
        uCore: { value: new THREE.Color('#ffffff') },
        uPhase: { value: 0 },
        uAlpha: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform vec3 uColor;
        uniform vec3 uCore;
        uniform float uPhase;
        uniform float uAlpha;
        varying vec2 vUv;
        void main() {
          if (uAlpha <= 0.002) discard;
          float pulse = exp(-pow((vUv.x - uPhase) * 3.8, 2.0));
          float across = sin(vUv.y * 3.14159);
          float tipFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
          float a = clamp((0.36 + pulse * 0.9) * across * across * tipFade * uAlpha, 0.0, 1.0);
          vec3 col = mix(uColor * 1.3, uCore * 1.6, clamp(pulse, 0.0, 1.0));
          gl_FragColor = vec4(col, a);
        }
      `,
    });
    this.disposables.push(this.tendrilMat);

    for (let k = 0; k < this.tendrilCount; k++) {
      const segs = this.tendrilSegs;
      const positions = new Float32Array((segs + 1) * 2 * 3);
      const uvs = new Float32Array((segs + 1) * 2 * 2);
      const indices: number[] = [];
      const baseAng = (k / this.tendrilCount) * Math.PI * 2;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const rad = (1 - t) * 3.1;
        const ang = baseAng + t * 2.2;
        const cx = Math.cos(ang) * rad;
        const cy = Math.sin(ang) * rad;
        const cz = (1 - t) * 0.45 + 0.55;
        const halfW = 0.045 + Math.sin(t * Math.PI) * 0.13;
        const nx = -Math.sin(ang) * halfW;
        const ny = Math.cos(ang) * halfW;
        const vi = i * 6;
        positions[vi] = cx - nx;
        positions[vi + 1] = cy - ny;
        positions[vi + 2] = cz;
        positions[vi + 3] = cx + nx;
        positions[vi + 4] = cy + ny;
        positions[vi + 5] = cz;
        const ui = i * 4;
        uvs[ui] = t;
        uvs[ui + 1] = 0;
        uvs[ui + 2] = t;
        uvs[ui + 3] = 1;
        if (i < segs) {
          const a = i * 2;
          indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      const mesh = new THREE.Mesh(geo, this.tendrilMat);
      mesh.visible = false;
      mesh.renderOrder = 16;
      this.root.add(mesh);
      this.tendrils.push(mesh);
      this.disposables.push(geo);
    }

    const starGeo = new THREE.OctahedronGeometry(0.082, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.96, toneMapped: false });
    this.starMesh = new THREE.InstancedMesh(starGeo, starMat, this.starCount);
    this.starMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.starMesh.frustumCulled = false;
    this.starMesh.visible = false;
    this.starMesh.renderOrder = 17;
    this.root.add(this.starMesh);
    for (let i = 0; i < this.starCount; i++) {
      this.stars.push({ ang: 0, spd: 3, zSpd: 1, r: 1, g: 1, b: 1 });
    }
    this.disposables.push(starGeo, starMat);
  }

  public triggerVortexImplosion(
    color: string = PRINT_INK.sky,
    coreColor: string = PRINT_INK.vermilion,
    onImplosionPop?: () => void,
  ): void {
    this.vortexAnim.active = true;
    this.vortexAnim.age = 0;
    this.vortexAnim.firedPop = false;
    this.vortexAnim.onImplosionPop = onImplosionPop ?? null;
    this.tendrilMat.uniforms.uColor.value.set(color);
    this.tendrilMat.uniforms.uCore.value.set(coreColor);
    for (const m of this.tendrils) {
      m.visible = true;
      m.rotation.z = 0;
      m.scale.set(1, 1, 1);
    }
    this.starMesh.visible = false;

    const cMain = new THREE.Color(color);
    const cCore = new THREE.Color(coreColor);
    for (let i = 0; i < this.starCount; i++) {
      const s = this.stars[i];
      const r1 = seededRand(i * 5.1 + 1.2);
      const r2 = seededRand(i * 7.7 + 3.8);
      const laneAng = ((i % 8) / 8) * Math.PI * 2;
      s.ang = laneAng + (r1 - 0.5) * 0.14;
      s.spd = 2.4 + r2 * 4.2;
      s.zSpd = 0.6 + r1 * 1.9;
      const pick = i % 3 === 0 ? cCore : cMain;
      s.r = pick.r;
      s.g = pick.g;
      s.b = pick.b;
    }
  }

  private buildNitrogenMistPool(): void {
    const geo = new THREE.PlaneGeometry(0.46, 0.46);
    const alphas = new Float32Array(this.maxMist);
    this.mistAlphaAttr = new THREE.InstancedBufferAttribute(alphas, 1);
    this.mistAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aAlpha', this.mistAlphaAttr);

    this.mistMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color('#eef7ff') },
      },
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          vUv = uv;
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.002) discard;
          vec2 p = vUv * 2.0 - 1.0;
          float r2 = dot(p, p);
          float wisp = exp(-r2 * 3.2) * (0.78 + 0.22 * sin(p.x * 5.0 + p.y * 4.0));
          float edge = smoothstep(1.0, 0.2, sqrt(r2));
          float alpha = wisp * edge * vAlpha;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });

    this.mistMesh = new THREE.InstancedMesh(geo, this.mistMat, this.maxMist);
    this.mistMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mistMesh.frustumCulled = false;
    this.mistMesh.renderOrder = 14;

    _scale.set(0, 0, 0);
    _m4.compose(_pos.set(0, -99, 0), _quat, _scale);
    for (let i = 0; i < this.maxMist; i++) {
      this.mistPool.push({
        active: false,
        x: 0,
        y: -99,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rot: 0,
        vrot: 0,
        startSize: 0.4,
        endSize: 1.5,
        life: 0,
        maxLife: 0.75,
        peakAlpha: 0.26,
      });
      this.mistMesh.setMatrixAt(i, _m4);
    }
    this.mistMesh.instanceMatrix.needsUpdate = true;
    this.root.add(this.mistMesh);
    this.disposables.push(geo, this.mistMat);
  }

  /** Emits delicate cold nitrogen vapor wisps escaping the torn foil seam */
  public emitNitrogenMist(
    x: number,
    y: number,
    z: number,
    dirX = 0,
    intensity = 0.7,
    count = 3,
  ): void {
    const strength = Math.max(0.15, Math.min(1.2, intensity));
    for (let i = 0; i < count; i++) {
      const idx = this.mistCursor;
      this.mistCursor = (this.mistCursor + 1) % this.maxMist;
      const m = this.mistPool[idx];
      const r1 = seededRand(this.time * 43 + idx * 5.7 + i * 1.9);
      const r2 = seededRand(this.time * 67 + idx * 9.1 + i * 3.3);
      const r3 = seededRand(this.time * 29 + idx * 13.7 + i * 7.1);
      m.active = true;
      m.x = x + (r1 - 0.5) * 0.24;
      m.y = y + (r2 - 0.5) * 0.08;
      m.z = z + 0.06 + r3 * 0.12;
      m.vx = dirX * (0.45 + r1 * 0.55) + (r2 - 0.5) * 0.65;
      m.vy = 0.55 + r3 * 0.85 * strength;
      m.vz = 0.35 + r1 * 0.55;
      m.rot = r2 * Math.PI * 2;
      m.vrot = (r3 - 0.5) * 1.9;
      m.startSize = 0.32 + r1 * 0.22;
      m.endSize = 1.25 + r2 * 0.95 * strength;
      m.life = 0;
      m.maxLife = 0.52 + r3 * 0.44;
      m.peakAlpha = (this.isDarkStudio ? 0.3 : 0.24) * strength;
    }
  }

  public triggerShockwave(color: string = PRINT_INK.vermilion, accent: string = PRINT_INK.brass): void {
    this.shockMat.uniforms.uColor.value.set(color);
    this.shockMat.uniforms.uAccent.value.set(accent);
    this.shockAnim.active = true;
    this.shockAnim.age = 0;
    this.shockMesh.visible = true;
  }

  public triggerLaserGradeScan(color: string = PRINT_INK.sky, accent: string = PRINT_INK.vermilion): void {
    this.laserMat.uniforms.uColor.value.set(color);
    this.laserMat.uniforms.uAccent.value.set(accent);
    this.laserAnim.active = true;
    this.laserAnim.age = 0;
    this.laserMesh.visible = true;
  }

  public setTearCharge(progress: number, color: string = PRINT_INK.vermilion): void {
    this.tearRayMat.uniforms.uColor.value.set(color);
    const intensity = progress > 0.04 ? Math.min(1.15, Math.pow(progress, 1.2) * 1.15) : 0;
    this.tearRayMat.uniforms.uIntensity.value = intensity;
  }

  public clearTransient(): void {
    this.voxelAnim.active = false;
    this.voxelMesh.visible = false;
    this.silAnim.active = false;
    this.silMesh.visible = false;
    this.slashAnim.active = false;
    this.slashArcMesh.visible = false;
    this.riftMesh.visible = false;
    this.slashSparksMesh.visible = false;
    this.shatterAnim.active = false;
    this.crossMesh.visible = false;
    this.shardMesh.visible = false;
    this.vortexAnim.active = false;
    for (const m of this.tendrils) m.visible = false;
    this.starMesh.visible = false;
    this.shockAnim.active = false;
    this.shockMesh.visible = false;
    this.laserAnim.active = false;
    this.laserMesh.visible = false;
    this.tearRayMat.uniforms.uIntensity.value = 0;
    for (const b of this.bolts) {
      b.active = false;
      b.mesh.visible = false;
    }
    for (let i = 0; i < this.maxMist; i++) {
      this.mistPool[i].active = false;
      this.mistAlphaAttr.setX(i, 0);
    }
    this.mistAlphaAttr.needsUpdate = true;
    this.shakeIntensity = 0;
  }

  public update(dt: number): void {
    this.time += dt;
    this.pedestalMat.uniforms.uTime.value = this.time;
    this.curtainLeftMat.uniforms.uTime.value = this.time;
    this.curtainRightMat.uniforms.uTime.value = this.time;
    this.tearRayMat.uniforms.uTime.value = this.time;

    if (this.shakeIntensity > 0.001) {
      this.shakeIntensity *= Math.exp(-9.5 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    if (this.tearRayMat.uniforms.uIntensity.value > 0.002) {
      this.tearRayMat.uniforms.uIntensity.value *= Math.exp(-3.4 * dt);
    }

    // Shockwave Ring
    if (this.shockAnim.active) {
      this.shockAnim.age += dt;
      const u = this.shockAnim.age / this.shockAnim.duration;
      if (u >= 1) {
        this.shockAnim.active = false;
        this.shockMesh.visible = false;
      } else {
        this.shockMat.uniforms.uProgress.value = easeOutExpo(u);
        this.shockMat.uniforms.uAlpha.value = Math.pow(1 - u, 1.65) * (this.isDarkStudio ? 0.95 : 0.72);
      }
    }

    // Laser Grade Scan
    if (this.laserAnim.active) {
      this.laserAnim.age += dt;
      const u = this.laserAnim.age / this.laserAnim.duration;
      if (u >= 1) {
        this.laserAnim.active = false;
        this.laserMesh.visible = false;
      } else {
        this.laserMat.uniforms.uScanY.value = 1.02 - u * 1.06;
        const env = u < 0.12 ? u / 0.12 : u > 0.82 ? (1 - u) / 0.18 : 1;
        this.laserMat.uniforms.uAlpha.value = env * 0.92;
      }
    }

    // Pooled Debris Particles
    let debrisDirty = false;
    for (let i = 0; i < this.maxDebris; i++) {
      const p = this.debrisPool[i];
      if (!p.active) continue;
      debrisDirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _scale.set(0, 0, 0);
        _m4.compose(_pos.set(0, -99, 0), _quat, _scale);
        this.debrisMesh.setMatrixAt(i, _m4);
        continue;
      }
      const u = p.life / p.maxLife;
      p.vy -= p.gravity * dt;
      p.vx *= Math.exp(-1.7 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;
      p.rz += p.vrz * dt;
      const s = p.size * (1 - u * u);
      _pos.set(p.x, p.y, p.z);
      _euler.set(p.rx, p.ry, p.rz);
      _quat.setFromEuler(_euler);
      _scale.set(s * p.sx, s * p.sy, s * p.sz);
      _m4.compose(_pos, _quat, _scale);
      this.debrisMesh.setMatrixAt(i, _m4);
      this.debrisMesh.setColorAt(i, _col.setRGB(p.r, p.g, p.b));
    }
    if (debrisDirty) {
      this.debrisMesh.instanceMatrix.needsUpdate = true;
      if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
    }

    // Translucent Nitrogen Vapor Mist Pool
    let mistDirty = false;
    for (let i = 0; i < this.maxMist; i++) {
      const m = this.mistPool[i];
      if (!m.active) continue;
      mistDirty = true;
      m.life += dt;
      if (m.life >= m.maxLife) {
        m.active = false;
        this.mistAlphaAttr.setX(i, 0);
        _scale.set(0, 0, 0);
        _m4.compose(_pos.set(0, -99, 0), _quat, _scale);
        this.mistMesh.setMatrixAt(i, _m4);
        continue;
      }
      const u = m.life / m.maxLife;
      const drag = Math.exp(-2.6 * dt);
      m.vx *= drag;
      m.vy = m.vy * Math.exp(-1.8 * dt) + 0.24 * dt;
      m.vz *= drag;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
      m.rot += m.vrot * dt;
      const s = m.startSize + (m.endSize - m.startSize) * easeOutExpo(u);
      const env = u < 0.18 ? u / 0.18 : Math.pow(1 - (u - 0.18) / 0.82, 1.55);
      this.mistAlphaAttr.setX(i, m.peakAlpha * env);
      _pos.set(m.x, m.y, m.z);
      _euler.set(0, 0, m.rot);
      _quat.setFromEuler(_euler);
      _scale.set(s, s, 1);
      _m4.compose(_pos, _quat, _scale);
      this.mistMesh.setMatrixAt(i, _m4);
    }
    if (mistDirty) {
      this.mistMesh.instanceMatrix.needsUpdate = true;
      this.mistAlphaAttr.needsUpdate = true;
    }

    // 352-Cube Voxel Matrix
    if (this.voxelAnim.active) {
      this.voxelAnim.age += dt;
      const tNorm = Math.min(1, this.voxelAnim.age / this.voxelAnim.duration);
      for (let i = 0; i < this.voxels.length; i++) {
        const v = this.voxels[i];
        const lt = Math.max(0, Math.min(1, (tNorm - v.delay * 0.6) / (1 - v.delay * 0.6)));
        let px: number;
        let py: number;
        let pz: number;
        let rotAmp: number;
        let sc: number;
        let cm: number;
        if (lt < 0.44) {
          const p = easeOutExpo(lt / 0.44);
          px = v.bx + (v.ex - v.bx) * p;
          py = v.by + (v.ey - v.by) * p;
          pz = v.ez * p;
          rotAmp = p * 1.1;
          sc = 1 + Math.sin(p * Math.PI) * 0.24;
          cm = Math.min(1, p * 0.72);
        } else {
          const p = easeInOutCubic((lt - 0.44) / 0.56);
          px = v.ex + (v.tx - v.ex) * p;
          py = v.ey + (v.ty - v.ey) * p;
          pz = v.ez * (1 - p);
          rotAmp = (1 - p) * 1.1;
          sc = 1 + (1 - p) * 0.14;
          cm = 0.72 + p * 0.28;
        }
        _pos.set(px, py, pz);
        _euler.set(v.rx * rotAmp * 0.3, v.ry * rotAmp * 0.3, v.rz * rotAmp * 0.2);
        _quat.setFromEuler(_euler);
        _scale.set(sc, sc, sc * (1 - cm * 0.55));
        _m4.compose(_pos, _quat, _scale);
        this.voxelMesh.setMatrixAt(i, _m4);
        this.voxelMesh.setColorAt(
          i,
          _col.setRGB(
            v.srcR + (v.dstR - v.srcR) * cm,
            v.srcG + (v.dstG - v.srcG) * cm,
            v.srcB + (v.dstB - v.srcB) * cm,
          ),
        );
      }
      this.voxelMesh.instanceMatrix.needsUpdate = true;
      if (this.voxelMesh.instanceColor) this.voxelMesh.instanceColor.needsUpdate = true;

      if (tNorm >= 0.85 && !this.voxelAnim.firedConverged) {
        this.voxelAnim.firedConverged = true;
        this.voxelAnim.onConverged?.();
      }
      if (tNorm >= 0.85) {
        this.voxelMat.opacity = Math.max(0, 1 - (tNorm - 0.85) / 0.15);
      }
      if (tNorm >= 1) {
        this.voxelAnim.active = false;
        this.voxelMesh.visible = false;
      }
    }

    // 3D Fractal Lightning Bolts (24fps stepped crackling)
    for (const bolt of this.bolts) {
      if (!bolt.active) continue;
      if (bolt.delay > 0) {
        bolt.delay -= dt;
        continue;
      }
      bolt.age += dt;
      if (bolt.age >= bolt.duration) {
        bolt.active = false;
        bolt.mesh.visible = false;
        continue;
      }
      bolt.mesh.visible = true;
      const u = bolt.age / bolt.duration;
      this.rebuildBolt(bolt, Math.floor(bolt.age * 24));
      bolt.mat.uniforms.uAlpha.value =
        u < 0.25 ? 0.78 + 0.22 * Math.sin(u * 60) : Math.pow(1 - (u - 0.25) / 0.75, 1.5);
    }

    // Heroine Silhouette Flash
    if (this.silAnim.active) {
      this.silAnim.age += dt;
      const u = this.silAnim.age / this.silAnim.duration;
      if (u >= 1) {
        this.silAnim.active = false;
        this.silMesh.visible = false;
      } else {
        const a = u < 0.18 ? (u / 0.18) * 0.75 : Math.pow(1 - (u - 0.18) / 0.82, 1.7) * 0.75;
        this.silMat.uniforms.uAlpha.value = a;
        this.silMesh.scale.setScalar(0.94 + u * 0.22);
      }
    }

    // 31° Katana Slash Arc + Fault-Line Rift + Tangent Sparks
    if (this.slashAnim.active) {
      this.slashAnim.age += dt;
      const u = this.slashAnim.age / this.slashAnim.duration;
      if (u >= 1) {
        this.slashAnim.active = false;
        this.slashArcMesh.visible = false;
        this.riftMesh.visible = false;
        this.slashSparksMesh.visible = false;
      } else {
        this.slashArcMat.uniforms.uProgress.value = Math.min(1.4, u * 3.8);
        this.slashArcMat.uniforms.uAlpha.value = u < 0.36 ? 1 : Math.max(0, 1 - (u - 0.36) / 0.24);
        this.riftMat.uniforms.uAlpha.value = u < 0.14 ? u / 0.14 : Math.pow(1 - (u - 0.14) / 0.86, 1.5);
        this.riftMat.uniforms.uWidth.value = u < 0.22 ? 1.45 : Math.max(0.2, 1.45 - (u - 0.22) * 1.6);

        for (let i = 0; i < this.slashSparkCount; i++) {
          const s = this.slashSparks[i];
          if (!s.active) continue;
          s.life += dt;
          if (s.life >= s.maxLife) {
            s.active = false;
            _scale.set(0, 0, 0);
            _m4.compose(_pos.set(0, -99, 0), _quat, _scale);
            this.slashSparksMesh.setMatrixAt(i, _m4);
            continue;
          }
          const su = s.life / s.maxLife;
          s.vx *= Math.exp(-2.8 * dt);
          s.vy = s.vy * Math.exp(-2.6 * dt) - 1.4 * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.z += s.vz * dt;
          _pos.set(s.x, s.y, s.z);
          _euler.set(0, 0, Math.atan2(s.vy, s.vx));
          _quat.setFromEuler(_euler);
          const sc = 1 - su * su;
          _scale.set(sc * 1.25, sc, sc);
          _m4.compose(_pos, _quat, _scale);
          this.slashSparksMesh.setMatrixAt(i, _m4);
          this.slashSparksMesh.setColorAt(i, _col.setRGB(s.r, s.g, s.b));
        }
        this.slashSparksMesh.instanceMatrix.needsUpdate = true;
        if (this.slashSparksMesh.instanceColor) this.slashSparksMesh.instanceColor.needsUpdate = true;
      }
    }

    // 72-Shard Crystal Seal Shatter
    if (this.shatterAnim.active) {
      this.shatterAnim.age += dt;
      const u = this.shatterAnim.age / this.shatterAnim.duration;
      if (u >= 1) {
        this.shatterAnim.active = false;
        this.crossMesh.visible = false;
        this.shardMesh.visible = false;
      } else {
        this.crossMat.uniforms.uSpread.value = Math.min(1.05, u * 4.5);
        this.crossMat.uniforms.uAlpha.value = u < 0.16 ? u / 0.16 : Math.max(0, 1 - (u - 0.16) / 0.34);

        if (u > 0.07) {
          for (let i = 0; i < this.shardCount; i++) {
            const s = this.shards[i];
            s.vy -= 4.2 * dt;
            s.vx *= Math.exp(-1.1 * dt);
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.z += s.vz * dt;
            s.rx += s.vrx * dt;
            s.ry += s.vry * dt;
            s.rz += s.vrz * dt;
            const fade = u > 0.62 ? Math.max(0, 1 - (u - 0.62) / 0.38) : 1;
            _pos.set(s.x, s.y, s.z);
            _euler.set(s.rx, s.ry, s.rz);
            _quat.setFromEuler(_euler);
            _scale.set(s.sx * fade, s.sy * fade, s.sz * fade);
            _m4.compose(_pos, _quat, _scale);
            this.shardMesh.setMatrixAt(i, _m4);
          }
          this.shardMesh.instanceMatrix.needsUpdate = true;
        }
        this.shardMat.opacity = u > 0.65 ? Math.max(0, 1 - (u - 0.65) / 0.35) : 1;
        if (u >= 0.34 && !this.shatterAnim.firedReveal) {
          this.shatterAnim.firedReveal = true;
          this.shatterAnim.onReveal?.();
        }
      }
    }

    // 6-Tendril Singularity Vortex -> 8-Lane Diamond Starlight Burst
    if (this.vortexAnim.active) {
      this.vortexAnim.age += dt;
      const u = this.vortexAnim.age / this.vortexAnim.duration;
      if (u >= 1) {
        this.vortexAnim.active = false;
        for (const m of this.tendrils) m.visible = false;
        this.starMesh.visible = false;
      } else if (u < 0.44) {
        const p = u / 0.44;
        this.tendrilMat.uniforms.uPhase.value = p * 1.15;
        this.tendrilMat.uniforms.uAlpha.value = p < 0.82 ? 0.95 : (1 - p) / 0.18;
        const sc = 1 - p * 0.68;
        for (const m of this.tendrils) {
          m.visible = true;
          m.rotation.z = p * 2.4;
          m.scale.set(sc, sc, 1);
        }
      } else {
        for (const m of this.tendrils) m.visible = false;
        if (!this.vortexAnim.firedPop) {
          this.vortexAnim.firedPop = true;
          this.starMesh.visible = true;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.3);
          this.triggerShockwave(PRINT_INK.sky, PRINT_INK.vermilion);
          this.vortexAnim.onImplosionPop?.();
        }
        const bp = (u - 0.44) / 0.56;
        const ease = easeOutExpo(bp);
        for (let i = 0; i < this.starCount; i++) {
          const s = this.stars[i];
          const dist = ease * s.spd;
          _pos.set(Math.cos(s.ang) * dist, Math.sin(s.ang) * dist, 0.5 + ease * s.zSpd);
          _euler.set(0, 0, s.ang);
          _quat.setFromEuler(_euler);
          const sc = (1 - bp * bp) * 1.15;
          _scale.set(sc * 2.2, sc * 0.55, sc * 0.55);
          _m4.compose(_pos, _quat, _scale);
          this.starMesh.setMatrixAt(i, _m4);
          this.starMesh.setColorAt(i, _col.setRGB(s.r, s.g, s.b));
        }
        this.starMesh.instanceMatrix.needsUpdate = true;
        if (this.starMesh.instanceColor) this.starMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
