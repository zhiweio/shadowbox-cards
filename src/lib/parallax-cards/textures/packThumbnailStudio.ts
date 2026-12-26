/**
 * Shared single-context offscreen WebGL2 studio for baking photorealistic 3D PBR
 * sealed foil booster pack renders used in the Vault archive shelf.
 *
 * Uses the exact same DeformableFoilPack + PackSkinSynthesizer + HDR studio
 * softbox lighting as PackRoom, queued one bake per animation frame and cached
 * in memory per pack so scrolling and filter switches stay 60fps.
 */
import * as THREE from 'three';
import { createCardContext } from '../components/rendererSupport';
import { createInitialPackDeformState, DeformableFoilPack } from '../physics/packDeformer';
import type { EnrichedPackEntry } from '../presets/packRegistry';
import { attachStudioLights, createStudioEnvironment } from '../shaders/shadowShaders';
import { MOTION_PHYSICS } from '../tokens/motionTokens';
import type { RipVfxArchetype } from '../types';
import { resolvePackFoilEdition } from './packEditions';
import { PackSkinSynthesizer } from './packSkinSynthesizer';
import { createSilverCrinkleNormalMap } from './proceduralMaps';

const RENDER_WIDTH = 520;
const RENDER_HEIGHT = 760;

interface StudioContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  packSkin: PackSkinSynthesizer;
  foilPack: DeformableFoilPack;
  copyCanvas: HTMLCanvasElement;
  copyCtx: CanvasRenderingContext2D;
}

interface BakeJob {
  key: string;
  pack: EnrichedPackEntry;
  skin: RipVfxArchetype;
  cardCount: number;
  resolve: (url: string | null) => void;
}

const thumbCache = new Map<string, string>();
const inFlight = new Map<string, Promise<string | null>>();
const queue: BakeJob[] = [];

let studio: StudioContext | null = null;
let unavailable = false;
let draining = false;
let fontsPromise: Promise<void> | null = null;

function makeCacheKey(pack: EnrichedPackEntry, cardCount: number): string {
  const skin: RipVfxArchetype = pack.theme.defaultRipVfx ?? 'slash';
  const edition = resolvePackFoilEdition(pack.id, pack.theme);
  return `${pack.id}:${edition.id}:${skin}:${pack.coverCard.id}:${cardCount}`;
}

function waitFontsOnce(): Promise<void> {
  if (!fontsPromise) {
    const ready = typeof document !== 'undefined' && document.fonts?.ready
      ? document.fonts.ready.then(() => undefined)
      : Promise.resolve();
    const timeout = new Promise<void>((resolve) => {
      window.setTimeout(resolve, 1200);
    });
    fontsPromise = Promise.race([ready, timeout]);
  }
  return fontsPromise;
}

function getStudio(): StudioContext | null {
  if (unavailable) return null;
  if (studio) return studio;
  if (typeof document === 'undefined') return null;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = RENDER_WIDTH;
    canvas.height = RENDER_HEIGHT;
    const context = createCardContext(canvas);
    if (!context) {
      unavailable = true;
      return null;
    }

    const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
    renderer.setPixelRatio(1);
    renderer.setSize(RENDER_WIDTH, RENDER_HEIGHT, false);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = MOTION_PHYSICS.toneMappingExposure * 1.04;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.environment = createStudioEnvironment(renderer);
    attachStudioLights(scene);

    const camera = new THREE.PerspectiveCamera(26, RENDER_WIDTH / RENDER_HEIGHT, 0.2, 40);
    camera.position.set(0, 0, 7.55);

    const silverCrinkleNormalMap = createSilverCrinkleNormalMap(1.3);
    const packSkin = new PackSkinSynthesizer();
    const foilPack = new DeformableFoilPack({
      frontMap: packSkin.albedoTex,
      normalMap: packSkin.normalTex,
      roughnessMap: packSkin.roughTex,
      metalnessMap: packSkin.metalTex,
      emissiveMap: packSkin.emissiveTex,
      backMap: packSkin.backTex,
      backNormalMap: packSkin.backNormalTex,
      silverCrinkleNormalMap,
    });
    foilPack.updateGeometry(createInitialPackDeformState(), 0.7);
    foilPack.root.rotation.set(0.025, -0.09, 0);
    scene.add(foilPack.root);

    const copyCanvas = document.createElement('canvas');
    copyCanvas.width = RENDER_WIDTH;
    copyCanvas.height = RENDER_HEIGHT;
    const copyCtx = copyCanvas.getContext('2d');
    if (!copyCtx) {
      unavailable = true;
      return null;
    }

    canvas.addEventListener('webglcontextlost', () => {
      unavailable = true;
      studio = null;
      while (queue.length > 0) {
        queue.shift()?.resolve(null);
      }
    });

    studio = { renderer, scene, camera, packSkin, foilPack, copyCanvas, copyCtx };
    return studio;
  } catch {
    unavailable = true;
    return null;
  }
}

function encodeCanvas(copyCanvas: HTMLCanvasElement): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof copyCanvas.toBlob === 'function') {
      copyCanvas.toBlob(
        (blob) => {
          resolve(blob ? URL.createObjectURL(blob) : null);
        },
        'image/webp',
        0.92,
      );
      return;
    }
    try {
      resolve(copyCanvas.toDataURL('image/png'));
    } catch {
      resolve(null);
    }
  });
}

function scheduleDrain() {
  if (draining || queue.length === 0) return;
  draining = true;
  requestAnimationFrame(() => {
    void processNextJob();
  });
}

async function processNextJob() {
  const job = queue.shift();
  if (!job) {
    draining = false;
    return;
  }

  const cached = thumbCache.get(job.key);
  if (cached) {
    job.resolve(cached);
    draining = false;
    scheduleDrain();
    return;
  }

  const ctx = getStudio();
  if (!ctx) {
    job.resolve(null);
    while (queue.length > 0) {
      queue.shift()?.resolve(null);
    }
    draining = false;
    return;
  }

  try {
    const edition = resolvePackFoilEdition(job.pack.id, job.pack.theme);
    const styleMeta = ctx.packSkin.render({
      skin: job.skin,
      card: job.pack.coverCard,
      packId: job.pack.id,
      edition,
      theme: job.pack.theme,
      deckCount: job.cardCount,
      glow: 0,
      fullRebuild: true,
    });
    ctx.foilPack.setVisualStyle(styleMeta);
    ctx.renderer.render(ctx.scene, ctx.camera);
    ctx.copyCtx.clearRect(0, 0, RENDER_WIDTH, RENDER_HEIGHT);
    ctx.copyCtx.drawImage(ctx.renderer.domElement, 0, 0);
    const url = await encodeCanvas(ctx.copyCanvas);
    if (url) {
      thumbCache.set(job.key, url);
    }
    job.resolve(url);
  } catch {
    job.resolve(null);
  }

  draining = false;
  scheduleDrain();
}

export function getCachedPackThumbnail(pack: EnrichedPackEntry, cardCount = pack.cards.length): string | null {
  return thumbCache.get(makeCacheKey(pack, cardCount)) ?? null;
}

export function requestPackThumbnail(
  pack: EnrichedPackEntry,
  cardCount = pack.cards.length,
): Promise<string | null> {
  const key = makeCacheKey(pack, cardCount);
  const cached = thumbCache.get(key);
  if (cached) return Promise.resolve(cached);

  const pending = inFlight.get(key);
  if (pending) return pending;

  if (unavailable) return Promise.resolve(null);

  const skin: RipVfxArchetype = pack.theme.defaultRipVfx ?? 'slash';
  const promise = (async () => {
    const ctx = getStudio();
    if (!ctx) return null;

    await Promise.all([waitFontsOnce(), ctx.packSkin.preloadCard(pack.coverCard, skin)]);
    if (unavailable) return null;

    const already = thumbCache.get(key);
    if (already) return already;

    return new Promise<string | null>((resolve) => {
      queue.unshift({ key, pack, skin, cardCount, resolve });
      scheduleDrain();
    });
  })().finally(() => {
    inFlight.delete(key);
  });

  inFlight.set(key, promise);
  return promise;
}
