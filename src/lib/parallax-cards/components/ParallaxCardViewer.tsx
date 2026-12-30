import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createCardContext } from './rendererSupport';
import {
  CARD_GEOMETRY,
  MOTION_PHYSICS,
  SLAB_GEOMETRY,
} from '../tokens/motionTokens';
import { defaultParallaxFoley } from '../audio/packFoleySynth';
import {
  FOIL_FINISH_INDEX,
  createCardEdgeMaterial,
  createCardExtrudeGeometry,
  createCardFaceGeometry,
  createCollectorBackMaterial,
  createParallaxCardMaterial,
  syncCollectorBackMaterial,
} from '../shaders/cardShaders';
import {
  attachStudioLights,
  createFloorShadowMaterial,
  createStudioEnvironment,
} from '../shaders/shadowShaders';
import { buildCardTextureBundle } from '../textures/deckArtGenerator';
import {
  CARD_BACK_EDITIONS,
  isCardBackId,
  resolveDefaultCardBack,
  type CardBackEdition,
} from '../textures/cardBackEditions';
import { useCardBack } from '../../cardBacks';
import { createGradedAcrylicSlab } from '../physics/gradedSlabBuilder';
import type { ParallaxCardViewerProps } from '../types';
import { createCardPreview } from './cardPreview';
import './cardPreview.css';

const pixelRatio = () => Math.min(window.devicePixelRatio || 1, 2);

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function waitForBackFonts(labels: Map<string, string>, onReady?: () => void) {
  const requests = Array.from(labels, async ([font, text]) => {
    try {
      return (await document.fonts.load(font, text)).length > 0;
    } catch {
      if (!onReady) return false;
      // One failed unicode-range can reject a label while another face is still loading.
      const glyphs = Array.from(new Set(text), glyph => document.fonts.load(font, glyph));
      const faces = await Promise.allSettled(glyphs);
      return faces.some(face => face.status === 'fulfilled' && face.value.length);
    }
  });
  labels.clear();
  void Promise.allSettled(requests).then(results => {
    if (results.some(result => result.status === 'fulfilled' && result.value)) onReady?.();
  });
  // Font requests can outlive the viewer. Release its canvases even if the network stalls.
  return () => { onReady = undefined; };
}

const DEFAULT_MIN_ZOOM = 0.55;
const DEFAULT_MAX_ZOOM = 2.6;
const SMART_ZOOM_LEVEL = 1.85;

type ViewerProps = ParallaxCardViewerProps & {
  onFlatPreviewChange?: (flat: boolean) => void;
};

const compass = (
  <svg className="viewer-compass" viewBox="-200 -200 400 400" aria-hidden="true" fill="none" stroke="currentColor">
    <circle r="184" strokeWidth=".8"/>
    <circle r="174" strokeWidth="8" pathLength="144" strokeDasharray=".09 .91"/>
    <circle r="147" strokeWidth=".6"/>
    {Array.from({ length: 12 }, (_, i) => (
      <g key={i} transform={`rotate(${i * 30})`}>
        <path d="M0 -184V-156" />
        {i % 3 === 0 && <path d="M0 -196 4 -184 0 -172 -4 -184Z" fill="currentColor"/>}
      </g>
    ))}
    <path d="M-145 -84 145 84M-145 84 145 -84" strokeWidth=".6"/>
  </svg>
);

export const ParallaxCardViewer: React.FC<ViewerProps> = ({
  card,
  encased = false,
  deckSize = 11,
  backMode = 'collector-back',
  flipped = false,
  onFlippedChange,
  foilOverride = null,
  backOverride,
  renderMode = '3d',
  showTypography = true,
  loupeEnabled = false,
  framing = 'vitrine',
  centerOffsetY = 0,
  enableZoom = true,
  zoom,
  minZoom = DEFAULT_MIN_ZOOM,
  maxZoom = DEFAULT_MAX_ZOOM,
  onZoomChange,
  onPointerParallax,
  studioTheme = 'gallery',
  soundEnabled = true,
  gyroEnabled = false,
  interactive = true,
  onFlatPreviewChange,
  className = '',
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const previewRef = useRef<HTMLDivElement>(null);
  const studio = useRef<{ renderer: THREE.WebGLRenderer; environment?: THREE.Texture; lost: boolean } | null>(null);
  const previewChange = useRef(onFlatPreviewChange);
  previewChange.current = onFlatPreviewChange;
  const backModeRef = useRef(backMode);
  backModeRef.current = backMode;

  const flippedRef = useRef(flipped);
  flippedRef.current = flipped;

  const encasedRef = useRef(encased);
  encasedRef.current = encased;

  const foilOverrideRef = useRef(foilOverride);
  foilOverrideRef.current = foilOverride;

  const resolvedBackEdition = useCardBack(card, backOverride);
  const backEditionRef = useRef<CardBackEdition>(resolvedBackEdition);
  backEditionRef.current = resolvedBackEdition;

  const backControlRef = useRef<{
    setBackEdition: (edition: CardBackEdition) => void;
  } | null>(null);

  useEffect(() => {
    backControlRef.current?.setBackEdition(resolvedBackEdition);
  }, [resolvedBackEdition]);

  const renderModeRef = useRef(renderMode);
  renderModeRef.current = renderMode;

  const showTypographyRef = useRef(showTypography);
  showTypographyRef.current = showTypography;

  const loupeRef = useRef(loupeEnabled);
  loupeRef.current = loupeEnabled;

  const centerOffsetYRef = useRef(centerOffsetY);
  centerOffsetYRef.current = centerOffsetY;

  const enableZoomRef = useRef(enableZoom);
  enableZoomRef.current = enableZoom;

  const minZoomRef = useRef(minZoom);
  minZoomRef.current = minZoom;

  const maxZoomRef = useRef(maxZoom);
  maxZoomRef.current = maxZoom;

  const studioThemeRef = useRef(studioTheme);
  studioThemeRef.current = studioTheme;

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const onFlippedChangeRef = useRef(onFlippedChange);
  onFlippedChangeRef.current = onFlippedChange;

  const onZoomChangeRef = useRef(onZoomChange);
  onZoomChangeRef.current = onZoomChange;

  const onPointerParallaxRef = useRef(onPointerParallax);
  onPointerParallaxRef.current = onPointerParallax;

  // Imperative bridge so controlled `zoom` prop smoothly drives WebGL camera without re-creating the scene
  const zoomControlRef = useRef<{
    setExternalZoom: (next: number) => void;
  } | null>(null);

  useEffect(() => {
    if (typeof zoom === 'number' && Number.isFinite(zoom)) {
      zoomControlRef.current?.setExternalZoom(zoom);
    }
  }, [zoom]);

  const gyroRef = useRef<{ x: number; y: number; active: boolean; baseBeta: number | null }>({
    x: 0,
    y: 0,
    active: false,
    baseBeta: null,
  });

  useEffect(() => {
    if (!gyroEnabled || typeof window === 'undefined') {
      gyroRef.current.active = false;
      gyroRef.current.baseBeta = null;
      return;
    }
    gyroRef.current.active = true;
    gyroRef.current.baseBeta = null;
    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      if (gyroRef.current.baseBeta === null) {
        gyroRef.current.baseBeta = Math.max(15, Math.min(75, e.beta));
      }
      gyroRef.current.x = clamp(e.gamma / 28, -1, 1);
      gyroRef.current.y = clamp(-(e.beta - gyroRef.current.baseBeta) / 28, -1, 1);
    };
    window.addEventListener('deviceorientation', onOrient, { passive: true });
    return () => {
      window.removeEventListener('deviceorientation', onOrient);
      gyroRef.current.active = false;
    };
  }, [gyroEnabled]);

  // Keep one GPU context across card and back changes. A lost context switches to the same
  // camera and controls on a CPU canvas, including while a card is zoomed or flipped.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onLost = () => {
      if (studio.current) studio.current.lost = true;
    };
    try {
      const context = createCardContext(canvas);
      if (!context) return;
      const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = MOTION_PHYSICS.toneMappingExposure;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.debug.onShaderError = onLost;
      studio.current = { renderer, lost: false };
      canvas.addEventListener('webglcontextlost', onLost);
      return () => {
        canvas.removeEventListener('webglcontextlost', onLost);
        studio.current?.environment?.dispose();
        studio.current = null;
        renderer.dispose();
      };
    } catch {
      studio.current = null;
    }
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const preview = previewRef.current;
    if (!wrap || !canvas || !preview) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gpu = studio.current;
    canvas.style.visibility = 'hidden';
    preview.hidden = false;
    preview.style.visibility = 'hidden';
    const scene = new THREE.Scene();
    attachStudioLights(scene);

    const camera = new THREE.PerspectiveCamera(MOTION_PHYSICS.cameraFov, 1, 0.2, 60);
    camera.position.set(0, 0, 8.6);

    const shadowMat = createFloorShadowMaterial(1.08);
    const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.66), shadowMat);
    shadowMesh.position.set(0, -1.92, -0.55);
    scene.add(shadowMesh);

    const [title, subtitle] = card.title.split(' · ');
    const initialBackEdition = backEditionRef.current
      ?? (backOverride && isCardBackId(backOverride)
        ? CARD_BACK_EDITIONS[backOverride]
        : resolveDefaultCardBack(card));
    const bundle = buildCardTextureBundle(
      {
        ...card,
        title,
        subtitle: card.subtitle || subtitle,
        coverImageSrc: undefined,
      },
      undefined,
      initialBackEdition,
      'on-demand',
    );
    const drawPreview = createCardPreview(preview, card, bundle);
    let layersReady = false;
    let usePreview = !gpu || gpu.lost;
    previewChange.current?.(usePreview);
    bundle.ready.then(() => {
      const missing = (src?: string) => !!src && bundle.missingLayers.has(src);
      usePreview ||= missing(card.backgroundImageSrc) || missing(card.foregroundImageSrc);
      layersReady = true;
    });

    let cancelFontRefresh: (() => void) | undefined;
    let watchedVersion = -1;
    const watchBackFonts = () => {
      const version = bundle.backTex.version;
      if (version === watchedVersion) return;
      watchedVersion = version;
      cancelFontRefresh?.();
      cancelFontRefresh = undefined;
      if (!bundle.pendingBackFonts.size) return;
      let idle: number | undefined;
      const refresh = () => {
        if (version !== bundle.backTex.version) return;
        bundle.updateBackEdition(bundle.backEdition, true);
        backControlRef.current?.setBackEdition(bundle.backEdition);
      };
      const cancelWait = waitForBackFonts(bundle.pendingBackFonts, () => {
        if (!layersReady || !window.requestIdleCallback) refresh();
        else idle = window.requestIdleCallback(refresh, { timeout: 500 });
      });
      cancelFontRefresh = () => {
        cancelWait();
        if (idle !== undefined) window.cancelIdleCallback(idle);
      };
    };

    // The custom GLSL output is display-referred, so sample the artwork in its original sRGB values.
    for (const tex of [
      bundle.farTex,
      bundle.midTex,
      bundle.nearTex,
      bundle.foreTex,
      bundle.textTex,
      bundle.backTex,
      bundle.backMaskTex,
    ]) {
      tex.colorSpace = THREE.NoColorSpace;
    }
    const crop = card.closeupCrop ?? { cx: 0.5, cy: 0.3, span: 0.42 };
    const foilFinish = card.foilFinish ?? (card.isChase ? 'chase-engraved' : 'enamel');

    const bodyGeo = createCardExtrudeGeometry();
    const faceGeo = createCardFaceGeometry();
    const edgeMat = createCardEdgeMaterial(Boolean(card.isChase), bundle.backEdition.shader.edgeHex);
    const material = {
      farTex: bundle.farTex,
      midTex: bundle.midTex,
      nearTex: bundle.nearTex,
      foreTex: bundle.foreTex,
      lineartTex: bundle.lineartTex,
      textTex: bundle.textTex,
      hasNear: bundle.hasNear,
      hasFore: bundle.hasFore,
      hasLineart: bundle.hasLineart,
      hasText: bundle.hasText,
      parallaxScale: card.parallaxDepth ?? 1.0,
      foilWeight: card.palette.foilWeight,
      foilTint: card.palette.foilTint,
      isChase: Boolean(card.isChase),
      fxProfile: card.fxProfile,
      foilFinish,
      closeupCrop: crop,
      accentA: card.palette.accent,
      accentB: card.palette.accentSecondary,
    };
    const frontMat = createParallaxCardMaterial({ ...material, faceMode: 'front' });
    const closeupMat = createParallaxCardMaterial({ ...material, faceMode: 'closeup', hasFore: false, hasText: false });
    frontMat.defines.CARD_INSPECTION = 1;
    closeupMat.defines.CARD_INSPECTION = 1;
    const collectorMat = createCollectorBackMaterial(
      bundle.backTex,
      Boolean(card.isChase),
      bundle.backMaskTex,
      bundle.backEdition,
    );

    let lastStillFrame: number[] | undefined;
    backControlRef.current = {
      setBackEdition: (nextEdition: CardBackEdition) => {
        lastStillFrame = undefined;
        bundle.updateBackEdition(nextEdition);
        syncCollectorBackMaterial(
          collectorMat,
          bundle.backTex,
          bundle.backMaskTex,
          nextEdition,
          Boolean(card.isChase),
        );
        edgeMat.color.setHex(nextEdition.shader.edgeHex);
        watchBackFonts();
      },
    };
    watchBackFonts();

    const assembly = new THREE.Group();
    const cardGroup = new THREE.Group();
    const bodyMesh = new THREE.Mesh(bodyGeo, edgeMat);
    bodyMesh.scale.set(0.994, 0.994, 1);
    const frontMesh = new THREE.Mesh(faceGeo, frontMat);
    frontMesh.position.z = CARD_GEOMETRY.thickness * 0.5 + 0.0014;
    const backMesh = new THREE.Mesh(faceGeo, collectorMat);
    backMesh.position.z = -CARD_GEOMETRY.thickness * 0.5 - 0.0014;
    backMesh.rotation.y = Math.PI;
    cardGroup.add(bodyMesh, frontMesh, backMesh);

    let slab: ReturnType<typeof createGradedAcrylicSlab> | undefined;
    assembly.add(cardGroup);
    scene.add(assembly);

    const initialZoom = clamp(
      typeof zoom === 'number' && Number.isFinite(zoom) ? zoom : 1,
      minZoomRef.current,
      maxZoomRef.current,
    );

    const state = {
      pointerInside: false,
      pointerDown: false,
      dragMode: 'tilt' as 'tilt' | 'pan' | 'pinch',
      downX: 0,
      downY: 0,
      lastX: 0,
      lastY: 0,
      moved: false,
      canTap: false,
      lastMoveAt: 0,
      nx: 0,
      ny: 0,
      tx: 0,
      ty: 0,
      hoverStrength: 0,
      dragYaw: 0,
      dragPitch: 0,
      dragYawTarget: 0,
      dragPitchTarget: 0,
      flipAngle: flippedRef.current ? Math.PI : 0,
      flipVel: 0,
      slabLerp: encasedRef.current ? 1 : 0,
      loupeOpen: 0,
      loupeUvX: 0.5,
      loupeUvY: 0.58,
      loupeUvTargetX: 0.5,
      loupeUvTargetY: 0.58,
      // True 3D Dolly Zoom & Focal Gimbal Pan
      zoom: initialZoom,
      zoomTarget: initialZoom,
      zoomHardTarget: initialZoom,
      lastZoomInteractionAt: 0,
      panX: 0,
      panY: 0,
      panTargetX: 0,
      panTargetY: 0,
      panVelX: 0,
      panVelY: 0,
      lastNotifiedZoom: initialZoom,
      lastParallaxSent: 0,
    };

    const activePointers = new Map<number, { x: number; y: number }>();
    let prevPinchDist = 0;
    let prevPinchMidX = 0;
    let prevPinchMidY = 0;

    let lastTapAt = 0;
    let lastTapX = 0;
    let lastTapY = 0;
    let pendingFlipTimer: number | null = null;

    const raycaster = new THREE.Raycaster();
    const rayNdc = new THREE.Vector2();

    let pixelsPerUnit = 1;
    let rawCamZ = 8.4;
    let slabCamZ = 10.8;

    const getBaseCamZ = () => rawCamZ + (slabCamZ - rawCamZ) * state.slabLerp;

    const getPanBounds = (zVal: number) => {
      if (zVal <= 1.03) return { maxX: 0, maxY: 0 };
      const factor = Math.max(0, 1 - 1 / zVal);
      const halfW = (encasedRef.current ? SLAB_GEOMETRY.outerWidth : CARD_GEOMETRY.width) * 0.52;
      const halfH = (encasedRef.current ? SLAB_GEOMETRY.outerHeight : CARD_GEOMETRY.height) * 0.52;
      return {
        maxX: halfW * factor + 0.1 * (zVal - 1),
        maxY: halfH * factor + 0.14 * (zVal - 1),
      };
    };

    const clampPanTargets = (zVal: number) => {
      const { maxX, maxY } = getPanBounds(zVal);
      state.panTargetX = clamp(state.panTargetX, -maxX, maxX);
      state.panTargetY = clamp(state.panTargetY, -maxY, maxY);
    };

    const emitZoom = (
      nextClamped: number,
      source: 'wheel' | 'pinch' | 'dblclick' | 'reset',
      isAtDetent = false,
    ) => {
      const rounded = Math.round(nextClamped * 1000) / 1000;
      if (Math.abs(rounded - state.lastNotifiedZoom) >= 0.004 || source !== 'wheel') {
        state.lastNotifiedZoom = rounded;
        onZoomChangeRef.current?.(rounded, { source, isAtDetent });
      }
    };

    const applyZoomTarget = (
      rawNext: number,
      source: 'wheel' | 'pinch' | 'dblclick' | 'reset',
      anchorNdcX = 0,
      anchorNdcY = 0,
      allowRubberBand = false,
    ) => {
      const lo = minZoomRef.current;
      const hi = maxZoomRef.current;
      const prevHard = state.zoomHardTarget;

      // Rubber-band visual resistance outside [lo, hi]
      let visualNext = rawNext;
      if (allowRubberBand) {
        if (rawNext < lo) visualNext = lo - (lo - rawNext) * 0.28;
        else if (rawNext > hi) visualNext = hi + (rawNext - hi) * 0.28;
        visualNext = clamp(visualNext, lo * 0.88, hi * 1.07);
      } else {
        visualNext = clamp(rawNext, lo, hi);
      }

      const clampedNext = clamp(rawNext, lo, hi);
      const crossedUnity =
        (prevHard < 0.985 && clampedNext >= 0.985) ||
        (prevHard > 1.015 && clampedNext <= 1.015);

      state.zoomTarget = visualNext;
      state.zoomHardTarget = clampedNext;
      state.lastZoomInteractionAt = performance.now();

      // Anchor focal pan toward hovered card point when zooming IN; gently re-center when zooming OUT
      if (clampedNext <= 1.03) {
        state.panTargetX = 0;
        state.panTargetY = 0;
      } else if (clampedNext > prevHard) {
        const delta = getBaseCamZ() * (1 / Math.max(1, prevHard) - 1 / clampedNext);
        const shift = delta * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / 0.86;
        state.panTargetX += anchorNdcX * shift * camera.aspect;
        state.panTargetY += anchorNdcY * shift;
        clampPanTargets(clampedNext);
      } else if (clampedNext < prevHard) {
        const prevExcess = Math.max(0.001, prevHard - 1);
        const nextExcess = Math.max(0, clampedNext - 1);
        const relax = clamp(nextExcess / prevExcess, 0, 1);
        state.panTargetX *= relax;
        state.panTargetY *= relax;
        clampPanTargets(clampedNext);
      }

      if (crossedUnity && soundRef.current && source !== 'wheel') {
        defaultParallaxFoley.playZoomDetent(1.0);
      }

      emitZoom(clampedNext, source, Math.abs(clampedNext - 1) < 0.015);
    };

    zoomControlRef.current = {
      setExternalZoom: (next: number) => {
        const clamped = clamp(next, minZoomRef.current, maxZoomRef.current);
        if (Math.abs(clamped - state.zoomHardTarget) < 0.004) return;
        const prev = state.zoomHardTarget;
        state.zoomTarget = clamped;
        state.zoomHardTarget = clamped;
        state.lastNotifiedZoom = clamped;
        if (clamped <= 1.03) {
          state.panTargetX = 0;
          state.panTargetY = 0;
        } else if (clamped < prev) {
          const relax = clamp((clamped - 1) / Math.max(0.001, prev - 1), 0, 1);
          state.panTargetX *= relax;
          state.panTargetY *= relax;
          clampPanTargets(clamped);
        }
      },
    };

    const syncSize = () => {
      lastStillFrame = undefined;
      const w = Math.max(1, wrap.clientWidth);
      const h = Math.max(1, wrap.clientHeight);
      if (gpu && !gpu.lost && !usePreview) gpu.renderer.setDrawingBufferSize(w, h, pixelRatio());
      camera.aspect = w / h;
      const fovRad = (camera.fov * Math.PI) / 180;
      const halfTan = Math.tan(fovRad * 0.5);
      const calcDist = (targetH: number, targetW: number) => {
        const distByH = targetH / (2 * halfTan);
        const distByW = targetW / (2 * halfTan * Math.max(0.42, camera.aspect));
        return Math.max(distByH, distByW);
      };

      if (framing === 'vitrine') {
        // Golden museum vitrine rest: poised ~57–64% height with calm gallery margins
        rawCamZ = calcDist(4.58, 3.36);
        slabCamZ = calcDist(5.96, 4.22);
      } else if (framing === 'cinema') {
        rawCamZ = calcDist(3.14, 2.38);
        slabCamZ = calcDist(4.24, 2.98);
      } else if (framing === 'album') {
        // Commanding album showcase with comfortable 3D tilt, flip & shadow clearance
        rawCamZ = calcDist(3.14, 2.24);
        slabCamZ = calcDist(4.02, 2.84);
      } else {
        rawCamZ = calcDist(3.84, 2.88);
        slabCamZ = calcDist(5.04, 3.62);
      }
      pixelsPerUnit = h / (2 * halfTan);
      camera.position.z = getBaseCamZ() / Math.max(0.45, state.zoom);
      camera.updateProjectionMatrix();
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(wrap);

    const screenDeltaToWorld = (dxPx: number, dyPx: number, zoom = state.zoom) => {
      const unitsPerPx = getBaseCamZ() / (pixelsPerUnit * zoom * 0.86);
      return { wx: dxPx * unitsPerPx, wy: dyPx * unitsPerPx };
    };

    const onWheel = (e: WheelEvent) => {
      if (!interactive || !enableZoomRef.current) return;
      e.preventDefault();

      const r = wrap.getBoundingClientRect();
      const nx = clamp(((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1, -1, 1);
      const ny = clamp(-(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1), -1, 1);

      // Normalize mouse wheel vs macOS trackpad pinch (ctrlKey) vs high-res scroll
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 28;
      else if (e.deltaMode === 2) dy *= 320;
      const clampedDy = clamp(dy, -140, 140);
      const sensitivity = e.ctrlKey ? 0.0085 : 0.0024;
      const factor = Math.exp(-clampedDy * sensitivity);

      let nextZoom = state.zoomTarget * factor;

      // Subtle magnetic feel right across 1.00× when crossing slowly
      const crossingOne =
        (state.zoomHardTarget < 1 && nextZoom > 1) || (state.zoomHardTarget > 1 && nextZoom < 1);
      if (crossingOne && Math.abs(clampedDy) < 26) {
        nextZoom = 1.0;
      }

      applyZoomTarget(nextZoom, 'wheel', nx, ny, true);
    };

    const pointOnCard = (nx: number, ny: number) => {
      rayNdc.set(nx, ny);
      raycaster.setFromCamera(rayNdc, camera);
      return raycaster.intersectObject(flippedRef.current ? backMesh : frontMesh, false)[0]?.uv;
    };

    function beginDrag(x: number, y: number, time: number, canTap: boolean, orbit: boolean) {
      state.pointerDown = true;
      state.moved = false;
      state.canTap = canTap;
      state.downX = state.lastX = x;
      state.downY = state.lastY = y;
      state.lastMoveAt = time;
      state.panVelX = state.panVelY = 0;
      state.dragMode = enableZoomRef.current && state.zoomHardTarget > 1.08 && !loupeRef.current && !orbit
        ? 'pan'
        : 'tilt';
    }

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive || e.button !== 0) return;
      if (activePointers.size >= (enableZoomRef.current ? 2 : 1)) {
        state.canTap = false;
        lastTapAt = 0;
        return;
      }
      if (pendingFlipTimer !== null) {
        clearTimeout(pendingFlipTimer);
        pendingFlipTimer = null;
      }
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      try {
        wrap.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      if (activePointers.size === 2 && enableZoomRef.current) {
        // Transition seamlessly to two-finger touch pinch + pan
        const pts = Array.from(activePointers.values());
        prevPinchDist = Math.max(8, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        prevPinchMidX = (pts[0].x + pts[1].x) * 0.5;
        prevPinchMidY = (pts[0].y + pts[1].y) * 0.5;
        state.dragMode = 'pinch';
        state.pointerDown = true;
        state.moved = true;
        lastTapAt = 0;
        return;
      }

      const canTap = e.pointerType !== 'touch' || e.isPrimary;
      if (!canTap) lastTapAt = 0;
      beginDrag(e.clientX, e.clientY, e.timeStamp, canTap, e.shiftKey);
      if (loupeRef.current) onPointerMove(e);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!interactive || (activePointers.size && !activePointers.has(e.pointerId))) return;
      const r = wrap.getBoundingClientRect();
      state.pointerInside = true;
      state.nx = clamp(((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1, -1, 1);
      state.ny = clamp(-(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1), -1, 1);

      if (Math.abs(state.nx - state.lastParallaxSent) > 0.025) {
        state.lastParallaxSent = state.nx;
        onPointerParallaxRef.current?.(state.nx);
      }

      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      // Two-finger pinch-to-zoom + simultaneous two-finger pan
      if (activePointers.size === 2 && state.dragMode === 'pinch' && enableZoomRef.current) {
        const pts = Array.from(activePointers.values());
        const dist = Math.max(8, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;

        const ratio = dist / Math.max(8, prevPinchDist);
        const anchorNx = clamp(((midX - r.left) / Math.max(1, r.width)) * 2 - 1, -1, 1);
        const anchorNy = clamp(-(((midY - r.top) / Math.max(1, r.height)) * 2 - 1), -1, 1);
        applyZoomTarget(state.zoomTarget * ratio, 'pinch', anchorNx, anchorNy, true);

        const { wx, wy } = screenDeltaToWorld(midX - prevPinchMidX, midY - prevPinchMidY);
        state.panTargetX -= wx;
        state.panTargetY += wy;
        clampPanTargets(state.zoomHardTarget);

        prevPinchDist = dist;
        prevPinchMidX = midX;
        prevPinchMidY = midY;
        return;
      }

      if (loupeRef.current) {
        const uv = pointOnCard(state.nx, state.ny);
        if (uv) {
          state.loupeUvTargetX = clamp(uv.x, 0.08, 0.92);
          state.loupeUvTargetY = clamp(uv.y, 0.08, 0.92);
        }
      }

      if (state.pointerDown && !loupeRef.current) {
        const dx = e.clientX - state.lastX;
        const dy = e.clientY - state.lastY;
        state.lastX = e.clientX;
        state.lastY = e.clientY;
        if (Math.hypot(e.clientX - state.downX, e.clientY - state.downY) > 6) {
          state.moved = true;
          lastTapAt = 0;
        }

        if (state.dragMode === 'pan') {
          const { wx, wy } = screenDeltaToWorld(dx, dy, state.zoomHardTarget);
          state.panTargetX -= wx;
          state.panTargetY += wy;
          const dt = e.timeStamp - state.lastMoveAt;
          state.lastMoveAt = e.timeStamp;
          const rate = dt > 0 ? 1 / Math.max(4, dt) : 0;
          state.panVelX = -wx * rate;
          state.panVelY = wy * rate;
          clampPanTargets(state.zoomHardTarget);
          // Preserve a subtle holographic light shimmer while gliding across zoomed foil!
          state.dragYawTarget = clamp(state.dragYawTarget + dx * 0.0014, -0.22, 0.22);
          state.dragPitchTarget = clamp(state.dragPitchTarget + dy * 0.0012, -0.18, 0.18);
        } else {
          state.dragYawTarget = clamp(state.dragYawTarget + dx * 0.007, -0.82, 0.82);
          state.dragPitchTarget = clamp(state.dragPitchTarget + dy * 0.006, -0.6, 0.6);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.type === 'lostpointercapture' && e.target !== wrap) return;
      if (!interactive || !activePointers.delete(e.pointerId)) return;
      const released = e.type === 'pointerup';
      if (!released) lastTapAt = 0;

      try {
        wrap.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      if (state.dragMode === 'pinch') {
        state.zoomTarget = state.zoomHardTarget;
        const remaining = activePointers.values().next().value;
        if (remaining) beginDrag(remaining.x, remaining.y, e.timeStamp, false, false);
        else state.pointerDown = false;
        return;
      }

      const wasTap = released && state.pointerDown && state.canTap && !state.moved;
      state.pointerDown = false;

      if (released && state.dragMode === 'pan' && state.moved && state.zoom > 1.05) {
        // Project 20 ms of motion at the sampled velocity, fading to rest after a pause.
        const projection = 20 * clamp(1 - (e.timeStamp - state.lastMoveAt) / 100, 0, 1);
        state.panTargetX += clamp(state.panVelX * projection, -0.55, 0.55);
        state.panTargetY += clamp(state.panVelY * projection, -0.55, 0.55);
        clampPanTargets(state.zoomHardTarget);
      }

      if (wasTap && !loupeRef.current) {
        const now = performance.now();
        const isDoubleTap =
          enableZoomRef.current &&
          lastTapAt > 0 && now - lastTapAt < 280 &&
          Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 26;

        if (isDoubleTap) {
          if (pendingFlipTimer !== null) {
            window.clearTimeout(pendingFlipTimer);
            pendingFlipTimer = null;
          }
          lastTapAt = 0;

          // Double-click / Double-tap smart zoom: toggle 1.00× ↔ 1.85× centered on clicked detail!
          const isZoomedAway = state.zoomHardTarget > 1.08 || state.zoomHardTarget < 0.9;
          if (isZoomedAway) {
            state.panTargetX = 0;
            state.panTargetY = 0;
            applyZoomTarget(1.0, 'dblclick', 0, 0, false);
            if (soundRef.current) defaultParallaxFoley.playZoomDetent(1.0);
          } else {
            const r = wrap.getBoundingClientRect();
            const nx = clamp(((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1, -1, 1);
            const ny = clamp(-(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1), -1, 1);
            applyZoomTarget(SMART_ZOOM_LEVEL, 'dblclick', nx, ny, false);
            if (soundRef.current) defaultParallaxFoley.playZoomDetent(SMART_ZOOM_LEVEL);
          }
          return;
        }

        lastTapAt = now;
        lastTapX = e.clientX;
        lastTapY = e.clientY;

        // Single tap flips card ONLY when resting near 1.0× (never interrupts zoomed-in detail inspection!)
        if (state.zoomHardTarget <= 1.08 && onFlippedChangeRef.current) {
          const r = wrap.getBoundingClientRect();
          const hit = pointOnCard((e.clientX - r.left) * 2 / r.width - 1, 1 - (e.clientY - r.top) * 2 / r.height);
          if (!hit) return;
          const initialFace = flippedRef.current;
          pendingFlipTimer = window.setTimeout(() => {
            pendingFlipTimer = null;
            if (state.zoomHardTarget > 1.08 || loupeRef.current || flippedRef.current !== initialFace) return;
            const next = !flippedRef.current;
            if (soundRef.current) {
              if (next) defaultParallaxFoley.playInspectPop();
              else defaultParallaxFoley.playDropBack();
            }
            onFlippedChangeRef.current?.(next);
          }, enableZoomRef.current ? 280 : 0);
        }
      }
    };

    const onPointerLeave = () => {
      if (!state.pointerDown) {
        state.pointerInside = false;
        if (state.lastParallaxSent !== 0) {
          state.lastParallaxSent = 0;
          onPointerParallaxRef.current?.(0);
        }
      }
    };

    wrap.addEventListener('wheel', onWheel, { passive: false });
    wrap.addEventListener('pointerdown', onPointerDown);
    wrap.addEventListener('pointermove', onPointerMove);
    wrap.addEventListener('pointerup', onPointerUp);
    wrap.addEventListener('pointercancel', onPointerUp);
    wrap.addEventListener('lostpointercapture', onPointerUp);
    wrap.addEventListener('pointerleave', onPointerLeave);

    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    let flatReported = usePreview;
    const animate = (now: number) => {
      if (gpu && !gpu.lost && !usePreview && pixelRatio() !== gpu.renderer.getPixelRatio()) syncSize();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      // Rubber-band spring settle back to [minZoom, maxZoom] shortly after wheel/pinch stops
      if (
        activePointers.size < 2 &&
        now - state.lastZoomInteractionAt > 110 &&
        Math.abs(state.zoomTarget - state.zoomHardTarget) > 0.001
      ) {
        state.zoomTarget += (state.zoomHardTarget - state.zoomTarget) * (1 - Math.exp(-dt * 12));
      }

      // Smooth 3D dolly zoom & gimbal pan interpolation
      const dollyAlpha = reducedMotion ? 1 : 1 - Math.exp(-dt * 13.5);
      state.zoom += (state.zoomTarget - state.zoom) * dollyAlpha;

      const panAlpha = reducedMotion ? 1 : 1 - Math.exp(-dt * 12);
      state.panX += (state.panTargetX - state.panX) * panAlpha;
      state.panY += (state.panTargetY - state.panY) * panAlpha;

      const idleX = reducedMotion
        ? 0
        : MOTION_PHYSICS.idleAmp * Math.sin(elapsed * 1.18) +
          0.045 * Math.sin(elapsed * 2.52 + 1.15);
      const idleY = reducedMotion
        ? 0
        : MOTION_PHYSICS.idleAmp * 0.72 * Math.sin(elapsed * 0.86 + 0.75) +
          0.032 * Math.sin(elapsed * 1.94);
      let targetX = idleX;
      let targetY = idleY;
      const engaged = state.pointerInside || state.pointerDown || gyroRef.current.active;
      const hoverTarget = engaged && !loupeRef.current ? 1 : 0;
      state.hoverStrength += (hoverTarget - state.hoverStrength) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 7.0));

      if (state.pointerInside && !loupeRef.current && (!reducedMotion || state.pointerDown)) {
        targetX = clamp(state.nx * 1.23 + idleX * 0.35, -1, 1);
        targetY = clamp(state.ny + idleY * 0.25, -1, 1);
      } else if (gyroRef.current.active) {
        targetX = clamp(gyroRef.current.x + idleX * 0.3, -1, 1);
        targetY = clamp(gyroRef.current.y + idleY * 0.25, -1, 1);
      }

      const alpha = 1 - Math.exp(-dt * MOTION_PHYSICS.tiltDamping);
      state.tx += (targetX - state.tx) * alpha;
      state.ty += (targetY - state.ty) * alpha;

      if (!state.pointerDown) {
        state.dragYawTarget *= Math.exp(-dt * 4.2);
        state.dragPitchTarget *= Math.exp(-dt * 4.2);
      }
      state.dragYaw += (state.dragYawTarget - state.dragYaw) * alpha;
      state.dragPitch += (state.dragPitchTarget - state.dragPitch) * alpha;

      const flipTarget = flippedRef.current ? Math.PI : 0;
      if (reducedMotion) {
        state.flipAngle = flipTarget;
        state.flipVel = 0;
      } else {
        const acc =
          MOTION_PHYSICS.flipStiffness * (flipTarget - state.flipAngle) -
          MOTION_PHYSICS.flipDamping * state.flipVel;
        state.flipVel += acc * dt;
        state.flipAngle += state.flipVel * dt;
      }

      const targetSlab = encasedRef.current ? 1 : 0;
      state.slabLerp += (targetSlab - state.slabLerp) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 7.5));
      if (state.slabLerp > 0.02 && !slab && !usePreview) {
        slab = createGradedAcrylicSlab(deckSize, Math.max(0, card.number - 1));
        assembly.add(slab.group);
      }
      if (slab) {
        slab.group.visible = state.slabLerp > 0.02;
        slab.group.scale.setScalar(0.84 + 0.16 * state.slabLerp);
      }

      // True 3D camera dolly + subtle optical gimbal lookAt parallax!
      const effectiveCamZ = getBaseCamZ() / Math.max(0.45, state.zoom);
      // Optically centers the resting card above floating bottom rails; relaxes smoothly toward 0 when zoomed in
      const restLiftY = centerOffsetYRef.current * clamp(1.35 - Math.max(0, state.zoom - 1) * 0.85, 0, 1);
      assembly.position.y = restLiftY;
      camera.position.set(state.panX, state.panY, effectiveCamZ);
      camera.lookAt(state.panX * 0.86, state.panY * 0.86, 0);

      cardGroup.position.set(
        0,
        SLAB_GEOMETRY.cardSeatY * state.slabLerp,
        SLAB_GEOMETRY.cardSeatZ * state.slabLerp,
      );
      cardGroup.scale.setScalar(1 - (1 - 0.99) * state.slabLerp);

      // Calm physical rotation gently at high zoom so edges stay poised while foil stays luminous
      const zoomTiltAtten = 1 / (1 + Math.max(0, state.zoom - 1) * 0.52);
      const yaw = clamp(state.tx * 0.34 * zoomTiltAtten + state.dragYaw, -0.82, 0.82);
      const pitch = clamp(-state.ty * 0.26 * zoomTiltAtten + state.dragPitch, -0.6, 0.6);

      assembly.rotation.set(pitch, yaw + state.flipAngle, state.tx * 0.014 * zoomTiltAtten);
      const liftZ = Math.abs(Math.sin(state.flipAngle)) * 0.55;
      assembly.position.z = liftZ;

      const phase = reducedMotion ? 0 : (elapsed * Math.PI * 2) / MOTION_PHYSICS.shaderLoopSeconds;
      const isFlat2D = renderModeRef.current === '2d' ? 1.0 : 0.0;
      const boost = 1.45;
      const sx = clamp((state.tx + state.dragYaw * 1.1) * boost, -1.7, 1.7);
      const sy = clamp((state.ty - state.dragPitch * 1.1) * boost, -1.7, 1.7);

      const targetLoupe = loupeRef.current ? 1 : 0;
      state.loupeOpen += (targetLoupe - state.loupeOpen) * (1 - Math.exp(-dt * 14));
      const loupeTrackAlpha = 1 - Math.exp(-dt * 24);
      state.loupeUvX += (state.loupeUvTargetX - state.loupeUvX) * loupeTrackAlpha;
      state.loupeUvY += (state.loupeUvTargetY - state.loupeUvY) * loupeTrackAlpha;

      const baseFoilIdx = FOIL_FINISH_INDEX[foilFinish];
      const activeFoilIdx = foilOverrideRef.current
        ? FOIL_FINISH_INDEX[foilOverrideRef.current]
        : baseFoilIdx;

      if (isFlat2D > 0.5) {
        assembly.rotation.set(0, state.flipAngle, 0);
      }

      frontMat.uniforms.uAngle.value.set(sx, sy);
      frontMat.uniforms.uPhase.value = phase;
      frontMat.uniforms.uFlat2D.value = isFlat2D;
      frontMat.uniforms.uFoilMode.value = activeFoilIdx;
      frontMat.uniforms.uShowText.value = showTypographyRef.current ? 1.0 : 0.0;
      frontMat.uniforms.uLoupe.value.set(state.loupeUvX, state.loupeUvY, state.loupeOpen);
      frontMat.uniforms.uHover.value = state.hoverStrength;

      const backMat = backModeRef.current === 'closeup' ? closeupMat : collectorMat;
      backMesh.material = backMat;
      backMat.uniforms.uLoupe.value.copy(frontMat.uniforms.uLoupe.value);
      backMat.uniforms.uAngle.value.set(-sx, sy);
      backMat.uniforms.uPhase.value = phase;
      backMat.uniforms.uFlat2D.value = isFlat2D;
      backMat.uniforms.uHover.value = state.hoverStrength;
      if (backMat.uniforms.uFoilMode) {
        backMat.uniforms.uFoilMode.value = activeFoilIdx;
      }

      shadowMesh.position.x = -state.tx * 0.28;
      shadowMesh.position.y = restLiftY - 1.54 - state.slabLerp * 0.48;
      shadowMesh.scale.setScalar(0.8 + 0.18 * state.slabLerp);
      const zoomShadowFade = clamp(1.28 - (state.zoom - 1) * 0.48, 0.22, 1.0);
      shadowMat.uniforms.uOpacity.value =
        (studioThemeRef.current === 'obsidian' ? 0.26 : 0.46) * zoomShadowFade;
      shadowMat.uniforms.uSqueeze.value = Math.max(0.32, Math.abs(Math.cos(state.flipAngle)));

      if (gpu && layersReady && !usePreview && !gpu.lost) {
        try {
          // Reduced motion freezes the shader clock. Compare against the last submitted
          // pose so slow drags accumulate and settling springs still reach their targets.
          const pose = reducedMotion ? [
            state.panX, state.panY, effectiveCamZ, restLiftY, state.slabLerp, state.flipAngle,
            assembly.rotation.x, assembly.rotation.y, assembly.rotation.z, sx, sy, state.hoverStrength,
            state.loupeOpen, state.loupeUvX, state.loupeUvY, isFlat2D, activeFoilIdx,
            frontMat.uniforms.uShowText.value, backMat.id, shadowMesh.position.x, shadowMat.uniforms.uOpacity.value,
          ] : undefined;
          const previous = lastStillFrame;
          if (!pose || !previous || pose.some((value, i) => Math.abs(value - previous[i]) > 1e-8)) {
            if (slab && !gpu.environment) gpu.environment = createStudioEnvironment(gpu.renderer);
            scene.environment = gpu.environment ?? null;
            gpu.renderer.render(scene, camera);
            lastStillFrame = pose;
          }
        } catch {
          gpu.lost = true;
        }
      }

      usePreview ||= !gpu || gpu.lost;
      if (flatReported !== usePreview) {
        flatReported = usePreview;
        previewChange.current?.(usePreview);
      }
      if (usePreview || !layersReady) {
        scene.updateMatrixWorld();
        camera.updateMatrixWorld();
        const scale = pixelsPerUnit / effectiveCamZ;
        const back = Math.cos(state.flipAngle) < 0;
        drawPreview({
          scale,
          x: -state.panX * scale * 0.86,
          y: (state.panY * 0.86 - restLiftY) * scale,
          yaw: assembly.rotation.y - (back ? Math.PI : 0),
          pitch: assembly.rotation.x,
          flipped: back,
          closeup: back && backModeRef.current === 'closeup',
          typography: showTypographyRef.current,
          foil: isFlat2D ? null : foilOverrideRef.current,
          encased: encasedRef.current,
          lensX: state.loupeUvX,
          lensY: state.loupeUvY,
          lensRadius: 0.22 * state.loupeOpen,
        });
        preview.hidden = false;
        canvas.style.visibility = 'hidden';
      } else if (!preview.hidden) {
        canvas.style.visibility = 'visible';
        preview.hidden = true;
      }
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (pendingFlipTimer !== null) window.clearTimeout(pendingFlipTimer);
      zoomControlRef.current = null;
      cancelFontRefresh?.();
      backControlRef.current = null;
      ro.disconnect();
      wrap.removeEventListener('wheel', onWheel);
      wrap.removeEventListener('pointerdown', onPointerDown);
      wrap.removeEventListener('pointermove', onPointerMove);
      wrap.removeEventListener('pointerup', onPointerUp);
      wrap.removeEventListener('pointercancel', onPointerUp);
      wrap.removeEventListener('lostpointercapture', onPointerUp);
      wrap.removeEventListener('pointerleave', onPointerLeave);

      frontMat.dispose();
      closeupMat.dispose();
      collectorMat.dispose();
      bodyGeo.dispose();
      faceGeo.dispose();
      edgeMat.dispose();
      bundle.dispose();
      slab?.dispose();
      shadowMesh.geometry.dispose();
      shadowMat.dispose();
      preview.replaceChildren();
    };
  }, [card, deckSize, interactive, framing]);

  const isZoomedIn = typeof zoom === 'number' && zoom > 1.08;

  return (
    <div
      ref={wrapRef}
      role="img"
      aria-label={card.title + (flipped ? backMode === 'closeup' ? ' 特写背' : ' 典藏背' : ' 正面')}
      className={`card-viewer relative h-full w-full select-none touch-none ${
        loupeEnabled
          ? 'cursor-zoom-in'
          : isZoomedIn
            ? 'cursor-move active:cursor-grabbing'
            : interactive
              ? 'cursor-grab active:cursor-grabbing'
              : ''
      } ${className}`}
    >
      {framing === 'cinema' && compass}
      <canvas ref={canvasRef} className="block h-full w-full" aria-hidden="true" />
      <div ref={previewRef} className="card-preview" aria-hidden="true" />
    </div>
  );
};
