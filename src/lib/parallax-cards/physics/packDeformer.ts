/**
 * @parallax-cards/ui — Commercial 5-Channel PBR 3D Deformable Foil Booster Pack (`DeformableFoilPack`)
 *
 * Surpassing BOTH `parallax-cards-jade` AND `BlacksoilShi/booster-pack-kit`:
 *  - High-resolution `64×52` sculpted inflated Mylar pillow geometry with `2.2%` hourglass waist pinch,
 *    44 fine heat-seal sawtooth crimps & real 3D physical crimp corrugation waves (`cos(u * 44 * 2π)`).
 *  - Full 5-channel `MeshPhysicalMaterial` (`map`, `normalMap`, `roughnessMap`, `metalnessMap`, `emissiveMap`,
 *    thin-film `iridescence`, `clearcoat`) paired with `PackSkinSynthesizer`.
 *  - Physical 3D Back Fin Seal Flap Mesh folded along the rear pillow spine + dedicated clean Rear Wrapper PBR.
 *  - HDR Glowing Jagged Tear Lip Mesh (`toneMapped: false`) illuminating dynamically along the ripping seam.
 *  - Full real-time physical Mylar deformation: Gaussian Belly Press thumb dimple + air pressure exhale,
 *    16-lobe radial pinch tension wrinkles, bi-directional 64-column spring peel-curl strip & Silver Mouth gape!
 */

import * as THREE from 'three';
import { MOTION_PHYSICS, PACK_GEOMETRY } from '../tokens/motionTokens';
import type { PackFoilEdition } from '../textures/packEditions';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** 44-tooth crisp sawtooth heat-seal trim offset */
function sawtoothOffset(u: number): number {
  const phase = (u * PACK_GEOMETRY.teethCount) % 1;
  const tri = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
  return tri * PACK_GEOMETRY.serrationDepth;
}

/** Organic multi-harmonic jagged tear seam profile */
export function buildUnevenTearProfile(segX = PACK_GEOMETRY.segX): Float32Array {
  const arr = new Float32Array(segX + 1);
  for (let i = 0; i <= segX; i++) {
    const u = i / segX;
    arr[i] =
      (Math.sin(u * Math.PI * 19 + 0.4) * 0.014 +
        Math.sin(u * Math.PI * 37 + 1.9) * 0.009 +
        Math.cos(u * Math.PI * 61 + 0.7) * 0.005) *
      Math.sin(u * Math.PI);
  }
  return arr;
}

/** Sculpted commercial nitrogen-filled pillow inflation profile + physical 44-tooth crimp corrugation + waist pinch */
export function samplePackPillowProfile(
  u: number,
  v: number,
  airPressure: number,
): { z: number; waistScale: number; midMask: number; cardCore: number } {
  const uc = clamp(u, 0, 1);
  const vc = clamp(v, 0, 1);

  const crimpBot = smoothstep(0.072, 0.142, vc);
  const crimpTop = 1 - smoothstep(0.838, 0.916, vc);
  const midMask = crimpBot * crimpTop;

  const sx = Math.sin(Math.PI * uc);
  const sy = Math.sin(Math.PI * clamp((vc - 0.072) / 0.844, 0, 1));
  const pillow =
    Math.pow(Math.max(0, sx), 0.66) *
    Math.pow(Math.max(0, sy), 0.5) *
    0.242 *
    midMask *
    airPressure;

  // Nested rigid card stack silhouette softly revealed as nitrogen slowly leaks out
  const cardU = smoothstep(0.08, 0.15, uc) * (1 - smoothstep(0.85, 0.92, uc));
  const cardV = smoothstep(0.125, 0.19, vc) * (1 - smoothstep(0.75, 0.82, vc));
  const cardCore = cardU * cardV * 0.048;

  // Smooth max between inflated nitrogen cushion and internal rigid card stack
  const deflateFactor = clamp(1 - airPressure, 0, 1);
  const slackPleat =
    deflateFactor *
    midMask *
    (1 - cardU * cardV * 0.72) *
    (Math.sin(uc * Math.PI * 7 + vc * 5.2) * 0.0085 + Math.cos(vc * Math.PI * 9 - uc * 4.0) * 0.006);

  // Real 3D physical crimp ridge wave at top & bottom heat-seal bands!
  const crimpBand = Math.max(1 - smoothstep(0.06, 0.105, vc), smoothstep(0.895, 0.94, vc));
  const crimpRidge = Math.cos(uc * PACK_GEOMETRY.teethCount * Math.PI * 2) * 0.0095 * crimpBand;

  // Subtle side-seam tension micro-wave
  const edgeWave = Math.sin(vc * Math.PI * 5 + 0.6) * 0.0032 * (1 - sx) * midMask;

  // Authentic hourglass waist pinch — tauter when inflated, relaxes slightly when deflated
  const waistScale =
    1 - (0.02 + 0.008 * airPressure) * Math.sin(Math.PI * clamp((vc - 0.08) / 0.84, 0, 1)) * midMask;

  const cushionZ = Math.max(pillow, cardCore + pillow * 0.42);
  return { z: 0.011 + cushionZ + slackPleat + crimpRidge + edgeWave, waistScale, midMask, cardCore };
}

/** Backwards-compatible scalar pillow helper */
export function samplePackPillowZ(u: number, v: number, airPressure: number): number {
  return samplePackPillowProfile(u, v, airPressure).z;
}

export interface PackDeformState {
  airPressure: number;
  airVelocity: number;
  mouthGape: number;
  bellyPress: number;
  bellyPressVel: number;
  bellyFace: 1 | -1;
  bellyX: number;
  bellyY: number;
  reboundWave: number;
  cornerPinch: number;
  cornerPinchVel: number;
  cornerX: number;
  cornerY: number;
  cornerPullX: number;
  cornerPullY: number;
  twistAngle: number;
  twistVel: number;
  flexBend: number;
  flexVel: number;
  pinchTension: number;
  tearProgress: number;
  tearDir: 1 | -1;
  stripDetached: boolean;
  stripPitch: number;
  stripPitchVel: number;
  stripYaw: number;
  stripYawVel: number;
  stripCurl: number;
  stripCurlVel: number;
  stripTwist: number;
  stripPos: THREE.Vector3;
  stripVel: THREE.Vector3;
  stripRotZ: number;
  stripSpin: number;
  recoilKick: number;
}

export function createInitialPackDeformState(): PackDeformState {
  return {
    airPressure: 1.0,
    airVelocity: 0.0,
    mouthGape: 0.0,
    bellyPress: 0.0,
    bellyPressVel: 0.0,
    bellyFace: 1,
    bellyX: 0,
    bellyY: 0,
    reboundWave: 0.0,
    cornerPinch: 0.0,
    cornerPinchVel: 0.0,
    cornerX: 0.72,
    cornerY: -0.68,
    cornerPullX: 0,
    cornerPullY: 0,
    twistAngle: 0,
    twistVel: 0,
    flexBend: 0,
    flexVel: 0,
    pinchTension: 0,
    tearProgress: 0,
    tearDir: 1,
    stripDetached: false,
    stripPitch: 0,
    stripPitchVel: 0,
    stripYaw: 0,
    stripYawVel: 0,
    stripCurl: 0,
    stripCurlVel: 0,
    stripTwist: 0,
    stripPos: new THREE.Vector3(0, 0, 0),
    stripVel: new THREE.Vector3(0, 0, 0),
    stripRotZ: 0,
    stripSpin: 0,
    recoilKick: 0,
  };
}

export interface NitrogenPhysicsInput {
  targetBelly: number;
  targetCornerPinch: number;
  targetTwist: number;
  targetFlex: number;
  allowDeflate?: boolean;
}

/** 120Hz damped pneumatic cushion, corner pinch, torsional twist & slow nitrogen deflation integrator */
export function stepNitrogenPhysics(
  state: PackDeformState,
  dt: number,
  input: NitrogenPhysicsInput,
): void {
  // Elastic pneumatic belly spring (fast responsive squeeze, juicy 1.5-cycle rebound bounce on release!)
  const bellyK = input.targetBelly > 0.05 ? 310 : 340;
  const bellyC = input.targetBelly > 0.05 ? 24 : 13.5;
  const bAcc = bellyK * (input.targetBelly - state.bellyPress) - bellyC * state.bellyPressVel;
  state.bellyPressVel += bAcc * dt;
  state.bellyPress = clamp(state.bellyPress + state.bellyPressVel * dt, -0.34, 1.18);

  // Corner fingertip pinch spring
  const cpAcc = 270 * (input.targetCornerPinch - state.cornerPinch) - 20 * state.cornerPinchVel;
  state.cornerPinchVel += cpAcc * dt;
  state.cornerPinch = clamp(state.cornerPinch + state.cornerPinchVel * dt, 0, 1.15);

  if (input.targetCornerPinch < 0.05) {
    const pullDecay = Math.exp(-dt * 12);
    state.cornerPullX *= pullDecay;
    state.cornerPullY *= pullDecay;
  }

  // Torsional Mylar twist spring driven by rotational drag / inertia
  const twAcc = 185 * (input.targetTwist - state.twistAngle) - 13.5 * state.twistVel;
  state.twistVel += twAcc * dt;
  state.twistAngle = clamp(state.twistAngle + state.twistVel * dt, -0.42, 0.42);

  // Flexural bow spring
  const flAcc = 170 * (input.targetFlex - state.flexBend) - 12.5 * state.flexVel;
  state.flexVel += flAcc * dt;
  state.flexBend = clamp(state.flexBend + state.flexVel * dt, -0.35, 0.35);

  // Pneumatic surface rebound wave decay
  if (state.reboundWave > 0.002) {
    state.reboundWave *= Math.exp(-dt * 4.8);
  } else {
    state.reboundWave = 0;
  }

  // Realistic orifice nitrogen decompression: slow steady hiss as tear opens, sighing down to 0.18
  const allowDeflate = input.allowDeflate !== false;
  const isPunctured = allowDeflate && (state.tearProgress >= 0.055 || state.stripDetached);
  if (isPunctured) {
    const airFloor = 0.18;
    const excess = Math.max(0, state.airPressure - airFloor);
    const orifice = state.stripDetached
      ? 1.0
      : 0.22 + smoothstep(0.055, 0.96, state.tearProgress) * 0.78;
    // Pressurized nitrogen bleeds gradually (~1.6–2.4s full exhale so deflation is unmistakably tactile!)
    const leakRate = excess * (0.48 + orifice * 1.18);
    state.airPressure = Math.max(airFloor, state.airPressure - leakRate * dt);
    state.airVelocity = leakRate;
  } else {
    // Sealed taut nitrogen cushion recovers slowly if tear was abandoned before puncture
    state.airPressure += (1.0 - state.airPressure) * (1 - Math.exp(-dt * 5.0));
    state.airVelocity *= Math.exp(-dt * 10);
  }
}

interface SheetGeoData {
  geo: THREE.BufferGeometry;
  baseU: Float32Array;
  baseV: Float32Array;
  cols: number;
  rows: number;
}

function buildPackSheetGeometry(
  segX: number,
  segY: number,
  vStart: number,
  vEnd: number,
  serrateBottom: boolean,
  serrateTop: boolean,
  flipFacing: boolean,
): SheetGeoData {
  const cols = segX + 1;
  const rows = segY + 1;
  const count = cols * rows;
  const positions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const baseU = new Float32Array(count);
  const baseV = new Float32Array(count);
  const indices: number[] = [];

  for (let row = 0; row < rows; row++) {
    const t = row / segY;
    for (let col = 0; col < cols; col++) {
      const u = col / segX;
      const idx = row * cols + col;
      const yMin = (vStart - 0.5) * PACK_GEOMETRY.height + (serrateBottom ? sawtoothOffset(u) : 0);
      const yMax = (vEnd - 0.5) * PACK_GEOMETRY.height - (serrateTop ? sawtoothOffset(u) : 0);
      const y = yMin + (yMax - yMin) * t;
      const v = clamp((y + PACK_GEOMETRY.height * 0.5) / PACK_GEOMETRY.height, 0, 1);

      baseU[idx] = u;
      baseV[idx] = v;

      positions[idx * 3] = (u - 0.5) * PACK_GEOMETRY.width;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = 0;

      // Flip U on rear face so collector specs & barcode read cleanly left-to-right at 180°!
      uvs[idx * 2] = flipFacing ? 1 - u : u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let row = 0; row < segY; row++) {
    for (let col = 0; col < segX; col++) {
      const a = row * cols + col;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      if (!flipFacing) {
        indices.push(a, b, d, a, d, c);
      } else {
        indices.push(a, d, b, a, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return { geo, baseU, baseV, cols, rows };
}

export interface DeformableFoilPackOptions {
  frontMap: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap?: THREE.Texture;
  metalnessMap?: THREE.Texture;
  emissiveMap?: THREE.Texture;
  backMap: THREE.Texture;
  backNormalMap?: THREE.Texture;
  silverCrinkleNormalMap: THREE.Texture;
}

export class DeformableFoilPack {
  public readonly root = new THREE.Group();
  public readonly bodyGroup = new THREE.Group();
  public readonly stripGroup = new THREE.Group();

  public readonly frontMat: THREE.MeshPhysicalMaterial;
  public readonly backMat: THREE.MeshPhysicalMaterial;
  public readonly backFinMat: THREE.MeshPhysicalMaterial;
  public readonly tearLipMat: THREE.MeshBasicMaterial;

  private readonly frontBody: SheetGeoData;
  private readonly backBody: SheetGeoData;
  private readonly innerFront: SheetGeoData;
  private readonly innerBack: SheetGeoData;
  private readonly frontStrip: SheetGeoData;
  private readonly backStrip: SheetGeoData;
  private readonly tearLipGeo: THREE.BufferGeometry;
  private readonly tearProfile: Float32Array;
  private readonly disposables: Array<{ dispose(): void }> = [];

  constructor(opts: DeformableFoilPackOptions) {
    const { segX, segYBody, segYStrip, bodySplit, height } = PACK_GEOMETRY;
    this.tearProfile = buildUnevenTearProfile(segX);

    // Body sheets (v: 0 -> 0.858)
    this.frontBody = buildPackSheetGeometry(segX, segYBody, 0, bodySplit, true, false, false);
    this.backBody = buildPackSheetGeometry(segX, segYBody, 0, bodySplit, true, false, true);
    this.innerFront = buildPackSheetGeometry(segX, segYBody, 0, bodySplit, true, false, true);
    this.innerBack = buildPackSheetGeometry(segX, segYBody, 0, bodySplit, true, false, false);

    // Tear strip sheets (v: 0.858 -> 1.0)
    this.frontStrip = buildPackSheetGeometry(segX, segYStrip, bodySplit, 1, false, true, false);
    this.backStrip = buildPackSheetGeometry(segX, segYStrip, bodySplit, 1, false, true, true);

    // Commercial 5-channel PBR iridescent metallic foil front wrapper!
    this.frontMat = new THREE.MeshPhysicalMaterial({
      map: opts.frontMap,
      normalMap: opts.normalMap,
      normalScale: new THREE.Vector2(0.88, 0.88),
      roughnessMap: opts.roughnessMap ?? null,
      metalnessMap: opts.metalnessMap ?? null,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: opts.emissiveMap ?? null,
      emissiveIntensity: opts.emissiveMap ? 1.38 : 0,
      metalness: opts.metalnessMap ? 1.0 : 0.45,
      roughness: opts.roughnessMap ? 1.0 : 0.28,
      clearcoat: 0.48,
      clearcoatRoughness: 0.24,
      iridescence: 0.54,
      iridescenceIOR: 1.38,
      iridescenceThicknessMinimum: 150,
      iridescenceThicknessMaximum: 460,
      envMapIntensity: 1.18,
    });

    // Dedicated rear wrapper PBR material with pure aluminum crinkle normal (zero front relief bleed-through)
    this.backMat = new THREE.MeshPhysicalMaterial({
      map: opts.backMap,
      normalMap: opts.backNormalMap ?? opts.normalMap,
      normalScale: new THREE.Vector2(0.78, 0.78),
      metalness: 0.62,
      roughness: 0.26,
      clearcoat: 0.54,
      clearcoatRoughness: 0.18,
      iridescence: 0.38,
      iridescenceIOR: 1.35,
      envMapIntensity: 1.12,
    });

    // Gleaming champagne-silver metallic crinkled inner foil lining
    const innerFrontMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#f7f1e3'),
      metalness: 0.9,
      roughness: 0.16,
      clearcoat: 0.62,
      envMapIntensity: 1.85,
      normalMap: opts.silverCrinkleNormalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
    });

    const innerBackMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#eceff7'),
      metalness: 0.88,
      roughness: 0.18,
      clearcoat: 0.55,
      envMapIntensity: 1.75,
      normalMap: opts.silverCrinkleNormalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
    });

    // Physical 3D Back Fin Seal Flap folded seamlessly from bottom crimp to top tear seam!
    const finGeo = new THREE.PlaneGeometry(0.17, height * 0.855, 2, 20);
    const fPos = finGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < fPos.count; i++) {
      const lx = fPos.getX(i);
      const ly = fPos.getY(i);
      const v = clamp((ly - 0.19 + height * 0.5) / height, 0.04, 0.86);
      const prof = samplePackPillowProfile(0.5, v, 1.0);
      const edgeT = lx / 0.17 + 0.5;
      fPos.setX(i, edgeT * 0.145);
      fPos.setZ(i, -(prof.z + 0.012 + Math.sin(edgeT * Math.PI * 0.5) * 0.032));
    }
    finGeo.computeVertexNormals();

    this.backFinMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#3b2834'),
      normalMap: opts.backNormalMap ?? opts.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      metalness: 0.8,
      roughness: 0.24,
      clearcoat: 0.52,
      iridescence: 0.4,
      envMapIntensity: 1.28,
      side: THREE.DoubleSide,
    });
    const backFinMesh = new THREE.Mesh(finGeo, this.backFinMat);
    backFinMesh.position.y = -0.195;

    // HDR Glowing Jagged Inner Tear Lip Mesh (blooms brilliantly during peel!)
    this.tearLipGeo = new THREE.BufferGeometry();
    const lipPos = new Float32Array((segX + 1) * 2 * 3);
    const lipIdx: number[] = [];
    for (let ix = 0; ix < segX; ix++) {
      const a = ix * 2;
      lipIdx.push(a, a + 2, a + 3, a, a + 3, a + 1);
    }
    this.tearLipGeo.setAttribute('position', new THREE.BufferAttribute(lipPos, 3));
    this.tearLipGeo.setIndex(lipIdx);
    this.tearLipMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fff2b8').multiplyScalar(2.1),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      toneMapped: false,
    });
    const tearLipMesh = new THREE.Mesh(this.tearLipGeo, this.tearLipMat);

    this.bodyGroup.add(
      new THREE.Mesh(this.frontBody.geo, this.frontMat),
      new THREE.Mesh(this.backBody.geo, this.backMat),
      new THREE.Mesh(this.innerFront.geo, innerFrontMat),
      new THREE.Mesh(this.innerBack.geo, innerBackMat),
      backFinMesh,
      tearLipMesh,
    );

    this.stripGroup.add(
      new THREE.Mesh(this.frontStrip.geo, this.frontMat),
      new THREE.Mesh(this.backStrip.geo, this.backMat),
    );

    this.root.add(this.bodyGroup, this.stripGroup);

    this.disposables.push(
      this.frontBody.geo,
      this.backBody.geo,
      this.innerFront.geo,
      this.innerBack.geo,
      this.frontStrip.geo,
      this.backStrip.geo,
      finGeo,
      this.tearLipGeo,
      this.frontMat,
      this.backMat,
      this.backFinMat,
      this.tearLipMat,
      innerFrontMat,
      innerBackMat,
    );

    this.updateGeometry(createInitialPackDeformState(), 0);
  }

  public setVisualStyle(opts: {
    backFinHex?: string;
    emissiveIntensity?: number;
    pbr?: PackFoilEdition['pbr'];
  }): void {
    if (opts.backFinHex) {
      this.backFinMat.color.set(opts.backFinHex).lerp(new THREE.Color('#64708a'), 0.22);
    }
    if (opts.emissiveIntensity !== undefined) {
      this.frontMat.emissiveIntensity = opts.emissiveIntensity;
    }
    if (opts.pbr) {
      this.frontMat.clearcoat = opts.pbr.clearcoat;
      this.frontMat.clearcoatRoughness = opts.pbr.clearcoatRoughness;
      this.frontMat.iridescence = opts.pbr.iridescence;
      this.frontMat.iridescenceThicknessMinimum = opts.pbr.iriMin;
      this.frontMat.iridescenceThicknessMaximum = opts.pbr.iriMax;
      this.frontMat.envMapIntensity = opts.pbr.envIntensity;

      this.backMat.clearcoat = opts.pbr.clearcoat;
      this.backMat.clearcoatRoughness = opts.pbr.clearcoatRoughness;
      this.backMat.iridescence = opts.pbr.iridescence * 0.72;
      this.backMat.envMapIntensity = opts.pbr.envIntensity * 0.95;
    }
  }

  public setTearLipGlow(progress: number, wishColor = '#ffe488'): void {
    const p = clamp(progress, 0, 1);
    this.tearLipMat.color.set(p > 0.1 ? wishColor : '#fff6d8').multiplyScalar(1.8 + p * 1.7);
    this.tearLipMat.opacity = p > 0.025 && p < 0.99 ? 0.96 : 0;
  }

  public updateStripSprings(state: PackDeformState, dt: number, isDraggingTear: boolean): void {
    const spring = isDraggingTear
      ? MOTION_PHYSICS.stripActiveSpring
      : MOTION_PHYSICS.stripIdleSpring;

    const targetPitch = state.tearProgress > 0 ? 0.55 + state.tearProgress * 0.95 : 0;
    const targetYaw =
      state.tearProgress > 0 ? -state.tearDir * (0.35 + state.tearProgress * 0.72) : 0;
    const targetCurl = state.tearProgress > 0 ? 0.45 + state.tearProgress * 1.35 : 0;

    state.stripPitchVel +=
      (spring.stiffness * (targetPitch - state.stripPitch) - spring.damping * state.stripPitchVel) * dt;
    state.stripPitch += state.stripPitchVel * dt;

    state.stripYawVel +=
      (spring.stiffness * (targetYaw - state.stripYaw) - spring.damping * state.stripYawVel) * dt;
    state.stripYaw += state.stripYawVel * dt;

    state.stripCurlVel +=
      (spring.stiffness * (targetCurl - state.stripCurl) - spring.damping * state.stripCurlVel) * dt;
    state.stripCurl += state.stripCurlVel * dt;

    const twistTarget =
      state.tearProgress > 0
        ? -state.tearDir * (0.14 + smoothstep(0, 0.9, state.tearProgress) * 0.22)
        : 0;
    state.stripTwist += (twistTarget - state.stripTwist) * (1 - Math.exp(-dt * 14));

    if (state.stripDetached) {
      state.stripVel.y += MOTION_PHYSICS.stripGravity * dt;
      const drag = Math.pow(MOTION_PHYSICS.stripDrag60, 60 * dt);
      state.stripVel.multiplyScalar(drag);
      state.stripPos.addScaledVector(state.stripVel, dt);
      state.stripRotZ += state.stripSpin * dt;
      this.stripGroup.position.copy(state.stripPos);
      this.stripGroup.rotation.z = state.stripRotZ;
      this.stripGroup.visible = state.stripPos.y > -10.5 && Math.abs(state.stripPos.x) < 12.5;
    } else {
      this.stripGroup.position.set(0, 0, 0);
      this.stripGroup.rotation.set(0, 0, 0);
      this.stripGroup.visible = true;
    }
  }

  public updateGeometry(state: PackDeformState, time: number): void {
    const { width, height, segX, segYBody, segYStrip } = PACK_GEOMETRY;
    const bx = state.bellyX * (width * 0.44);
    const by = state.bellyY * (height * 0.36);
    const gx = state.cornerX * (width * 0.46);
    const gy = state.cornerY * (height * 0.42);

    const notchX = state.tearDir > 0 ? -width * 0.5 : width * 0.5;
    const notchY = PACK_GEOMETRY.tearSeamY;

    // Global internal nitrogen pressure spike when belly is pressed or corner pinched
    const pressureSurge =
      (Math.max(0, state.bellyPress) * 0.16 + state.cornerPinch * 0.08) * state.airPressure;
    const twistAmt = state.twistAngle;
    const flexAmt = state.flexBend;

    const deformBodySheet = (sheet: SheetGeoData, zSign: 1 | -1, innerOffset: number) => {
      const pos = sheet.geo.attributes.position as THREE.BufferAttribute;
      for (let row = 0; row < sheet.rows; row++) {
        const isTopEdge = row === segYBody;
        const rowT = row / segYBody;
        const mouthInfluence = smoothstep(0.76, 1.0, rowT);

        for (let col = 0; col < sheet.cols; col++) {
          const idx = row * sheet.cols + col;
          const u = sheet.baseU[idx];
          const v = sheet.baseV[idx];
          const prof = samplePackPillowProfile(u, v, state.airPressure);

          // Nitrogen conservation widens the taut waist slightly under thumb compression
          const waistWithPressure = prof.waistScale * (1 + pressureSurge * 0.16 * prof.midMask);
          let x = (u - 0.5) * width * waistWithPressure;
          let y = (v - 0.5) * height;

          // Organic jagged tear profile along mouth rim
          const tearColProgress = state.tearDir > 0 ? u : 1 - u;
          const tornMask = smoothstep(tearColProgress - 0.06, tearColProgress + 0.03, state.tearProgress);
          if (isTopEdge || row >= segYBody - 2) {
            const rimWeight = row === segYBody ? 1 : row === segYBody - 1 ? 0.55 : 0.22;
            y += this.tearProfile[col] * rimWeight * Math.max(tornMask, state.stripDetached ? 1 : 0);
          }

          let zMag = prof.z + pressureSurge * 0.13 * prof.midMask;

          // Volume-conserving Belly Press Gaussian thumb dimple + radial foil creases + opposite-face bulge
          if (Math.abs(state.bellyPress) > 0.002 || state.reboundWave > 0.004) {
            const dx = x - bx;
            const dy = y - by;
            const d2 = dx * dx + dy * dy;
            const dist = Math.sqrt(d2);
            const bp = state.bellyPress;
            const isPressedFace = zSign === state.bellyFace;

            if (bp > 0.002) {
              const airScale = Math.max(0.28, state.airPressure);
              if (isPressedFace) {
                const pit = Math.exp(-d2 / 0.19) * 0.185 * bp * airScale;
                const collar = Math.exp(-Math.pow(dist - 0.66, 2) / 0.22) * 0.056 * bp * state.airPressure;
                const theta = Math.atan2(dy, dx);
                const rimCrease =
                  Math.sin(theta * 8 + dist * 5.2) *
                  Math.exp(-Math.pow(dist - 0.34, 2) / 0.065) *
                  0.017 *
                  bp *
                  prof.midMask;
                zMag = Math.max(0.018, zMag - pit + collar + rimCrease);
              } else {
                // Displaced nitrogen pushes the rear/opposite chamber visibly outward!
                zMag += Math.exp(-d2 / 1.05) * 0.068 * bp * state.airPressure * prof.midMask;
              }
            } else if (bp < -0.002) {
              // Pneumatic spring bounce overshoot upon thumb release
              zMag += Math.exp(-d2 / 0.65) * (-bp) * 0.095 * state.airPressure * prof.midMask;
            }

            if (state.reboundWave > 0.004) {
              zMag +=
                Math.sin(dist * 10.5 - time * 26) *
                Math.exp(-dist * 1.15) *
                state.reboundWave *
                0.014 *
                prof.midMask *
                state.airPressure;
            }
          }

          // Corner Pinch Grip: flattens foil between fingertips + radiates diagonal tension folds across belly
          if (state.cornerPinch > 0.002) {
            const cdx = x - gx;
            const cdy = y - gy;
            const cd2 = cdx * cdx + cdy * cdy;
            const cdist = Math.sqrt(cd2);
            const pinchMask = Math.exp(-cd2 / 0.15) * state.cornerPinch;
            zMag = Math.max(0.01, zMag * (1 - 0.76 * pinchMask));

            const cTheta = Math.atan2(cdy, cdx);
            const cornerFolds =
              Math.sin(cTheta * 10 + cdist * 7.2) *
              Math.exp(-cdist * 1.1) *
              0.024 *
              state.cornerPinch *
              prof.midMask;
            zMag += cornerFolds;

            const pullMask = Math.exp(-cd2 / 0.42) * state.cornerPinch;
            x += state.cornerPullX * pullMask;
            y += state.cornerPullY * pullMask;
          }

          // 16-lobe radial pinch tension wrinkles near tear notch before yield
          if (state.pinchTension > 0.005 && state.tearProgress < 0.15) {
            const dx = x - notchX;
            const dy = y - notchY;
            const dist = Math.hypot(dx, dy);
            const theta = Math.atan2(dy, dx);
            const wrinkle =
              Math.sin(theta * 16 + dist * 6.5) *
              0.044 *
              state.pinchTension *
              Math.exp(-dist * 1.45);
            zMag += wrinkle;
          }

          // Active nitrogen exhale gently flutters & puffs the mouth lip as gas rushes out
          const exhaleLift = state.airVelocity * mouthInfluence * Math.sin(u * Math.PI) * 0.09;
          const gapeAmt =
            state.mouthGape * mouthInfluence * Math.max(tornMask, state.stripDetached ? 1 : 0);
          if (gapeAmt > 0.001 || exhaleLift > 0.001) {
            const arch = Math.sin(u * Math.PI);
            zMag += gapeAmt * (0.12 + 0.24 * arch) + exhaleLift;
            y += zSign > 0 ? -gapeAmt * 0.115 * arch : gapeAmt * 0.055 * arch;
          }

          // Shear crinkle ripple when twisting the nitrogen pouch
          const shearRipple =
            Math.abs(twistAmt) > 0.004
              ? Math.sin((u * 6.5 + v * 5.0) * Math.PI) * Math.abs(twistAmt) * 0.022 * prof.midMask
              : 0;

          // Subtle nitrogen taut micro-breathing shimmer
          const micro =
            Math.sin(time * 1.9 + u * 4.0 + v * 3.0) *
            (0.0018 * state.airPressure + 0.0005) *
            prof.midMask;

          let finalX = x;
          let finalZ = zSign * (zMag + shearRipple + micro) + innerOffset;

          // Torsional twist along vertical axis relative to grab anchor + subtle flexural Z-bow
          if (Math.abs(twistAmt) > 0.001) {
            const relV = (y - gy * 0.65) / height;
            const ang = twistAmt * relV;
            const c = Math.cos(ang);
            const s = Math.sin(ang);
            const tx = finalX * c + finalZ * s;
            const tz = -finalX * s + finalZ * c;
            finalX = tx;
            finalZ = tz;
          }
          if (Math.abs(flexAmt) > 0.001) {
            const bow = 1 - 4 * Math.pow(v - 0.5, 2);
            finalZ += flexAmt * bow * 0.16;
          }

          pos.setXYZ(idx, finalX, y, finalZ);
        }
      }
      pos.needsUpdate = true;
      sheet.geo.computeVertexNormals();
    };

    deformBodySheet(this.frontBody, 1, 0);
    deformBodySheet(this.backBody, -1, 0);
    deformBodySheet(this.innerFront, 1, -0.0045);
    deformBodySheet(this.innerBack, -1, 0.0045);

    // Sync HDR Glowing Jagged Tear Lip ribbon right along the active torn top row!
    const lipAttr = this.tearLipGeo.attributes.position as THREE.BufferAttribute;
    const fArr = (this.frontBody.geo.attributes.position as THREE.BufferAttribute).array;
    const topRowOffset = segYBody * (segX + 1);
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const colProg = state.tearDir > 0 ? u : 1 - u;
      const clampedProg = Math.min(colProg, state.tearProgress);
      const srcCol =
        state.tearDir > 0
          ? Math.min(segX, Math.round(clampedProg * segX))
          : Math.max(0, Math.round((1 - clampedProg) * segX));
      const fIdx = (topRowOffset + srcCol) * 3;
      const lx = fArr[fIdx];
      const ly = fArr[fIdx + 1];
      const lz = fArr[fIdx + 2] + 0.01;
      lipAttr.setXYZ(ix * 2, lx, ly + 0.02, lz);
      lipAttr.setXYZ(ix * 2 + 1, lx, ly - 0.024, lz);
    }
    lipAttr.needsUpdate = true;

    // Deform peelable 64-column top crimp strip
    if (this.stripGroup.visible) {
      const deformStripSheet = (sheet: SheetGeoData, zSign: 1 | -1) => {
        const pos = sheet.geo.attributes.position as THREE.BufferAttribute;
        for (let row = 0; row < sheet.rows; row++) {
          const isBottom = row === 0;
          const localV = row / segYStrip;

          for (let col = 0; col < sheet.cols; col++) {
            const idx = row * sheet.cols + col;
            const u = sheet.baseU[idx];
            const v = sheet.baseV[idx];
            const prof = samplePackPillowProfile(u, v, state.airPressure);

            let x = (u - 0.5) * width * prof.waistScale;
            let y = (v - 0.5) * height;
            if (isBottom) {
              y += this.tearProfile[col];
            }

            let z = zSign * prof.z;

            const colProg = state.tearDir > 0 ? u : 1 - u;
            const peelSpan = Math.max(0, state.tearProgress - colProg);
            if (peelSpan > 0) {
              const s = clamp(peelSpan / 0.58, 0, 1.5);
              const curlAngle = s * state.stripCurl * 1.45;
              const liftY = s * (0.28 + state.stripPitch * 0.24) + localV * s * 0.1;
              const pullX = state.tearDir * (s * s * 0.34 + Math.sin(curlAngle) * 0.16);
              const arcZ =
                Math.sin(clamp(curlAngle, 0, Math.PI * 0.92)) * 0.38 +
                localV * state.stripTwist * s * 0.35;
              x += pullX;
              y += liftY;
              z += arcZ + state.stripYaw * 0.06 * s;
            } else if (state.pinchTension > 0.01) {
              const cornerProx = Math.exp(-Math.pow(colProg / 0.24, 2));
              x += state.tearDir * state.pinchTension * 0.055 * cornerProx;
              y += state.pinchTension * 0.032 * cornerProx;
              z += state.pinchTension * 0.065 * cornerProx;
            }

            if (!state.stripDetached && Math.abs(twistAmt) > 0.001) {
              const relV = (y - gy * 0.65) / height;
              const ang = twistAmt * relV;
              const c = Math.cos(ang);
              const s = Math.sin(ang);
              const tx = x * c + z * s;
              const tz = -x * s + z * c;
              x = tx;
              z = tz;
            }
            if (!state.stripDetached && Math.abs(flexAmt) > 0.001) {
              const bow = 1 - 4 * Math.pow(v - 0.5, 2);
              z += flexAmt * bow * 0.16;
            }

            pos.setXYZ(idx, x, y, z);
          }
        }
        pos.needsUpdate = true;
        sheet.geo.computeVertexNormals();
      };

      deformStripSheet(this.frontStrip, 1);
      deformStripSheet(this.backStrip, -1);
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
