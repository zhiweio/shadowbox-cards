/**
 * @parallax-cards/ui — ParallaxPackExperience (`/pack` 4-Beat Ultimate 3D WebGL Foil Pack Experience)
 * Fuses the best of Parallax-Cards · Eleven AND BlacksoilShi/booster-pack-kit:
 *  - 6 Pluggable 3D Rip VFX Schemes: Iaido Slash, Fractal Lightning + Heroine Silhouette,
 *    352-Cube Voxel Rebuild + De-Pixelation Sweep, 72-Shard Crystal Shatter,
 *    6-Tendril Dimensional Vortex, and Classic Silver Mouth!
 *  - 360° Sealed Pack Orbit + Belly Press thumb dimple + Tear-Charge plasma leak
 *  - Corner Edge Peek rarity metallic rim glow + Chase Card #11 Fake-out R->CHASE upgrade shatter
 *  - Inspect Mode with 2.38x Optical Jeweler's Loupe (`L`), 180° Collector Backplate, & 3D/2D toggle (`2`)
 *  - Graded Acrylic Slab with Ultrasonic GEM MT 10 Laser Grading Scan
 *  - Dual Gallery White / Obsidian HDR Studio themes (`T`) + Clean Recording Mode (`H`)
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createCardContext } from './rendererSupport';
import {
  CARD_GEOMETRY,
  MOTION_PHYSICS,
  PACK_GEOMETRY,
  SLAB_GEOMETRY,
  STACK_OFFSETS,
  PRINT_INK,
} from '../tokens/motionTokens';
import { defaultParallaxFoley } from '../audio/packFoleySynth';
import {
  FOIL_FINISH_INDEX,
  createCardEdgeMaterial,
  createCardExtrudeGeometry,
  createCardFaceGeometry,
  createCollectorBackMaterial,
  createParallaxCardMaterial,
} from '../shaders/cardShaders';
import {
  attachStudioLights,
  createFloorShadowMaterial,
  createStudioEnvironment,
} from '../shaders/shadowShaders';
import { createSilverCrinkleNormalMap } from '../textures/proceduralMaps';
import { resolvePackFoilEdition } from '../textures/packEditions';
import { PackSkinSynthesizer } from '../textures/packSkinSynthesizer';
import { buildCardTextureBundle, type CardTextureBundle } from '../textures/deckArtGenerator';
import { resolveCardBack } from '../../cardBacks';
import {
  createInitialPackDeformState,
  DeformableFoilPack,
  stepNitrogenPhysics,
  type PackDeformState,
} from '../physics/packDeformer';
import { createGradedAcrylicSlab } from '../physics/gradedSlabBuilder';
import { RipVfxEngine } from '../vfx/ripVfxEngine';
import { HdrPostPipeline } from '../vfx/hdrPostPipeline';
import {
  RIP_VFX_OPTIONS,
  type CardRarity,
  type PackBeat,
  type ParallaxPackExperienceProps,
  type RipVfxArchetype,
} from '../types';
import { ChevronLeft, ChevronRight, VfxIcon } from '../../../components/Icons';

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

const RARITY_PEEK_HEX: Record<CardRarity, string> = {
  R: PRINT_INK.paper,
  SR: PRINT_INK.sky,
  SSR: PRINT_INK.brass,
  CHASE: PRINT_INK.vermilion,
};

interface FlyingCardAnim {
  cardIdx: number;
  dir: 1 | -1;
  t: number;
  startX: number;
  startY: number;
  startZ: number;
  startRy: number;
  startRz: number;
  laneIdx: number;
}

interface PackCardRuntime {
  index: number;
  group: THREE.Group;
  frontFace: THREE.Mesh;
  frontMat: THREE.ShaderMaterial;
  backMat: THREE.ShaderMaterial;
  bundle: CardTextureBundle;
  isChase: boolean;
  rarity: CardRarity;
  baseFoilIdx: number;
}

const BEAT_META: Record<PackBeat, { code: string; label: string; hint: string }> = {
  sealed: {
    code: '01',
    label: '未拆封铝箔包',
    hint: '横拖顶部封口撕开卡包，拖动包身可 360° 旋转观赏',
  },
  'silver-mouth': {
    code: '02',
    label: '银色内口',
    hint: '向上拖拽抽出 5 平面立体景箱闪卡',
  },
  stack: {
    code: '03',
    label: '扇形切卡',
    hint: '左右滑动切卡，慢拖可偷看下张稀有边色，按 I 放大检视',
  },
  inspect: {
    code: '03',
    label: '精研检视',
    hint: '滚轮可拉近拉远，拖拽旋转 3D 光栅，按 L 开启 2.38× 放大镜，单击翻转卡背',
  },
  slab: {
    code: '04',
    label: 'GEM MT 10 评级壳',
    hint: '隐藏款已装入评级壳，拖动可 360° 观赏，按 R 重新封包',
  },
};

const DEMO_CUES: Record<PackBeat, [seconds: number, stage: number]> = {
  sealed: [0, 0],
  'silver-mouth': [4.2, 4],
  stack: [6.5, 5],
  inspect: [11.6, 9],
  slab: [19.6, 11],
};

export const ParallaxPackExperience: React.FC<ParallaxPackExperienceProps> = ({
  packId,
  cards,
  packTheme,
  wrapper,
  onWebGLUnavailable,
  initialBeat = 'sealed',
  ripVfx: controlledRipVfx,
  onRipVfxChange,
  studioTheme = 'gallery',
  renderMode = '3d',
  showTypography = true,
  foilOverride = null,
  enableFakeoutUpgrade = true,
  demoRunning = false,
  onDemoRunningChange,
  onBeatChange,
  onComplete,
  soundEnabled = true,
  gyroEnabled = false,
  showPhaseHud = true,
  hideChrome = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapperOnly = Boolean(wrapper);
  const wrapperRef = useRef(wrapper);
  wrapperRef.current = wrapper;
  const previousCover = useRef(wrapper?.coverIndex);
  const unavailableRef = useRef(onWebGLUnavailable);
  unavailableRef.current = onWebGLUnavailable;

  const [internalRipVfx, setInternalRipVfx] = useState<RipVfxArchetype>(
    controlledRipVfx ?? packTheme?.defaultRipVfx ?? 'slash',
  );
  const activeRipVfx = controlledRipVfx ?? internalRipVfx;
  const activeRipVfxRef = useRef<RipVfxArchetype>(activeRipVfx);
  activeRipVfxRef.current = activeRipVfx;

  const [beat, setBeat] = useState<PackBeat>(initialBeat);
  const [activeCardIdx, setActiveCardIdx] = useState<number>(0);
  const [inspectFlipped, setInspectFlipped] = useState<boolean>(false);
  const [loupeOn, setLoupeOn] = useState<boolean>(false);
  const [fakeoutStatus, setFakeoutStatus] = useState<'none' | 'charging' | 'broken'>('none');

  const coverEditions = React.useMemo(() => {
    const raw = packTheme?.coverEditions;
    if (raw && raw.length > 0) {
      return raw.map((i) => clamp(i, 0, Math.max(0, cards.length - 1)));
    }
    const fallback = clamp(packTheme?.coverCardIndex ?? Math.min(6, cards.length - 1), 0, Math.max(0, cards.length - 1));
    return [fallback];
  }, [packTheme, cards.length]);

  const [editionSlotIdx, setEditionSlotIdx] = useState<number>(0);
  const editionSlotRef = useRef<number>(0);
  editionSlotRef.current = editionSlotIdx % coverEditions.length;
  const coverEditionsRef = useRef<number[]>(coverEditions);
  coverEditionsRef.current = coverEditions;

  const loupeOnRef = useRef(loupeOn);
  loupeOnRef.current = loupeOn;

  const studioThemeRef = useRef(studioTheme);
  studioThemeRef.current = studioTheme;

  const renderModeRef = useRef(renderMode);
  renderModeRef.current = renderMode;

  const showTypographyRef = useRef(showTypography);
  showTypographyRef.current = showTypography;

  const foilOverrideRef = useRef(foilOverride);
  foilOverrideRef.current = foilOverride;

  const enableFakeoutRef = useRef(enableFakeoutUpgrade);
  enableFakeoutRef.current = enableFakeoutUpgrade;

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const demoRunningRef = useRef(demoRunning);
  demoRunningRef.current = demoRunning;

  const onBeatChangeRef = useRef(onBeatChange);
  onBeatChangeRef.current = onBeatChange;

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const onDemoRunningChangeRef = useRef(onDemoRunningChange);
  onDemoRunningChangeRef.current = onDemoRunningChange;

  const vfxEngineRef = useRef<RipVfxEngine | null>(null);
  const postPipelineRef = useRef<HdrPostPipeline | null>(null);

  const engineApiRef = useRef<{
    jumpToBeat: (target: PackBeat) => void;
    swipeNext: (dir?: 1 | -1) => void;
    swipePrev: () => void;
    toggleInspect: () => void;
    toggleInspectFlip: () => void;
    triggerRipNow: () => void;
    reseal: () => void;
    refreshPackSkin: (slideDir?: -1 | 0 | 1) => void;
  } | null>(null);

  React.useImperativeHandle(wrapper?.controlsRef, () => ({
    open: () => engineApiRef.current?.triggerRipNow(),
    reset: () => engineApiRef.current?.reseal(),
  }), []);

  useEffect(() => {
    const next = wrapper?.coverIndex;
    if (next === undefined || next === previousCover.current) return;
    engineApiRef.current?.refreshPackSkin(next > (previousCover.current ?? 0) ? 1 : -1);
    previousCover.current = next;
  }, [wrapper?.coverIndex]);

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

  // Sync studio theme & active skin style into live RipVfxEngine + HdrPostPipeline
  useEffect(() => {
    const isDarkMode = studioTheme === 'obsidian';
    const isVoxel = activeRipVfx === 'voxel';
    vfxEngineRef.current?.setStudioTheme(
      isDarkMode && !wrapperOnly && showPhaseHud,
      PRINT_INK.vermilion,
      PRINT_INK.sky,
      isVoxel,
    );
    postPipelineRef.current?.setStudioMode(isDarkMode, isVoxel ? 1.15 : 1.0);
  }, [studioTheme, activeRipVfx, wrapperOnly, showPhaseHud]);

  // Live re-bake 5-channel commercial PBR pack skin whenever user switches Rip VFX pill!
  useEffect(() => {
    engineApiRef.current?.refreshPackSkin(0);
  }, [activeRipVfx]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || cards.length === 0) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const chaseIdxRaw = cards.findIndex((c) => c.isChase);
    const resolvedChaseIdx = chaseIdxRaw >= 0 ? chaseIdxRaw : cards.length - 1;
    const coverIdx = clamp(packTheme?.coverCardIndex ?? Math.min(6, cards.length - 1), 0, cards.length - 1);

    // 1. Renderer, Studio HDR Softbox Environment, 4-Light Cinema Rig & Selective HDR Bloom Post
    const context = createCardContext(canvas);
    if (!context?.getExtension('EXT_color_buffer_float')) {
      unavailableRef.current?.();
      return;
    }
    const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
    const onContextLost = () => unavailableRef.current?.();
    canvas.addEventListener('webglcontextlost', onContextLost);
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = MOTION_PHYSICS.toneMappingExposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const envTex = createStudioEnvironment(renderer);
    scene.environment = envTex;
    attachStudioLights(scene);

    // Pooled dynamic climax flash point light (intensity 0 at rest)
    const flashLight = new THREE.PointLight(PRINT_INK.brass, 0, 10, 1.5);
    flashLight.position.set(0, 0.75, 2.4);
    scene.add(flashLight);

    const baseFov = MOTION_PHYSICS.cameraFov;
    const camera = new THREE.PerspectiveCamera(baseFov, 1, 0.2, 60);
    let camZ = 9.45;
    let isPortraitViewport = false;
    camera.position.set(0, 0.08, camZ);

    const post = new HdrPostPipeline(renderer, scene, camera);
    postPipelineRef.current = post;
    post.setStudioMode(
      studioThemeRef.current === 'obsidian',
      activeRipVfxRef.current === 'voxel' ? 1.15 : 1.0,
    );

    // 2. Grounded Floor Shadow (`b0`)
    const shadowMat = createFloorShadowMaterial(0.5);
    const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.85, 0.72), shadowMat);
    shadowMesh.position.set(0, -1.96, -0.55);
    scene.add(shadowMesh);

    // 3. Pluggable 3D Rip VFX Engine (Slash / Lightning / Voxel / Crystal / Vortex + Laser Grade)
    const vfx = new RipVfxEngine(scene);
    vfxEngineRef.current = vfx;
    vfx.setStudioTheme(
      studioThemeRef.current === 'obsidian' && !wrapperOnly && showPhaseHud,
      PRINT_INK.vermilion,
      PRINT_INK.sky,
      activeRipVfxRef.current === 'voxel',
    );

    // 4. Build 11 3D Cards (`x0`)
    const sharedBodyGeo = createCardExtrudeGeometry();
    const sharedFaceGeo = createCardFaceGeometry();
    const stdEdgeMat = createCardEdgeMaterial(false);
    const chaseEdgeMat = createCardEdgeMaterial(true);

    const stackGroup = new THREE.Group();
    scene.add(stackGroup);

    const cardRuntimes: PackCardRuntime[] = (wrapperOnly ? [] : cards).map((card, idx) => {
      const backEdition = resolveCardBack(card);
      const bundle = buildCardTextureBundle(card, undefined, backEdition);

      const crop = card.closeupCrop ?? { cx: 0.5, cy: 0.3, span: 0.42 };
      const foilFinish = card.foilFinish ?? (card.isChase ? 'chase-engraved' : 'enamel');

      const frontMat = createParallaxCardMaterial({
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
        showText: showTypographyRef.current,
        parallaxScale: card.parallaxDepth ?? 1.0,
        foilWeight: card.palette.foilWeight,
        foilTint: card.palette.foilTint,
        isChase: Boolean(card.isChase),
        fxProfile: card.fxProfile,
        foilFinish,
        closeupCrop: crop,
        accentA: card.palette.accent,
        accentB: card.palette.accentSecondary,
        faceMode: 'front',
      });

      const backMat = createCollectorBackMaterial(
        bundle.backTex,
        Boolean(card.isChase),
        bundle.backMaskTex,
        bundle.backEdition,
      );

      const group = new THREE.Group();
      const bodyMesh = new THREE.Mesh(sharedBodyGeo, card.isChase ? chaseEdgeMat : stdEdgeMat);
      bodyMesh.scale.set(0.994, 0.994, 1);

      const frontFace = new THREE.Mesh(sharedFaceGeo, frontMat);
      frontFace.position.z = CARD_GEOMETRY.thickness * 0.5 + 0.0014;

      const backFace = new THREE.Mesh(sharedFaceGeo, backMat);
      backFace.position.z = -CARD_GEOMETRY.thickness * 0.5 - 0.0014;
      backFace.rotation.y = Math.PI;

      group.add(bodyMesh, frontFace, backFace);
      stackGroup.add(group);

      return {
        index: idx,
        group,
        frontFace,
        frontMat,
        backMat,
        bundle,
        isChase: Boolean(card.isChase),
        rarity: card.rarity,
        baseFoilIdx: FOIL_FINISH_INDEX[foilFinish],
      };
    });

    // 5. Build Commercial 5-Channel PBR 64×52 Deformable Foil Pack + Skin Synthesizer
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
    scene.add(foilPack.root);

    let lastBakedGlow = -1;
    const packEdition = resolvePackFoilEdition(packId, packTheme);
    const renderPackSkin = (glow = 0, fullRebuild = true) => {
      lastBakedGlow = glow;
      const editions = coverEditionsRef.current;
      const activeCoverIdx = wrapperRef.current?.coverIndex ?? editions[editionSlotRef.current % editions.length] ?? coverIdx;
      const coverCard = cards[activeCoverIdx] ?? cards[0];
      const styleMeta = packSkin.render({
        skin: activeRipVfxRef.current,
        card: coverCard,
        packId,
        edition: packEdition,
        theme: packTheme,
        deckCount: wrapperOnly ? Math.min(cards.length, 3) : cards.length,
        glow,
        fullRebuild,
        onAssetLoaded: () => {
          renderPackSkin(lastBakedGlow < 0 ? 0 : lastBakedGlow, true);
        },
      });
      foilPack.setVisualStyle(styleMeta);
    };
    renderPackSkin(0, true);

    // 6. Build Graded Acrylic Slab (`04 · CASE`)
    const slab = createGradedAcrylicSlab(cards.length, resolvedChaseIdx, packTheme);
    slab.group.visible = false;
    scene.add(slab.group);

    // 7. 120Hz Physics & State Machine
    const sim = {
      beat: initialBeat as PackBeat,
      pack: createInitialPackDeformState() as PackDeformState,
      // 360° Inertial Sealed Pack Orbit Inspection + Corner Pinch + Cover Edition Carousel
      packOrbitY: 0,
      packOrbitTargetY: 0,
      packOrbitVel: 0,
      packOrbitX: 0,
      packOrbitTargetX: 0,
      cornerGrabbed: false,
      targetTwist: 0,
      targetFlex: 0,
      autoTear: {
        active: false,
        elapsed: 0,
        duration: 0.68,
        speedHint: 1.0,
        pullAngleY: 0.25,
      },
      lastMistAt: 0,
      downTime: 0,
      carouselX: 0,
      carouselVx: 0,
      // Climax Hitstop, FOV Punch & Dynamic HDR Flash Point Light
      hitstopLeft: 0,
      fovBoost: 0,
      flashIntensity: 0,
      // Special Rip VFX Pack Transformation (slash cleave, vortex implode, shatter hide)
      ripTransitionActive: false,
      ripTransitionKind: 'classic' as RipVfxArchetype,
      ripTransitionAge: 0,
      packHiddenByVfx: false,
      depixelateAmt: 0,
      // Fake-Out Chase Upgrade state
      fakeoutPlayed: false,
      fakeoutPhase: 'idle' as 'idle' | 'charging' | 'done',
      fakeoutAge: 0,
      fakeoutFlash: 0,
      // Standard beat tracking
      airExhaled: false,
      notchSnapped: false,
      cardExtract: initialBeat === 'sealed' ? 0 : initialBeat === 'silver-mouth' ? MOTION_PHYSICS.extractPeek : 1,
      cardExtractTarget: initialBeat === 'sealed' ? 0 : initialBeat === 'silver-mouth' ? MOTION_PHYSICS.extractPeek : 1,
      stackOrder: cardRuntimes.map(rt => rt.index),
      swipedCount: 0,
      flying: [] as FlyingCardAnim[],
      // Pointer / Tilt
      pointerNdcX: 0,
      pointerNdcY: 0,
      pointerInside: false,
      tiltX: 0,
      tiltY: 0,
      // Swipe drag + Corner Edge Peek
      swipeX: 0,
      swipeY: 0,
      swipeTargetX: 0,
      swipeTargetY: 0,
      // Inspect + Loupe + Optical Zoom
      inspectAmt: initialBeat === 'inspect' ? 1 : 0,
      inspectZoom: 1,
      inspectZoomTarget: 1,
      inspectDragX: 0,
      inspectDragY: 0,
      inspectDragTargetX: 0,
      inspectDragTargetY: 0,
      inspectFlipAngle: 0,
      inspectFlipTarget: 0,
      inspectFlipVel: 0,
      loupeOpen: 0,
      loupeUvX: 0.5,
      loupeUvY: 0.5,
      // Graded Slab
      slabProgress: initialBeat === 'slab' ? 1 : 0,
      slabTarget: initialBeat === 'slab' ? 1 : 0,
      slabSnapped: initialBeat === 'slab',
      slabSnapFlash: 0,
      slabDragX: 0,
      slabDragY: 0,
      // Pointer Classifier
      pointerDown: false,
      pointerMode: 'none' as
        | 'none'
        | 'belly'
        | 'pack-orbit'
        | 'tear'
        | 'extract'
        | 'swipe'
        | 'inspect-drag'
        | 'slab-drag',
      downClientX: 0,
      downClientY: 0,
      lastClientX: 0,
      lastClientY: 0,
      lastMoveTime: 0,
      velX: 0,
      holdTimer: null as number | null,
      lastTearDebrisAt: 0,
      // Demo timeline
      demoElapsed: DEMO_CUES[initialBeat][0],
      demoStage: DEMO_CUES[initialBeat][1],
    };

    if (initialBeat !== 'sealed') {
      sim.pack.tearProgress = 1;
      sim.pack.stripDetached = true;
      sim.pack.airPressure = 0.55;
      sim.pack.mouthGape = 1;
      sim.pack.stripPos.set(6, -8, 0);
      foilPack.stripGroup.visible = false;
      if (initialBeat !== 'silver-mouth') {
        foilPack.root.visible = false;
      }
      if (initialBeat === 'slab') {
        const posInOrder = sim.stackOrder.indexOf(resolvedChaseIdx);
        if (posInOrder > 0) {
          sim.stackOrder.splice(posInOrder, 1);
          sim.stackOrder.unshift(resolvedChaseIdx);
        }
        slab.group.visible = true;
      }
    }

    const transientTimers: number[] = [];
    const scheduleTransient = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        const idx = transientTimers.indexOf(id);
        if (idx >= 0) transientTimers.splice(idx, 1);
        fn();
      }, ms);
      transientTimers.push(id);
      return id;
    };
    const clearTransientTimers = () => {
      while (transientTimers.length > 0) {
        const id = transientTimers.pop();
        if (id !== undefined) window.clearTimeout(id);
      }
    };

    const syncReactBeat = (nextBeat: PackBeat) => {
      sim.beat = nextBeat;
      const topIdx = sim.stackOrder[0] ?? 0;
      setBeat(nextBeat);
      setActiveCardIdx(topIdx);
      onBeatChangeRef.current?.(nextBeat, topIdx);
    };

    const enterStackBeat = (opts?: { depixelate?: boolean; quiet?: boolean }) => {
      sim.cardExtract = 1;
      sim.cardExtractTarget = 1;
      sim.packHiddenByVfx = true;
      if (opts?.depixelate) {
        sim.depixelateAmt = 1.0;
      }
      if (!opts?.quiet && soundEnabledRef.current) {
        defaultParallaxFoley.playShimmer(false);
      }
      syncReactBeat('stack');
    };

    const triggerFakeoutIfNeeded = (cardIdx: number) => {
      if (
        !enableFakeoutRef.current ||
        sim.fakeoutPlayed ||
        cardIdx !== resolvedChaseIdx ||
        reducedMotion
      ) {
        return;
      }
      sim.fakeoutPlayed = true;
      sim.fakeoutPhase = 'charging';
      sim.fakeoutAge = 0;
      setFakeoutStatus('charging');
      if (soundEnabledRef.current) defaultParallaxFoley.playFakeoutCharge();
    };

    /**
     * Dispatches the active Pluggable 3D Rip VFX Scheme (`classic`, `slash`, `lightning`,
     * `voxel`, `crystal`, or `vortex`) once the top tear seam crosses 94% or is tapped/Space-triggered!
     */
    const executePluggableRip = (speedHint = 0.9, pullAngleY = 0.25) => {
      if (sim.pack.stripDetached || sim.ripTransitionActive || wrapperRef.current?.paused) return;

      wrapperRef.current?.onRip();
      if (wrapperOnly && reducedMotion) {
        sim.pack.stripDetached = true;
        if (soundEnabledRef.current) defaultParallaxFoley.playStripOff();
        return;
      }
      const scheme = activeRipVfxRef.current;
      const accent = scheme === 'vortex' || scheme === 'voxel' ? PRINT_INK.sky : PRINT_INK.vermilion;
      const accentB = PRINT_INK.brass;

      sim.pack.stripDetached = true;
      sim.pack.tearProgress = 1;
      sim.pack.pinchTension = 0;
      sim.pack.stripVel.set(
        sim.pack.tearDir * (3.6 + clamp(speedHint, 0.3, 1.5) * 1.4),
        1.4 + pullAngleY * 0.7,
        0.55,
      );
      sim.pack.stripSpin = -sim.pack.tearDir * 3.8;
      sim.packOrbitTargetY = Math.round(sim.packOrbitTargetY / (Math.PI * 2)) * Math.PI * 2;
      sim.packOrbitVel = 0;
      foilPack.setTearLipGlow(0);

      if (scheme === 'classic') {
        // Exact 1:1 Parallax-Cards Silver Mouth pull-out
        sim.cardExtractTarget = wrapperOnly ? 1 : MOTION_PHYSICS.extractPeek;
        if (soundEnabledRef.current) defaultParallaxFoley.playStripOff(sim.pack.tearDir * 0.35);
        vfx.emitDebrisBurst(0, 1.25, 0.25, { count: 18, dirX: sim.pack.tearDir, colors: [accent, accentB, PRINT_INK.paper] });
        post.triggerImpact({ color: accent, shockStrength: 0.35, chroma: 0.18, bloomBoost: 0.14, impactFrame: 0.08 });
        syncReactBeat('silver-mouth');
        return;
      }

      // 5-Beat Dramatic 3D Pluggable Rip Climax (Hitstop + FOV Punch + Dynamic Flash + Optical Shockwave!)
      sim.ripTransitionActive = true;
      sim.ripTransitionKind = scheme;
      sim.ripTransitionAge = 0;
      sim.hitstopLeft = 0.065;
      sim.fovBoost = 3.4;
      sim.flashIntensity = 4.2;
      flashLight.color.set(accent);
      vfx.setTearCharge(0);
      post.triggerImpact({
        worldPos: new THREE.Vector3(0, 0.25, 0),
        color: accent,
        shockStrength: 0.72,
        chroma: 0.42,
        bloomBoost: 0.24,
        impactFrame: 0.22,
      });

      if (scheme === 'slash') {
        if (soundEnabledRef.current) defaultParallaxFoley.playSlashCut();
        vfx.triggerSlashRupture(accent, PRINT_INK.brass);
        scheduleTransient(() => {
          if (sim.beat === 'sealed') enterStackBeat({ quiet: true });
        }, 420);
      } else if (scheme === 'lightning') {
        if (soundEnabledRef.current) defaultParallaxFoley.playLightningStrikes(3);
        const heroTex = cardRuntimes[sim.stackOrder[0] ?? 0]?.bundle.nearTex ?? null;
        vfx.triggerLightning(PRINT_INK.sky, accent, heroTex);
        sim.packHiddenByVfx = true;
        scheduleTransient(() => {
          if (sim.beat === 'sealed') enterStackBeat({ quiet: true });
        }, 380);
      } else if (scheme === 'voxel') {
        if (soundEnabledRef.current) defaultParallaxFoley.playVoxelRebuild();
        sim.packHiddenByVfx = true;
        const packCanvas = packSkin.albedoCanvas;
        const targetCanvas = cardRuntimes[sim.stackOrder[0] ?? 0]?.bundle.coverCanvas ?? packSkin.backCanvas;
        vfx.triggerVoxelRebuild(packCanvas, targetCanvas, accent, () => {
          if (sim.beat === 'sealed') enterStackBeat({ depixelate: true, quiet: true });
        });
      } else if (scheme === 'crystal') {
        if (soundEnabledRef.current) defaultParallaxFoley.playCrystalShatter();
        sim.packHiddenByVfx = true;
        vfx.triggerCrystalShatter(PRINT_INK.brass, accent, () => {
          if (sim.beat === 'sealed') enterStackBeat({ quiet: true });
        });
      } else if (scheme === 'vortex') {
        if (soundEnabledRef.current) defaultParallaxFoley.playVortexImplode();
        vfx.triggerVortexImplosion(PRINT_INK.brass, accent, () => {
          sim.packHiddenByVfx = true;
          if (sim.beat === 'sealed') enterStackBeat({ quiet: true });
        });
      }
    };

    const enterSlabBeat = () => {
      const idx = sim.stackOrder.indexOf(resolvedChaseIdx);
      if (idx > 0) {
        sim.stackOrder.splice(idx, 1);
        sim.stackOrder.unshift(resolvedChaseIdx);
      }
      sim.flying = [];
      sim.inspectDragTargetX = 0;
      sim.inspectDragTargetY = 0;
      sim.inspectFlipTarget = 0;
      sim.fakeoutPhase = 'done';
      setFakeoutStatus('none');
      setInspectFlipped(false);
      setLoupeOn(false);
      sim.slabTarget = 1;
      sim.slabSnapped = false;
      slab.group.visible = true;
      syncReactBeat('slab');
      onCompleteRef.current?.(cards[resolvedChaseIdx]);
    };

    const commitSwipe = (dir: 1 | -1, speedNorm = 0.65) => {
      if (sim.beat !== 'stack' || sim.stackOrder.length === 0) return;
      if (sim.fakeoutPhase === 'charging') return;

      const topCardIdx = sim.stackOrder[0];
      if (topCardIdx === resolvedChaseIdx && sim.swipedCount >= Math.min(cards.length - 1, 1)) {
        sim.swipeTargetX = 0;
        sim.swipeTargetY = 0;
        enterSlabBeat();
        return;
      }

      sim.stackOrder.shift();
      sim.stackOrder.push(topCardIdx);
      sim.swipedCount += 1;

      sim.flying.push({
        cardIdx: topCardIdx,
        dir,
        t: 0,
        startX: sim.swipeX,
        startY: STACK_OFFSETS.baseY + sim.swipeY,
        startZ: STACK_OFFSETS.frontZ + 0.08,
        startRy: sim.tiltX * MOTION_PHYSICS.stackRotY,
        startRz: -sim.swipeX * 0.08,
        laneIdx: sim.flying.length % 3,
      });

      sim.swipeX = 0;
      sim.swipeY = 0;
      sim.swipeTargetX = 0;
      sim.swipeTargetY = 0;

      const nextTop = sim.stackOrder[0] ?? 0;
      if (soundEnabledRef.current) {
        defaultParallaxFoley.playCardSwipe(speedNorm, dir * 0.45);
      }
      // Subtle chromatic confetti/foil burst on high-rarity reveals!
      const nextCard = cards[nextTop];
      if (nextCard && (nextCard.rarity === 'SSR' || nextCard.rarity === 'CHASE')) {
        vfx.emitDebrisBurst(0, 0.1, 0.55, {
          count: nextCard.isChase ? 26 : 12,
          radial: true,
          colors: [RARITY_PEEK_HEX[nextCard.rarity], PRINT_INK.sky, PRINT_INK.paper],
        });
      }

      triggerFakeoutIfNeeded(nextTop);

      setActiveCardIdx(nextTop);
      onBeatChangeRef.current?.('stack', nextTop);
    };

    const swipePrev = () => {
      if (sim.beat !== 'stack' || sim.stackOrder.length <= 1) return;
      const last = sim.stackOrder.pop()!;
      sim.stackOrder.unshift(last);
      sim.swipedCount = Math.max(0, sim.swipedCount - 1);
      if (soundEnabledRef.current) defaultParallaxFoley.playCardSwipe(0.4, -0.3);
      setActiveCardIdx(last);
      onBeatChangeRef.current?.('stack', last);
    };

    const toggleInspect = () => {
      if (sim.beat === 'stack') {
        sim.inspectDragTargetX = 0;
        sim.inspectDragTargetY = 0;
        sim.inspectZoomTarget = 1;
        sim.inspectFlipTarget = 0;
        setInspectFlipped(false);
        setLoupeOn(false);
        if (soundEnabledRef.current) defaultParallaxFoley.playInspectPop();
        syncReactBeat('inspect');
      } else if (sim.beat === 'inspect') {
        sim.inspectDragTargetX = 0;
        sim.inspectDragTargetY = 0;
        sim.inspectZoomTarget = 1;
        sim.inspectFlipTarget = 0;
        setInspectFlipped(false);
        setLoupeOn(false);
        if (soundEnabledRef.current) defaultParallaxFoley.playDropBack();
        syncReactBeat('stack');
      }
    };

    const toggleInspectFlip = () => {
      if (sim.beat !== 'inspect') return;
      const next = sim.inspectFlipTarget < Math.PI * 0.5;
      sim.inspectFlipTarget = next ? Math.PI : 0;
      setInspectFlipped(next);
      if (next) setLoupeOn(false);
      if (soundEnabledRef.current) {
        if (next) defaultParallaxFoley.playInspectPop();
        else defaultParallaxFoley.playDropBack();
      }
    };

    const reseal = () => {
      clearTransientTimers();
      vfx.clearTransient();
      post.reset();
      sim.pack = createInitialPackDeformState();
      sim.packOrbitY = 0;
      sim.packOrbitTargetY = 0;
      sim.packOrbitVel = 0;
      sim.packOrbitX = 0;
      sim.packOrbitTargetX = 0;
      sim.cornerGrabbed = false;
      sim.targetTwist = 0;
      sim.targetFlex = 0;
      sim.autoTear.active = false;
      sim.autoTear.elapsed = 0;
      sim.lastMistAt = 0;
      sim.carouselX = 0;
      sim.carouselVx = 0;
      sim.hitstopLeft = 0;
      sim.fovBoost = 0;
      sim.flashIntensity = 0;
      foilPack.setTearLipGlow(0);
      renderPackSkin(0, true);
      sim.ripTransitionActive = false;
      sim.ripTransitionAge = 0;
      sim.packHiddenByVfx = false;
      sim.depixelateAmt = 0;
      sim.fakeoutPlayed = false;
      sim.fakeoutPhase = 'idle';
      sim.fakeoutAge = 0;
      sim.fakeoutFlash = 0;
      setFakeoutStatus('none');
      sim.airExhaled = false;
      sim.notchSnapped = false;
      sim.cardExtract = 0;
      sim.cardExtractTarget = 0;
      sim.stackOrder = cardRuntimes.map(rt => rt.index);
      sim.swipedCount = 0;
      sim.flying = [];
      sim.swipeX = 0;
      sim.swipeY = 0;
      sim.swipeTargetX = 0;
      sim.swipeTargetY = 0;
      sim.inspectAmt = 0;
      sim.inspectDragX = 0;
      sim.inspectDragY = 0;
      sim.inspectDragTargetX = 0;
      sim.inspectDragTargetY = 0;
      sim.inspectFlipAngle = 0;
      sim.inspectFlipTarget = 0;
      sim.inspectFlipVel = 0;
      setInspectFlipped(false);
      setLoupeOn(false);
      sim.slabProgress = 0;
      sim.slabTarget = 0;
      sim.slabSnapped = false;
      sim.slabSnapFlash = 0;
      sim.slabDragX = 0;
      sim.slabDragY = 0;
      slab.group.visible = false;
      if (foilPack) {
        foilPack.root.visible = true;
        foilPack.root.position.set(0, 0, 0);
        foilPack.root.rotation.set(0, 0, 0);
        foilPack.root.scale.setScalar(1);
        foilPack.stripGroup.visible = true;
        foilPack.stripGroup.position.set(0, 0, 0);
        foilPack.stripGroup.rotation.set(0, 0, 0);
      }
      if (soundEnabledRef.current) defaultParallaxFoley.playReseal();
      syncReactBeat('sealed');
    };

    const jumpToBeat = (target: PackBeat) => {
      if (target === 'sealed') {
        reseal();
        return;
      }
      if (target === 'silver-mouth') {
        reseal();
        sim.pack.tearProgress = 1;
        sim.pack.stripDetached = true;
        sim.pack.airPressure = 0.55;
        sim.pack.mouthGape = 1;
        sim.pack.stripPos.set(6, -8, 0);
        if (foilPack) foilPack.stripGroup.visible = false;
        sim.cardExtract = MOTION_PHYSICS.extractPeek;
        sim.cardExtractTarget = MOTION_PHYSICS.extractPeek;
        syncReactBeat('silver-mouth');
        return;
      }
      if (target === 'stack' || target === 'inspect') {
        clearTransientTimers();
        vfx.clearTransient();
        sim.pack.tearProgress = 1;
        sim.pack.stripDetached = true;
        sim.pack.airPressure = 0.55;
        sim.pack.mouthGape = 1;
        sim.packHiddenByVfx = true;
        if (foilPack) foilPack.root.visible = false;
        sim.cardExtract = 1;
        sim.cardExtractTarget = 1;
        sim.slabTarget = 0;
        sim.slabProgress = 0;
        slab.group.visible = false;
        sim.inspectFlipTarget = 0;
        setInspectFlipped(false);
        setLoupeOn(false);
        syncReactBeat(target);
        return;
      }
      if (target === 'slab') {
        clearTransientTimers();
        vfx.clearTransient();
        sim.pack.tearProgress = 1;
        sim.pack.stripDetached = true;
        sim.pack.airPressure = 0.55;
        sim.pack.mouthGape = 1;
        sim.packHiddenByVfx = true;
        if (foilPack) foilPack.root.visible = false;
        sim.cardExtract = 1;
        sim.cardExtractTarget = 1;
        sim.swipedCount = cards.length - 1;
        enterSlabBeat();
      }
    };

    const beginAutoTear = (speedHint = 1.0, pullAngleY = 0.25) => {
      if (sim.beat !== 'sealed' || sim.pack.stripDetached || sim.ripTransitionActive || sim.autoTear.active || wrapperRef.current?.paused) {
        return;
      }
      if (reducedMotion) {
        executePluggableRip(speedHint, pullAngleY);
        return;
      }
      sim.pointerDown = false;
      sim.pointerMode = 'none';
      sim.cornerGrabbed = false;
      sim.pack.tearDir = 1;
      sim.packOrbitTargetY = Math.round(sim.packOrbitTargetY / (Math.PI * 2)) * Math.PI * 2;
      sim.packOrbitTargetX = 0;
      sim.packOrbitVel = 0;
      sim.autoTear.active = true;
      sim.autoTear.elapsed = 0;
      sim.autoTear.duration = 0.68;
      sim.autoTear.speedHint = speedHint;
      sim.autoTear.pullAngleY = pullAngleY;
      sim.notchSnapped = false;
      sim.airExhaled = false;
      if (soundEnabledRef.current) defaultParallaxFoley.playCreak(0.45, -0.35);
    };

    engineApiRef.current = {
      jumpToBeat,
      swipeNext: (dir = 1) => commitSwipe(dir, 0.7),
      swipePrev,
      toggleInspect,
      toggleInspectFlip,
      triggerRipNow: () => {
        beginAutoTear(1.05, 0.28);
      },
      reseal,
      refreshPackSkin: (slideDir = 0) => {
        renderPackSkin(0, true);
        if (!reducedMotion && slideDir !== 0 && sim.beat === 'sealed') {
          sim.carouselX = slideDir * 3.4;
          sim.carouselVx = -slideDir * 2.2;
          sim.packOrbitY = slideDir * 0.56;
          sim.packOrbitTargetY = 0;
          sim.packOrbitVel = 0;
        }
      },
    };

    // 8. Responsive Resize Handler
    const handleResize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      const aspect = w / h;
      isPortraitViewport = aspect < 0.72;
      camera.aspect = aspect;
      camZ = wrapperOnly ? Math.max(6.85, 4.65 / aspect) : aspect < 0.72 ? 11.8 : aspect < 1.1 ? 10.2 : 9.45;
      camera.position.set(0, 0.08, camZ);
      camera.updateProjectionMatrix();
      post.resize(w, h, dpr);
    };

    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // 9. Pointer & Wheel Handlers (with 360° Sealed Pack Orbit + Tear-Charge + Corner Edge Peek!)
    const cancelHoldTimer = () => {
      if (sim.holdTimer !== null) {
        window.clearTimeout(sim.holdTimer);
        sim.holdTimer = null;
      }
    };

    const stopDemoOnUserInput = () => {
      if (demoRunningRef.current) {
        demoRunningRef.current = false;
        onDemoRunningChangeRef.current?.(false);
      }
    };

    const pointerToPackLocal = (nx: number, ny: number) => {
      const stageOffsetY = wrapperOnly ? 0.08 : -0.06;
      const halfHeight = camZ * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
      const worldX = nx * halfHeight * camera.aspect;
      const worldY = ny * halfHeight;
      const facingBack = Math.cos(sim.packOrbitY) < 0;
      const faceSign: 1 | -1 = facingBack ? -1 : 1;
      const localX = (worldX / (PACK_GEOMETRY.width * 0.5)) * faceSign;
      const localY = (worldY - stageOffsetY) / (PACK_GEOMETRY.height * 0.5);
      return { worldX, worldY, localX, localY, faceSign };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0 || sim.autoTear.active || (wrapperOnly && sim.pack.stripDetached)) return;
      if ((e.target as HTMLElement)?.closest('button')) return;
      stopDemoOnUserInput();
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      const hit = pointerToPackLocal(nx, ny);
      if (wrapperOnly) {
        if (Math.abs(hit.worldX) > 1.28 || Math.abs(hit.worldY) > 1.83) return;
      }

      const now = performance.now();
      sim.pointerDown = true;
      sim.pointerInside = true;
      sim.pointerNdcX = nx;
      sim.pointerNdcY = ny;
      sim.downClientX = e.clientX;
      sim.downClientY = e.clientY;
      sim.downTime = now;
      sim.lastClientX = e.clientX;
      sim.lastClientY = e.clientY;
      sim.lastMoveTime = now;
      sim.velX = 0;

      try {
        container.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic events
      }

      if (sim.beat === 'sealed') {
        if (hit.localY > 0.56 && (wrapperOnly || Math.abs(hit.localX) < 1.12)) {
          sim.pointerMode = 'tear';
          sim.pack.tearDir = nx > 0.08 ? -1 : 1;
          sim.pack.pinchTension = 0.15;
          if (soundEnabledRef.current) defaultParallaxFoley.playCreak(0.2, nx * 0.4);
        } else if (Math.abs(hit.localX) > 0.54 || hit.localY < -0.54) {
          // Corner / rim fingertip pinch grip: flattens edge, pulls diagonal folds & rotates in 3D!
          sim.pointerMode = 'pack-orbit';
          sim.cornerGrabbed = true;
          sim.packOrbitVel = 0;
          sim.pack.cornerX = clamp(hit.localX, -0.96, 0.96);
          sim.pack.cornerY = clamp(hit.localY, -0.92, 0.46);
          sim.pack.cornerPullX = 0;
          sim.pack.cornerPullY = 0;
          if (soundEnabledRef.current) defaultParallaxFoley.playCornerPinch(nx * 0.4);
        } else {
          // Plump nitrogen cushion belly squish (with volume conservation & rebound bounce on release!)
          sim.pointerMode = 'belly';
          sim.cornerGrabbed = false;
          sim.pack.bellyFace = hit.faceSign;
          sim.pack.bellyX = clamp(hit.localX, -0.84, 0.84);
          sim.pack.bellyY = clamp(hit.localY, -0.74, 0.58);
          if (soundEnabledRef.current) defaultParallaxFoley.playBellyPress(nx * 0.3);
        }
      } else if (sim.beat === 'silver-mouth') {
        sim.pointerMode = 'extract';
        if (soundEnabledRef.current) defaultParallaxFoley.playSlide(sim.cardExtract);
      } else if (sim.beat === 'stack') {
        sim.pointerMode = 'swipe';
        cancelHoldTimer();
        sim.holdTimer = window.setTimeout(() => {
          if (
            sim.pointerDown &&
            sim.pointerMode === 'swipe' &&
            Math.hypot(sim.lastClientX - sim.downClientX, sim.lastClientY - sim.downClientY) < 12
          ) {
            sim.pointerMode = 'inspect-drag';
            sim.swipeTargetX = 0;
            sim.swipeTargetY = 0;
            toggleInspect();
          }
        }, MOTION_PHYSICS.inspectHoldMs);
      } else if (sim.beat === 'inspect') {
        sim.pointerMode = 'inspect-drag';
      } else if (sim.beat === 'slab') {
        sim.pointerMode = 'slab-drag';
      }
    };

    const loupeRaycaster = new THREE.Raycaster();
    const loupeRayNdc = new THREE.Vector2();

    const onPointerMove = (e: PointerEvent) => {
      if (!e.isPrimary || (!sim.pointerDown && e.pointerType === 'touch')) return;
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      sim.pointerInside = true;
      sim.pointerNdcX = clamp(nx, -1, 1);
      sim.pointerNdcY = clamp(ny, -1, 1);

      // True 3D raycast onto active front card for pixel-accurate 2.38x Optical Jeweler's Loupe
      if (sim.beat === 'inspect' && loupeOnRef.current) {
        const topRt = cardRuntimes[sim.stackOrder[0] ?? 0];
        if (topRt) {
          loupeRayNdc.set(sim.pointerNdcX, sim.pointerNdcY);
          loupeRaycaster.setFromCamera(loupeRayNdc, camera);
          const hits = loupeRaycaster.intersectObject(topRt.frontFace, false);
          if (hits.length > 0 && hits[0].uv) {
            sim.loupeUvX = clamp(hits[0].uv.x, 0.08, 0.92);
            sim.loupeUvY = clamp(hits[0].uv.y, 0.08, 0.92);
          }
        }
      }

      if (!sim.pointerDown) return;

      const now = performance.now();
      const dtMs = Math.max(4, now - sim.lastMoveTime);
      const dxStep = e.clientX - sim.lastClientX;
      const dyStep = e.clientY - sim.lastClientY;
      sim.velX = lerp(sim.velX, (dxStep / dtMs) * 1000, 0.5);
      sim.lastClientX = e.clientX;
      sim.lastClientY = e.clientY;
      sim.lastMoveTime = now;

      const totalDx = e.clientX - sim.downClientX;
      const totalDy = e.clientY - sim.downClientY;
      const hit = pointerToPackLocal(nx, ny);

      if (sim.pointerMode === 'belly') {
        if (Math.abs(totalDx) > 34) {
          // Promote cleanly to corner-pinched 3D Foil Pack Spin Inspection!
          sim.pointerMode = 'pack-orbit';
          sim.cornerGrabbed = true;
          sim.packOrbitVel = 0;
          sim.pack.cornerX = clamp(hit.localX, -0.94, 0.94);
          sim.pack.cornerY = clamp(hit.localY, -0.88, 0.45);
          if (soundEnabledRef.current) defaultParallaxFoley.playCornerPinch(nx * 0.35);
        } else {
          // Roll the thumb dimple smoothly across the taut nitrogen pillow!
          sim.pack.bellyX = clamp(hit.localX, -0.84, 0.84);
          sim.pack.bellyY = clamp(hit.localY, -0.74, 0.58);
          const stepMag = Math.hypot(dxStep, dyStep);
          if (stepMag > 2.2 && soundEnabledRef.current) {
            defaultParallaxFoley.playFoilFlex(clamp(stepMag / 16, 0.2, 0.85), nx * 0.3);
          }
        }
      } else if (sim.pointerMode === 'pack-orbit') {
        const dYaw = dxStep * 0.0135;
        const dPitch = dyStep * 0.0072;
        sim.packOrbitTargetY += dYaw;
        sim.packOrbitVel = dYaw * 15;
        sim.packOrbitTargetX = clamp(sim.packOrbitTargetX + dPitch, -0.52, 0.52);

        // Drive torsional twist, flexural bend & slight corner tug proportional to drag force!
        const leverageY = Math.sign(sim.pack.cornerY || 1) * (0.45 + Math.abs(sim.pack.cornerY) * 0.55);
        sim.targetTwist = clamp(dYaw * 6.5 * -leverageY, -0.34, 0.34);
        sim.targetFlex = clamp(dPitch * 5.2 + Math.abs(dYaw) * 1.4, -0.24, 0.24);
        sim.pack.cornerPullX = clamp(sim.pack.cornerPullX * 0.72 + dxStep * 0.0045 * hit.faceSign, -0.14, 0.14);
        sim.pack.cornerPullY = clamp(sim.pack.cornerPullY * 0.72 - dyStep * 0.0045, -0.14, 0.14);

        const speed = Math.hypot(dxStep, dyStep);
        if (speed > 4.5 && soundEnabledRef.current) {
          defaultParallaxFoley.playFoilFlex(clamp(speed / 24, 0.25, 1.0), nx * 0.4);
        }
      } else if (sim.pointerMode === 'tear' && !sim.pack.stripDetached) {
        if (wrapperOnly && !sim.notchSnapped && Math.abs(totalDx) > 8) sim.pack.tearDir = totalDx < 0 ? -1 : 1;
        const directionalDx = totalDx * sim.pack.tearDir;
        const chaseAccent = packEdition.accent;
        // Smoothly turn pack back to front face if user spun it before ripping
        const frontSnap = Math.round(sim.packOrbitTargetY / (Math.PI * 2)) * Math.PI * 2;
        sim.packOrbitTargetY = lerp(sim.packOrbitTargetY, frontSnap, 0.32);
        sim.packOrbitTargetX = lerp(sim.packOrbitTargetX, 0, 0.32);
        sim.packOrbitVel = 0;

        if (!sim.notchSnapped) {
          sim.pack.pinchTension = clamp(directionalDx / MOTION_PHYSICS.pinchYieldPx, 0, 1.05);
          if (sim.pack.pinchTension > 0.25 && soundEnabledRef.current) {
            defaultParallaxFoley.playCreak(sim.pack.pinchTension, nx * 0.4);
          }
          if (sim.pack.pinchTension >= 1.0) {
            sim.notchSnapped = true;
            sim.pack.recoilKick = 1.0;
            sim.pack.tearProgress = 0.06;
            sim.pack.reboundWave = 0.72;
            if (soundEnabledRef.current) {
              defaultParallaxFoley.playNotchSnap(nx * 0.4);
              defaultParallaxFoley.playAirExhale(nx * 0.35);
            }
            sim.airExhaled = true;
          }
        } else {
          const tearWidthPx = wrapperOnly ? Math.min(165, rect.width * 0.28) : Math.max(155, rect.width * 0.26);
          const nextProg = clamp(
            0.06 + (directionalDx - MOTION_PHYSICS.pinchYieldPx) / tearWidthPx,
            0.06,
            1.0,
          );
          if (nextProg > sim.pack.tearProgress) {
            sim.pack.tearProgress = nextProg;
            vfx.setTearCharge(nextProg, chaseAccent);
            foilPack.setTearLipGlow(nextProg, chaseAccent);
            post.setTearCharge(nextProg, chaseAccent);
            if (Math.abs(nextProg - lastBakedGlow) > 0.09) {
              renderPackSkin(Math.min(1, nextProg * 1.25), false);
            }
            if (soundEnabledRef.current) {
              defaultParallaxFoley.playTear(nextProg, (nextProg - 0.5) * sim.pack.tearDir * 0.65);
              defaultParallaxFoley.playTearCharge(nextProg, (nextProg - 0.5) * 0.5);
              if (sim.pack.airVelocity > 0.08) {
                defaultParallaxFoley.playNitrogenHiss(
                  clamp(sim.pack.airVelocity * 1.2, 0.2, 1.0),
                  (nextProg - 0.5) * sim.pack.tearDir * 0.5,
                );
              }
            }
            if (now - sim.lastTearDebrisAt > 55) {
              sim.lastTearDebrisAt = now;
              const slitX = (sim.pack.tearDir > 0 ? nextProg - 0.5 : 0.5 - nextProg) * 2.0;
              vfx.emitDebrisBurst(slitX, 1.15, 0.25, {
                count: 4,
                dirX: sim.pack.tearDir,
                isVoxel: activeRipVfxRef.current === 'voxel',
                colors: [chaseAccent, packEdition.trim, packEdition.paper],
              });
            }
          }
          if (!sim.airExhaled && sim.pack.tearProgress >= 0.06) {
            sim.airExhaled = true;
            if (soundEnabledRef.current) defaultParallaxFoley.playAirExhale();
          }
          if (sim.pack.tearProgress >= MOTION_PHYSICS.tearDetachThreshold) {
            executePluggableRip(Math.abs(sim.velX) / 800, -totalDy / 220);
          }
        }
      } else if (sim.pointerMode === 'extract') {
        const nextExt = clamp(
          MOTION_PHYSICS.extractPeek + -totalDy / MOTION_PHYSICS.extractDragPx,
          0.22,
          1.0,
        );
        if (Math.abs(nextExt - sim.cardExtractTarget) > 0.025 && soundEnabledRef.current) {
          defaultParallaxFoley.playSlide(nextExt);
        }
        sim.cardExtractTarget = nextExt;
        if (nextExt >= MOTION_PHYSICS.extractLiveComplete) {
          sim.pointerMode = 'none';
          enterStackBeat();
        }
      } else if (sim.pointerMode === 'swipe') {
        if (Math.hypot(totalDx, totalDy) > 12) {
          cancelHoldTimer();
        }
        sim.swipeTargetX = clamp(totalDx / 122, -3.4, 3.4);
        sim.swipeTargetY = clamp(-totalDy / 260, -0.7, 0.7);
      } else if (sim.pointerMode === 'inspect-drag') {
        if (!loupeOnRef.current) {
          sim.inspectDragTargetX = clamp(sim.inspectDragTargetX + dxStep * 0.0068, -1.25, 1.25);
          sim.inspectDragTargetY = clamp(sim.inspectDragTargetY + dyStep * 0.0068, -1.15, 1.15);
        }
      } else if (sim.pointerMode === 'slab-drag') {
        sim.slabDragX = clamp(sim.slabDragX + dxStep * 0.006, -0.85, 0.85);
        sim.slabDragY = clamp(sim.slabDragY + dyStep * 0.005, -0.55, 0.55);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!sim.pointerDown || !e.isPrimary) return;
      cancelHoldTimer();
      const totalDx = e.clientX - sim.downClientX;
      const totalDy = e.clientY - sim.downClientY;
      const holdMs = performance.now() - sim.downTime;
      const wasTap = e.type === 'pointerup' && Math.hypot(totalDx, totalDy) < 10;
      const wasQuickTap = wasTap && holdMs < 220;

      if (sim.pointerMode === 'belly') {
        if (wrapperOnly && wasQuickTap) {
          beginAutoTear(1.0, 0.25);
        } else {
          // Elastic nitrogen cushion rebound pop on release!
          sim.pack.reboundWave = Math.max(sim.pack.reboundWave, 0.92);
          if (soundEnabledRef.current) defaultParallaxFoley.playBellyRebound(sim.pointerNdcX * 0.3);
        }
      } else if (sim.pointerMode === 'pack-orbit') {
        sim.cornerGrabbed = false;
        sim.targetTwist = 0;
        sim.targetFlex = 0;
        sim.packOrbitTargetX = 0;
        sim.pack.reboundWave = Math.max(sim.pack.reboundWave, 0.52);
        if (wasQuickTap) {
          sim.packOrbitTargetY = Math.round(sim.packOrbitTargetY / (Math.PI * 2)) * Math.PI * 2;
          sim.packOrbitVel = 0;
        } else if (soundEnabledRef.current) {
          defaultParallaxFoley.playBellyRebound(sim.pointerNdcX * 0.35);
        }
      } else if (sim.pointerMode === 'tear' && !sim.pack.stripDetached) {
        if (wasTap) {
          beginAutoTear(1.0, 0.28);
        } else if (e.type === 'pointerup' && (sim.pack.tearProgress > 0.48 || (wrapperOnly && Math.abs(totalDx) > 54))) {
          if (!sim.notchSnapped && soundEnabledRef.current) defaultParallaxFoley.playNotchSnap();
          if (!sim.airExhaled && soundEnabledRef.current) defaultParallaxFoley.playAirExhale();
          sim.notchSnapped = true;
          sim.airExhaled = true;
          executePluggableRip(1.0, 0.3);
        } else {
          sim.notchSnapped = false;
          sim.airExhaled = false;
          sim.pack.pinchTension = 0;
          sim.pack.tearProgress = 0;
          vfx.setTearCharge(0);
          foilPack.setTearLipGlow(0);
          renderPackSkin(0, false);
        }
      } else if (sim.pointerMode === 'extract') {
        if (wasTap || sim.cardExtractTarget > MOTION_PHYSICS.extractReleaseComplete) {
          enterStackBeat();
        } else {
          sim.cardExtractTarget = MOTION_PHYSICS.extractPeek;
        }
      } else if (sim.pointerMode === 'swipe') {
        const fastSwipe =
          Math.abs(sim.velX) > MOTION_PHYSICS.swipeVelocityPxPerSec &&
          Math.abs(totalDx) > MOTION_PHYSICS.swipeVelocityMinPx;
        if (Math.abs(totalDx) > MOTION_PHYSICS.swipeCommitPx || fastSwipe) {
          commitSwipe(totalDx >= 0 ? 1 : -1, clamp(Math.abs(sim.velX) / 900, 0.35, 1));
        } else {
          sim.swipeTargetX = 0;
          sim.swipeTargetY = 0;
        }
      } else if (sim.pointerMode === 'inspect-drag' && wasTap && !loupeOnRef.current) {
        if (Math.abs(sim.pointerNdcX) > 0.38) {
          toggleInspect();
        }
      }

      sim.pointerDown = false;
      sim.pointerMode = 'none';
      if (e.pointerType !== 'mouse') sim.pointerInside = false;
      try {
        container.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const onPointerLeave = () => {
      if (!sim.pointerDown) sim.pointerInside = false;
    };

    let wheelCooldown = 0;
    const onWheel = (e: WheelEvent) => {
      if (sim.beat === 'inspect') {
        e.preventDefault();
        const dy = clamp(e.deltaMode === 1 ? e.deltaY * 28 : e.deltaY, -120, 120);
        const factor = Math.exp(-dy * (e.ctrlKey ? 0.008 : 0.0022));
        sim.inspectZoomTarget = clamp(sim.inspectZoomTarget * factor, 0.65, 2.2);
        return;
      }
      if (sim.beat !== 'stack') return;
      const now = performance.now();
      if (now - wheelCooldown < 260) return;
      const mag = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(mag) > 22) {
        e.preventDefault();
        wheelCooldown = now;
        commitSwipe(mag > 0 ? -1 : 1, 0.65);
      }
    };

    container.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerup', onPointerUp);
    container.addEventListener('pointercancel', onPointerUp);
    container.addEventListener('pointerleave', onPointerLeave);
    container.addEventListener('wheel', onWheel, { passive: false });

    // 10. Keyboard Controls
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (container.closest('[inert]') || e.target instanceof HTMLButtonElement) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === '1' || k === 'r') {
        stopDemoOnUserInput();
        reseal();
      } else if (k === '3') {
        stopDemoOnUserInput();
        jumpToBeat('stack');
      } else if (k === '4') {
        stopDemoOnUserInput();
        jumpToBeat('slab');
      } else if (k === 'i') {
        stopDemoOnUserInput();
        if (sim.beat === 'stack' || sim.beat === 'inspect') toggleInspect();
      } else if (k === 'l') {
        if (sim.beat === 'inspect') setLoupeOn((v) => !v);
      } else if ((e.key === '+' || e.key === '=') && sim.beat === 'inspect') {
        e.preventDefault();
        sim.inspectZoomTarget = clamp(sim.inspectZoomTarget * 1.2, 0.65, 2.2);
        if (soundEnabledRef.current) defaultParallaxFoley.playZoomDetent(sim.inspectZoomTarget);
      } else if ((e.key === '-' || e.key === '_') && sim.beat === 'inspect') {
        e.preventDefault();
        sim.inspectZoomTarget = clamp(sim.inspectZoomTarget / 1.2, 0.65, 2.2);
        if (soundEnabledRef.current) defaultParallaxFoley.playZoomDetent(sim.inspectZoomTarget);
      } else if (e.key === '0' && sim.beat === 'inspect') {
        e.preventDefault();
        sim.inspectZoomTarget = 1;
        if (soundEnabledRef.current) defaultParallaxFoley.playZoomDetent(1);
      } else if (k === 'p' || k === 'd') {
        const nextDemo = !demoRunningRef.current;
        demoRunningRef.current = nextDemo;
        sim.demoElapsed = 0;
        sim.demoStage = 0;
        if (nextDemo) reseal();
        onDemoRunningChangeRef.current?.(nextDemo);
      } else if (k === 'm') {
        defaultParallaxFoley.toggleMute();
      } else if (e.key === 'Escape') {
        stopDemoOnUserInput();
        if (loupeOnRef.current) setLoupeOn(false);
        else if (sim.beat === 'inspect') toggleInspect();
        else if (sim.beat === 'slab') jumpToBeat('stack');
      } else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        stopDemoOnUserInput();
        if (sim.beat === 'sealed') {
          if (soundEnabledRef.current) defaultParallaxFoley.playNotchSnap();
          executePluggableRip(1.05, 0.3);
        } else if (sim.beat === 'silver-mouth') {
          enterStackBeat();
        } else if (sim.beat === 'stack') {
          commitSwipe(1, 0.72);
        } else if (sim.beat === 'inspect') {
          toggleInspectFlip();
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stopDemoOnUserInput();
        if (sim.beat === 'stack') swipePrev();
        else if (sim.beat === 'inspect') toggleInspect();
        else if (sim.beat === 'slab') jumpToBeat('stack');
      }
    };
    if (!wrapperOnly && showPhaseHud) window.addEventListener('keydown', onKeyDown);

    // 11. 120Hz Substepped Loop
    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const stepDemoDirector = (dt: number) => {
      if (!demoRunningRef.current) {
        sim.demoElapsed = 0;
        sim.demoStage = 0;
        return;
      }
      sim.demoElapsed += dt;
      const t = sim.demoElapsed;

      if (t < 2.2) {
        // Showcase 360° pack shimmer + gentle tilt
        sim.pointerInside = true;
        sim.pointerNdcX = Math.sin(t * 2.2) * 0.62;
        sim.pointerNdcY = Math.cos(t * 1.6) * 0.35;
        if (t > 0.7 && t < 1.8) {
          sim.packOrbitTargetY = Math.sin(((t - 0.7) / 1.1) * Math.PI) * 0.65;
        }
      } else if (t < 4.2) {
        const p = clamp((t - 2.2) / 1.8, 0, 1);
        sim.packOrbitTargetY = 0;
        sim.pack.tearDir = 1;
        if (p < 0.28) {
          sim.pack.pinchTension = p / 0.28;
        } else {
          if (sim.demoStage < 2) {
            sim.demoStage = 2;
            sim.notchSnapped = true;
            if (soundEnabledRef.current) defaultParallaxFoley.playNotchSnap();
          }
          sim.pack.tearProgress = clamp((p - 0.28) / 0.68, 0.05, 0.96);
          vfx.setTearCharge(sim.pack.tearProgress, PRINT_INK.vermilion);
          if (sim.pack.tearProgress >= 0.94 && sim.demoStage < 4) {
            sim.demoStage = 4;
            executePluggableRip(1.1, 0.35);
          }
        }
      } else if (t < 6.5) {
        if (sim.beat === 'silver-mouth') {
          const p = smoothstep(4.5, 6.2, t);
          sim.cardExtractTarget = lerp(MOTION_PHYSICS.extractPeek, 0.92, p);
          if (p > 0.92 && sim.demoStage < 5) {
            sim.demoStage = 5;
            enterStackBeat();
          }
        }
      } else if (t < 11.4) {
        sim.pointerInside = true;
        sim.pointerNdcX = Math.sin(t * 2.4) * 0.65;
        sim.pointerNdcY = Math.cos(t * 1.9) * 0.4;
        if (t > 7.8 && sim.demoStage < 6) {
          sim.demoStage = 6;
          commitSwipe(1, 0.78);
        } else if (t > 9.3 && sim.demoStage < 7) {
          sim.demoStage = 7;
          commitSwipe(-1, 0.8);
        } else if (t > 10.7 && sim.demoStage < 8 && cards.length > 3) {
          sim.demoStage = 8;
          commitSwipe(1, 0.75);
        }
      } else if (t < 16.0) {
        if (sim.demoStage < 9) {
          sim.demoStage = 9;
          toggleInspect();
        }
        const local = t - 11.6;
        sim.inspectDragTargetX = Math.sin(local * 1.65) * 0.78;
        sim.inspectDragTargetY = Math.cos(local * 1.3) * 0.42;
      } else if (t < 19.6) {
        if (sim.demoStage < 10) {
          sim.demoStage = 10;
          toggleInspect();
          const cIdx = sim.stackOrder.indexOf(resolvedChaseIdx);
          if (cIdx > 0) {
            sim.stackOrder.splice(cIdx, 1);
            sim.stackOrder.unshift(resolvedChaseIdx);
            setActiveCardIdx(resolvedChaseIdx);
            triggerFakeoutIfNeeded(resolvedChaseIdx);
          }
          sim.swipedCount = cards.length - 1;
        }
        sim.pointerInside = true;
        sim.pointerNdcX = Math.sin(t * 2.8) * 0.72;
        sim.pointerNdcY = Math.sin(t * 1.7) * 0.35;
      } else if (t < 24.5) {
        if (sim.demoStage < 11) {
          sim.demoStage = 11;
          enterSlabBeat();
        }
        sim.pointerInside = true;
        sim.pointerNdcX = Math.sin((t - 19.6) * 1.55) * 0.68;
        sim.pointerNdcY = Math.cos((t - 19.6) * 1.15) * 0.38;
      } else {
        demoRunningRef.current = false;
        onDemoRunningChangeRef.current?.(false);
      }
    };

    const animate = (now: number) => {
      if (wrapperRef.current?.paused || container.closest('[inert]')) {
        lastTime = now;
        rafId = window.requestAnimationFrame(animate);
        return;
      }
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      // 5-Beat Hitstop time dilation on peak impact!
      let effDt = rawDt;
      if (sim.hitstopLeft > 0) {
        sim.hitstopLeft = Math.max(0, sim.hitstopLeft - rawDt);
        effDt = rawDt * 0.16;
      }

      const steps = Math.max(1, Math.min(4, Math.ceil(effDt / MOTION_PHYSICS.substepDt)));
      const dt = effDt / steps;

      for (let s = 0; s < steps; s++) {
        stepDemoDirector(showPhaseHud ? dt : dt * 1.55);

        const idle = reducedMotion ? 0 : MOTION_PHYSICS.idleAmp * Math.sin(elapsed * MOTION_PHYSICS.idleFreq);
        let tX = idle;
        let tY = 0.41 * idle;
        if (sim.pointerInside && (!reducedMotion || sim.pointerDown)) {
          tX = clamp(sim.pointerNdcX * 1.23 + idle, -1, 1);
          tY = clamp(sim.pointerNdcY + 0.41 * idle, -1, 1);
        } else if (gyroRef.current.active && !reducedMotion) {
          tX = clamp(gyroRef.current.x + idle * 0.4, -1, 1);
          tY = clamp(gyroRef.current.y + idle * 0.25, -1, 1);
        }
        const tiltAlpha = 1 - Math.exp(-dt * MOTION_PHYSICS.tiltDamping);
        sim.tiltX += (tX - sim.tiltX) * tiltAlpha;
        sim.tiltY += (tY - sim.tiltY) * tiltAlpha;

        // 360° Inertial Sealed Pack Spin + 2-Axis Corner Pitch + Weighted Carousel Edition Spring
        if (sim.pointerMode !== 'pack-orbit' && Math.abs(sim.packOrbitVel) > 0.004) {
          sim.packOrbitTargetY += sim.packOrbitVel * dt;
          sim.packOrbitVel *= Math.exp(-4.6 * dt);
        }
        sim.packOrbitY += (sim.packOrbitTargetY - sim.packOrbitY) * (1 - Math.exp(-dt * 12));
        sim.packOrbitX += (sim.packOrbitTargetX - sim.packOrbitX) * (1 - Math.exp(-dt * 10));
        if (sim.pointerMode !== 'pack-orbit') {
          // Inertial angular momentum subtly twists the taut nitrogen pouch while spinning freely!
          sim.targetTwist = clamp(-sim.packOrbitVel * 0.045, -0.22, 0.22);
          sim.targetFlex *= Math.exp(-dt * 8);
        } else {
          sim.targetTwist *= Math.exp(-dt * 7);
          sim.targetFlex *= Math.exp(-dt * 7);
        }

        // Cinematic Physical Auto-Tear Sequence (click "立即拆包" / quick tap -> visible tear + slow nitrogen exhale!)
        if (sim.autoTear.active && !sim.pack.stripDetached) {
          sim.autoTear.elapsed += dt;
          const u = clamp(sim.autoTear.elapsed / sim.autoTear.duration, 0, 1);
          const chaseAccent = packEdition.accent;
          if (u < 0.16) {
            sim.pack.pinchTension = smoothstep(0, 0.16, u);
          } else {
            if (!sim.notchSnapped) {
              sim.notchSnapped = true;
              sim.airExhaled = true;
              sim.pack.pinchTension = 0;
              sim.pack.recoilKick = 1.0;
              sim.pack.reboundWave = 0.7;
              if (soundEnabledRef.current) {
                defaultParallaxFoley.playNotchSnap(-0.35);
                defaultParallaxFoley.playAirExhale(-0.2);
              }
            }
            const tearT = (u - 0.16) / 0.84;
            const easedTear = tearT < 0.5 ? 2 * tearT * tearT : 1 - Math.pow(-2 * tearT + 2, 2) / 2;
            const nextProg = clamp(0.06 + easedTear * 0.92, 0.06, 0.98);
            sim.pack.tearProgress = nextProg;
            vfx.setTearCharge(nextProg, chaseAccent);
            foilPack.setTearLipGlow(nextProg, chaseAccent);
            post.setTearCharge(nextProg, chaseAccent);
            if (Math.abs(nextProg - lastBakedGlow) > 0.12) {
              renderPackSkin(Math.min(1, nextProg * 1.2), false);
            }
            if (soundEnabledRef.current) {
              defaultParallaxFoley.playTear(nextProg, (nextProg - 0.5) * 0.6);
            }
          }
          if (u >= 1) {
            sim.autoTear.active = false;
            executePluggableRip(sim.autoTear.speedHint, sim.autoTear.pullAngleY);
          }
        }

        const cAcc = -sim.carouselX * 185 - sim.carouselVx * 16;
        sim.carouselVx += cAcc * dt;
        sim.carouselX += sim.carouselVx * dt;
        if (Math.abs(sim.carouselX) < 0.001 && Math.abs(sim.carouselVx) < 0.001) {
          sim.carouselX = 0;
          sim.carouselVx = 0;
        }

        // Dynamic HDR Flash Light & FOV Punch decay
        if (sim.fovBoost > 0.01) sim.fovBoost *= Math.exp(-8.5 * dt);
        else sim.fovBoost = 0;
        if (sim.flashIntensity > 0.01) sim.flashIntensity *= Math.exp(-7.5 * dt);
        else sim.flashIntensity = 0;

        // 120Hz Nitrogen Cushion, Corner Pinch, Torsional Twist & Slow Orifice Deflation Physics
        stepNitrogenPhysics(sim.pack, dt, {
          targetBelly: demoRunningRef.current ? sim.pack.bellyPress : sim.pointerMode === 'belly' ? 1 : 0,
          targetCornerPinch: sim.cornerGrabbed ? 1 : 0,
          targetTwist: sim.targetTwist,
          targetFlex: sim.targetFlex,
        });

        // Continuous translucent cold nitrogen vapor mist escaping the active tear seam!
        if (
          sim.pack.airVelocity > 0.055 &&
          !sim.packHiddenByVfx &&
          foilPack.root.visible &&
          elapsed - sim.lastMistAt > 0.062
        ) {
          sim.lastMistAt = elapsed;
          const openProg = sim.pack.stripDetached ? 0.5 + Math.sin(elapsed * 9) * 0.35 : sim.pack.tearProgress;
          const slitX = (sim.pack.tearDir > 0 ? openProg - 0.5 : 0.5 - openProg) * 1.78;
          const stageOffY = wrapperOnly ? 0.08 : -0.06;
          vfx.emitNitrogenMist(
            slitX,
            stageOffY + PACK_GEOMETRY.tearSeamY + 0.05,
            0.26,
            sim.pack.tearDir * 0.45,
            clamp(sim.pack.airVelocity * 1.35, 0.25, 1.1),
            sim.pack.stripDetached ? 2 : 3,
          );
        }

        const targetGape = sim.pack.stripDetached ? 1.0 : sim.pack.tearProgress * 0.48;
        sim.pack.mouthGape += (targetGape - sim.pack.mouthGape) * (1 - Math.exp(-dt * 7.5));
        foilPack?.updateStripSprings(sim.pack, dt, sim.pointerMode === 'tear' || sim.autoTear.active);

        // Special Rip Transition timers (slash recoil, vortex implode)
        if (sim.ripTransitionActive) {
          sim.ripTransitionAge += dt;
          if (sim.ripTransitionAge > 1.25) sim.ripTransitionActive = false;
        }

        // De-Pixelation Mosaic Sweep decay (`1 -> 0` over ~0.85s)
        if (sim.depixelateAmt > 0.001) {
          sim.depixelateAmt = Math.max(0, sim.depixelateAmt - dt * 1.18);
        }

        // Fake-out Chase Upgrade timer (0.68s shiver -> EXPLODE!)
        if (sim.fakeoutPhase === 'charging') {
          sim.fakeoutAge += dt;
          if (sim.fakeoutAge >= 0.68) {
            sim.fakeoutPhase = 'done';
            sim.fakeoutFlash = 1.25;
            setFakeoutStatus('broken');
            vfx.triggerShockwave(PRINT_INK.vermilion, PRINT_INK.brass);
            vfx.emitDebrisBurst(0, 0, 0.72, {
              count: 42,
              radial: true,
              colors: [PRINT_INK.vermilion, PRINT_INK.brass, PRINT_INK.sky, PRINT_INK.paper],
            });
            vfx.shakeIntensity = Math.max(vfx.shakeIntensity, 0.34);
            sim.fovBoost = Math.max(sim.fovBoost, 3.0);
            sim.flashIntensity = Math.max(sim.flashIntensity, 4.8);
            flashLight.color.set(PRINT_INK.vermilion);
            post.triggerImpact({
              color: PRINT_INK.vermilion,
              shockStrength: 0.78,
              chroma: 0.46,
              bloomBoost: 0.3,
              impactFrame: 0.28,
            });
            if (soundEnabledRef.current) defaultParallaxFoley.playFakeoutBreak();
            scheduleTransient(() => setFakeoutStatus('none'), 1600);
          }
        }
        if (sim.fakeoutFlash > 0) {
          sim.fakeoutFlash = Math.max(0, sim.fakeoutFlash - dt * 2.4);
        }

        // Card Extraction
        const extRate = sim.pointerMode === 'extract' ? 18 : 7.5;
        sim.cardExtract += (sim.cardExtractTarget - sim.cardExtract) * (1 - Math.exp(-dt * extRate));

        // Swipe & Flight
        const swipeRate = sim.pointerMode === 'swipe' ? 22 : 12;
        const swAlpha = 1 - Math.exp(-dt * swipeRate);
        sim.swipeX += (sim.swipeTargetX - sim.swipeX) * swAlpha;
        sim.swipeY += (sim.swipeTargetY - sim.swipeY) * swAlpha;
        for (let i = sim.flying.length - 1; i >= 0; i--) {
          sim.flying[i].t += dt * MOTION_PHYSICS.swipeArcSpeed;
          if (sim.flying[i].t >= 1) sim.flying.splice(i, 1);
        }

        // Inspect, Optical Zoom, Loupe & 180° Flip Spring
        const targetInspect = sim.beat === 'inspect' ? 1 : 0;
        sim.inspectAmt += (targetInspect - sim.inspectAmt) * (1 - Math.exp(-dt * MOTION_PHYSICS.inspectLerp));
        sim.inspectZoom += (sim.inspectZoomTarget - sim.inspectZoom) * (1 - Math.exp(-dt * 12));
        const idAlpha = 1 - Math.exp(-dt * 11);
        sim.inspectDragX += (sim.inspectDragTargetX - sim.inspectDragX) * idAlpha;
        sim.inspectDragY += (sim.inspectDragTargetY - sim.inspectDragY) * idAlpha;

        const targetLoupe = sim.beat === 'inspect' && loupeOnRef.current ? 1 : 0;
        sim.loupeOpen += (targetLoupe - sim.loupeOpen) * (1 - Math.exp(-dt * 14));

        const flipAcc =
          MOTION_PHYSICS.flipStiffness * (sim.inspectFlipTarget - sim.inspectFlipAngle) -
          MOTION_PHYSICS.flipDamping * sim.inspectFlipVel;
        sim.inspectFlipVel += flipAcc * dt;
        sim.inspectFlipAngle += sim.inspectFlipVel * dt;

        // Graded Acrylic Slab Entrance + Ultrasonic GEM MT 10 Laser Scan!
        sim.slabProgress += (sim.slabTarget - sim.slabProgress) * (1 - Math.exp(-dt * MOTION_PHYSICS.slabLerp));
        if (sim.slabTarget > 0.5 && !sim.slabSnapped && sim.slabProgress > MOTION_PHYSICS.slabSnapThreshold) {
          sim.slabSnapped = true;
          sim.slabSnapFlash = 1.0;
          vfx.triggerLaserGradeScan(PRINT_INK.sky, PRINT_INK.vermilion);
          vfx.triggerShockwave(PRINT_INK.sky, PRINT_INK.brass);
          sim.flashIntensity = Math.max(sim.flashIntensity, 3.2);
          flashLight.color.set(PRINT_INK.sky);
          post.triggerImpact({
            color: PRINT_INK.sky,
            shockStrength: 0.45,
            chroma: 0.22,
            bloomBoost: 0.2,
            impactFrame: 0.14,
          });
          if (soundEnabledRef.current) {
            defaultParallaxFoley.playSlabLock();
            defaultParallaxFoley.playGradeLaserScan();
          }
        }
        if (sim.slabSnapFlash > 0) {
          sim.slabSnapFlash = Math.max(0, sim.slabSnapFlash - dt * MOTION_PHYSICS.slabFlashDecay);
        }
        if (sim.pointerMode !== 'slab-drag') {
          sim.slabDragX *= Math.exp(-dt * 3.5);
          sim.slabDragY *= Math.exp(-dt * 3.5);
        }

        // Step 3D Rip VFX Engine
        vfx.update(dt);
      }

      // Camera FOV punch + micro-shake + dynamic flash light!
      flashLight.intensity = sim.flashIntensity;
      const nextFov = baseFov + sim.fovBoost;
      if (Math.abs(camera.fov - nextFov) > 0.015) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }
      const shk = vfx.shakeIntensity;
      camera.position.set(
        shk > 0.002 ? Math.sin(elapsed * 68) * shk * 0.22 : 0,
        0.08 + (shk > 0.002 ? Math.cos(elapsed * 54) * shk * 0.16 : 0),
        camZ,
      );

      // --- Update Foil Pack ---
      const stageOffsetY = wrapperOnly ? 0.08 : -0.06;
      let activePackPosY = stageOffsetY;
      let activePackPosZ = 0;
      let activePackTiltX = -sim.tiltY * MOTION_PHYSICS.packRotX;
      let activePackTiltY = sim.tiltX * MOTION_PHYSICS.packRotY;
      let activePackTiltZ = sim.tiltX * MOTION_PHYSICS.packRotZ;

      if (foilPack) {
        const dropA = smoothstep(0.38, 0.94, sim.cardExtract);
        const dropO = smoothstep(0.72, 1.0, sim.cardExtract);
        foilPack.root.visible = !sim.packHiddenByVfx && dropO < 0.96 && sim.beat !== 'slab';
        if (foilPack.root.visible) {
          foilPack.updateGeometry(sim.pack, elapsed);
          const idleFloatY = sim.beat === 'sealed' && !reducedMotion ? Math.sin(elapsed * 1.85) * 0.042 : 0;
          const tearResistTremor =
            sim.pointerMode === 'tear' && sim.pack.tearProgress > 0.06
              ? 0.009 + Math.max(0, sim.pack.tearProgress - 0.45) * 0.042
              : 0;
          const jitterX = tearResistTremor > 0 ? Math.sin(elapsed * 95) * tearResistTremor : 0;
          const jitterY = tearResistTremor > 0 ? Math.cos(elapsed * 124) * tearResistTremor * 0.65 : 0;

          let dropY = stageOffsetY + idleFloatY + jitterY - dropA * Math.max(5.5, 2.3 + 0.32 * camZ);
          let packScale = lerp(1, 0.62, dropO);
          let slashShiftX = sim.carouselX + jitterX;
          let slashRotZ = -sim.carouselX * 0.036 + (wrapperOnly && !reducedMotion ? 0.058 : 0);

          // Archetype-specific pack physical animation!
          if (sim.ripTransitionActive && sim.ripTransitionKind === 'slash') {
            const p = smoothstep(0.08, 0.52, sim.ripTransitionAge);
            slashShiftX = -p * 1.45;
            dropY -= p * 1.65;
            slashRotZ = p * 0.28;
          } else if (sim.ripTransitionActive && sim.ripTransitionKind === 'vortex') {
            const p = clamp(sim.ripTransitionAge / 0.42, 0, 1);
            packScale *= Math.max(0.04, 1 - p * p * 0.94);
            slashRotZ = p * 1.4;
          }

          const silverMouthTilt = sim.beat === 'silver-mouth' ? 0.14 : 0;
          const packTiltX =
            -sim.tiltY * MOTION_PHYSICS.packRotX +
            sim.packOrbitX +
            sim.pack.mouthGape * (1 - dropO) * 0.16 +
            silverMouthTilt;
          const packTiltY = sim.tiltX * MOTION_PHYSICS.packRotY + sim.packOrbitY - (wrapperOnly && !reducedMotion ? 0.14 : 0);
          const packTiltZ = sim.tiltX * MOTION_PHYSICS.packRotZ + slashRotZ;
          const dropZ = dropY * Math.tan(packTiltX) - 0.7 * dropO;

          foilPack.root.position.set(slashShiftX, dropY, dropZ);
          foilPack.root.rotation.set(packTiltX, packTiltY, packTiltZ);
          foilPack.root.scale.setScalar(packScale);

          activePackPosY = dropY;
          activePackPosZ = dropZ;
          activePackTiltX = packTiltX;
          activePackTiltY = packTiltY;
          activePackTiltZ = packTiltZ;
        }
      }

      // --- Update Graded Acrylic Slab ---
      const slabF = smoothstep(0, 1, sim.slabProgress);
      if (slabF > 0.005) {
        slab.group.visible = true;
        const targetZ = isPortraitViewport ? 0.52 : 0.25;
        const baseScale = isPortraitViewport ? 0.96 : 1.0;
        const snapPulse = 1 + Math.sin(sim.slabSnapFlash * Math.PI) * 0.03;

        slab.group.position.set(0, stageOffsetY - 0.08, lerp(-2.4, targetZ, slabF));
        slab.group.rotation.set(
          lerp(0.16, -sim.tiltY * 0.17 + sim.slabDragY, slabF),
          lerp(-Math.PI * 0.44, sim.tiltX * 0.24 + sim.slabDragX, slabF),
          lerp(-0.08, sim.tiltX * 0.015, slabF),
        );
        slab.group.scale.setScalar(lerp(0.76, baseScale, slabF) * snapPulse);
      } else {
        slab.group.visible = false;
      }

      // --- Update All 11 Cards ---
      const insidePackPhase = sim.beat === 'sealed' || sim.beat === 'silver-mouth';
      const isFlat2D = renderModeRef.current === '2d' ? 1.0 : 0.0;
      const overrideFoilIdx = foilOverrideRef.current
        ? FOIL_FINISH_INDEX[foilOverrideRef.current]
        : null;

      // Corner Edge Peek strength (0..1 when slowly dragging front card in Beat 3)
      const peekStrength =
        sim.beat === 'stack' ? clamp((Math.abs(sim.swipeX) - 0.14) / 0.85, 0, 1) : 0;

      const flyingMap = new Map<number, FlyingCardAnim>();
      for (const f of sim.flying) flyingMap.set(f.cardIdx, f);

      for (let depth = 0; depth < sim.stackOrder.length; depth++) {
        const cardIdx = sim.stackOrder[depth];
        const rt = cardRuntimes[cardIdx];
        const fly = flyingMap.get(cardIdx);
        const phase =
          ((elapsed + cardIdx * MOTION_PHYSICS.shaderCardOffsetSec) * Math.PI * 2) /
          MOTION_PHYSICS.shaderLoopSeconds;

        if (sim.beat === 'sealed') {
          rt.group.visible = false;
          continue;
        }

        const tooDeep = depth > STACK_OFFSETS.maxVisibleDepth && !fly && slabF < 0.01;
        rt.group.visible = !tooDeep;
        if (!rt.group.visible) continue;

        const baseX = STACK_OFFSETS.x[depth] ?? 0;
        const baseY = STACK_OFFSETS.baseY + (STACK_OFFSETS.y[depth] ?? -0.2);
        const baseZ = STACK_OFFSETS.frontZ - depth * STACK_OFFSETS.zStep;
        const baseRz = STACK_OFFSETS.rotZ[depth] ?? 0;
        const baseScale = 1 - depth * STACK_OFFSETS.scaleStep;

        let x: number = baseX;
        let y: number = baseY;
        let z: number = baseZ;
        let rx: number = -sim.tiltY * MOTION_PHYSICS.stackRotX * (1 - isFlat2D * 0.72);
        let ry: number = sim.tiltX * MOTION_PHYSICS.stackRotY * (1 - isFlat2D * 0.72);
        let rz: number = baseRz;
        let sc: number = baseScale;
        let eclipse = 0;
        let shaderAngleX = sim.tiltX;
        let shaderAngleY = sim.tiltY;
        let peekGlow = 0;

        if (insidePackPhase) {
          const localSlideY =
            lerp(0.56, 1.28, clamp((sim.cardExtract - 0.22) / 0.7, 0, 1)) - depth * 0.018;
          const localInsideZ = -0.015 - depth * 0.012;
          const insideVec = new THREE.Vector3(0, localSlideY, localInsideZ).applyEuler(
            new THREE.Euler(activePackTiltX, activePackTiltY, activePackTiltZ),
          );
          const freeBlend = smoothstep(0.62, 0.98, sim.cardExtract);

          x = lerp(insideVec.x, baseX, freeBlend);
          y = lerp(activePackPosY + insideVec.y, baseY, freeBlend);
          z = lerp(activePackPosZ + insideVec.z, baseZ, freeBlend);
          rx = lerp(activePackTiltX, -sim.tiltY * MOTION_PHYSICS.stackRotX, freeBlend);
          ry = lerp(activePackTiltY, sim.tiltX * MOTION_PHYSICS.stackRotY, freeBlend);
          rz = lerp(activePackTiltZ, baseRz, freeBlend);
          sc = lerp(0.92, baseScale, freeBlend);
        } else if (fly) {
          const t = fly.t;
          const d = fly.dir;
          const K = fly.laneIdx;
          const backIdx = Math.min(sim.stackOrder.length - 1, STACK_OFFSETS.maxVisibleDepth);
          const backX = STACK_OFFSETS.x[backIdx] ?? 0;
          const backY = STACK_OFFSETS.baseY + (STACK_OFFSETS.y[backIdx] ?? -0.1);
          const backZ = STACK_OFFSETS.frontZ - backIdx * STACK_OFFSETS.zStep;

          if (t < 0.4) {
            const p = 1 - Math.pow(1 - t / 0.4, 2.1);
            x = lerp(fly.startX, d * 2.27, p);
            y = lerp(fly.startY, 0.16, p);
            z = lerp(fly.startZ, 1.04 + K * 0.09, p);
            rz = lerp(fly.startRz, -d * 0.173, p);
            ry = lerp(fly.startRy, ry + d * 0.54, p);
            sc = lerp(1, 0.96, p);
          } else if (t < 0.58) {
            const p = smoothstep(0.4, 0.58, t);
            x = lerp(d * 2.27, d * 2.24, p);
            y = lerp(0.16, 0.04, p);
            z = lerp(1.04 + K * 0.09, -0.61 - K * 0.09, p);
            rz = lerp(-d * 0.173, -d * 0.14, p);
            ry = lerp(ry + d * 0.54, ry, p);
            sc = lerp(0.96, 0.93, p);
          } else {
            const p = smoothstep(0.58, 1.0, t);
            x = lerp(d * 2.24, backX, p);
            y = lerp(0.04, backY, p);
            z = lerp(-0.61 - K * 0.09, backZ, p * p * p);
            rz = lerp(-d * 0.14, STACK_OFFSETS.rotZ[backIdx] ?? 0, p);
            sc = lerp(0.93, 1 - backIdx * STACK_OFFSETS.scaleStep, p);
          }
        } else if (slabF > 0.005) {
          if (depth === 0) {
            const slabPos = slab.group.position;
            const slabRot = slab.group.rotation;
            const slabScale = slab.group.scale.x;

            const seatOffset = new THREE.Vector3(
              0,
              SLAB_GEOMETRY.cardSeatY * slabScale,
              SLAB_GEOMETRY.cardSeatZ * slabScale,
            ).applyEuler(slabRot);

            x = lerp(baseX, slabPos.x + seatOffset.x, slabF);
            y = lerp(baseY, slabPos.y + seatOffset.y, slabF);
            z = lerp(baseZ, slabPos.z + seatOffset.z, slabF);
            rx = lerp(rx, slabRot.x, slabF);
            ry = lerp(ry, slabRot.y, slabF);
            rz = lerp(rz, slabRot.z, slabF);
            sc = lerp(baseScale, SLAB_GEOMETRY.cardSeatScale * slabScale * 0.96, slabF);
            shaderAngleX = clamp(sim.tiltX + sim.slabDragX * 1.4, -1.5, 1.5);
            shaderAngleY = clamp(sim.tiltY - sim.slabDragY * 1.4, -1.5, 1.5);
          } else {
            const side = depth % 2 === 0 ? 1 : -1;
            const scatterX = side * (6.2 + Math.abs(depth - 5) * 1.25);
            x = lerp(baseX, scatterX, slabF);
            y = lerp(baseY, baseY - 0.6 * slabF, slabF);
            z = lerp(baseZ, -2.5, slabF);
            rz = lerp(baseRz, side * 0.45, slabF);
            eclipse = slabF * 0.7;
            if (slabF > 0.92) rt.group.visible = false;
          }
        } else {
          if (depth === 0) {
            const insp = sim.inspectAmt;
            const dragX = sim.swipeX * (1 - insp);
            const dragY = sim.swipeY * (1 - insp);

            // Fake-out Chase Upgrade shiver vibration!
            const shiver =
              sim.fakeoutPhase === 'charging' && rt.isChase
                ? Math.sin(elapsed * 72) * 0.045 * (0.4 + sim.fakeoutAge * 1.1)
                : 0;

            const targetZ = isPortraitViewport
              ? MOTION_PHYSICS.inspectZPortrait
              : MOTION_PHYSICS.inspectZLandscape;
            const targetSc = isPortraitViewport
              ? MOTION_PHYSICS.inspectScalePortrait
              : MOTION_PHYSICS.inspectScaleLandscape;

            x = lerp(baseX + dragX + shiver, 0, insp);
            y = lerp(baseY + dragY + Math.abs(shiver) * 0.5, -0.06, insp);
            z = lerp(
              baseZ + Math.abs(dragX) * 0.12,
              targetZ - 0.18 + (sim.inspectZoom - 1) * 1.45,
              insp,
            );
            sc = lerp(
              baseScale * (1 + sim.fakeoutFlash * 0.045),
              targetSc * (0.98 + (sim.inspectZoom - 1) * 0.12),
              insp,
            );

            const inspectYaw = clamp(
              sim.tiltX * 0.46 + sim.inspectDragX * 0.62,
              -MOTION_PHYSICS.inspectMaxYaw,
              MOTION_PHYSICS.inspectMaxYaw,
            );
            const inspectPitch = clamp(
              -sim.tiltY * 0.34 + sim.inspectDragY * 0.52,
              -MOTION_PHYSICS.inspectMaxPitch,
              MOTION_PHYSICS.inspectMaxPitch,
            );

            rx = lerp(rx, inspectPitch * (1 - isFlat2D * 0.65), insp);
            ry = lerp(ry, inspectYaw * (1 - isFlat2D * 0.65) + sim.inspectFlipAngle, insp);
            rz = lerp(-dragX * 0.085 + shiver * 0.6, 0, insp);

            const boost = lerp(1, MOTION_PHYSICS.inspectShaderBoost, insp);
            shaderAngleX = clamp((sim.tiltX + sim.inspectDragX * 0.8) * boost, -1.8, 1.8);
            shaderAngleY = clamp((sim.tiltY - sim.inspectDragY * 0.8) * boost, -1.8, 1.8);
          } else {
            const insp = sim.inspectAmt;
            const spreadSide = baseX >= 0 ? 1 : -1;
            // Corner Edge Peek: when dragging card 0 gently, card 1 slides slightly out & lights up its rarity rim!
            const peekShift = depth === 1 ? -Math.sign(sim.swipeX || 1) * peekStrength * 0.14 : 0;
            peekGlow = depth === 1 ? peekStrength : 0;

            x = lerp(baseX + peekShift, baseX * 2.2 + spreadSide * 0.24, insp);
            y = lerp(baseY, baseY - 0.08, insp);
            z = lerp(baseZ + peekGlow * 0.04, -1.75 - depth * 0.12, insp);
            sc = lerp(baseScale + peekGlow * 0.018, 0.85, insp);
            eclipse = insp * MOTION_PHYSICS.inspectEclipseDim;
          }
        }

        rt.group.position.set(x, y, z);
        rt.group.rotation.set(rx, ry, rz);
        rt.group.scale.setScalar(sc);

        const isChargingFake = rt.isChase && sim.fakeoutPhase === 'charging';
        rt.frontMat.uniforms.uAngle.value.set(shaderAngleX, shaderAngleY);
        rt.frontMat.uniforms.uPhase.value = phase;
        rt.frontMat.uniforms.uEclipse.value = eclipse;
        rt.frontMat.uniforms.uFlash.value = rt.isChase ? Math.max(sim.slabSnapFlash, sim.fakeoutFlash) : 0;
        rt.frontMat.uniforms.uFakeoutSilver.value = isChargingFake ? 1.0 : 0.0;
        rt.frontMat.uniforms.uFlat2D.value = isFlat2D;
        rt.frontMat.uniforms.uShowText.value = showTypographyRef.current ? 1.0 : 0.0;
        rt.frontMat.uniforms.uFoilMode.value = overrideFoilIdx ?? rt.baseFoilIdx;
        rt.frontMat.uniforms.uPixelate.value = depth === 0 ? sim.depixelateAmt : 0;
        rt.frontMat.uniforms.uLoupe.value.set(
          sim.loupeUvX,
          sim.loupeUvY,
          depth === 0 ? sim.loupeOpen : 0,
        );
        rt.frontMat.uniforms.uPeekGlow.value = peekGlow;
        if (peekGlow > 0.01) {
          rt.frontMat.uniforms.uPeekColor.value.set(RARITY_PEEK_HEX[rt.rarity]);
        }

        rt.backMat.uniforms.uAngle.value.set(shaderAngleX, shaderAngleY);
        rt.backMat.uniforms.uPhase.value = phase;
        rt.backMat.uniforms.uEclipse.value = eclipse;
        rt.backMat.uniforms.uFlat2D.value = isFlat2D;
      }

      // Floor Shadow tracking (hidden softly in Obsidian mode where pedestal ring grounds the object)
      const isDark = studioThemeRef.current === 'obsidian';
      const swipeNorm = clamp(sim.swipeX / 2.2, -1, 1);
      const isSlabShadow = slabF > 0.35;
      const isPackShadow = sim.beat === 'sealed' || sim.beat === 'silver-mouth';
      shadowMesh.visible = !isDark && !(sim.beat === 'sealed' && sim.packHiddenByVfx);
      shadowMesh.position.x = -sim.tiltX * 0.28 + swipeNorm * 0.58;
      shadowMesh.position.y = isSlabShadow
        ? -2.08
        : isPackShadow
          ? wrapperOnly ? -1.72 : -1.91
          : lerp(-1.6, -1.88, sim.inspectAmt);
      shadowMesh.position.z = isSlabShadow ? -0.45 : -0.55;
      shadowMesh.scale.set(
        isSlabShadow ? 1.02 : isPackShadow ? 0.8 : lerp(0.86, 0.98, sim.inspectAmt),
        isSlabShadow ? 1.15 : isPackShadow ? 0.92 : lerp(0.98, 1.06, sim.inspectAmt),
        1,
      );
      shadowMat.uniforms.uOpacity.value = lerp(0.5, 0.35, sim.inspectAmt);
      shadowMat.uniforms.uSqueeze.value = lerp(1.0, 0.72, Math.abs(Math.sin(sim.inspectFlipAngle)));

      post.updateAndRender(rawDt, elapsed);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      engineApiRef.current = null;
      canvas.removeEventListener('webglcontextlost', onContextLost);
      cancelHoldTimer();
      clearTransientTimers();
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('pointercancel', onPointerUp);
      container.removeEventListener('pointerleave', onPointerLeave);
      container.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);

      post.dispose();
      postPipelineRef.current = null;
      vfx.dispose();
      vfxEngineRef.current = null;
      cardRuntimes.forEach((rt) => {
        rt.frontMat.dispose();
        rt.backMat.dispose();
        rt.bundle.dispose();
      });
      sharedBodyGeo.dispose();
      sharedFaceGeo.dispose();
      stdEdgeMat.dispose();
      chaseEdgeMat.dispose();
      foilPack.dispose();
      packSkin.dispose();
      slab.dispose();
      silverCrinkleNormalMap.dispose();
      shadowMesh.geometry.dispose();
      shadowMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [packId, cards, initialBeat, packTheme, wrapperOnly, showPhaseHud]);

  useEffect(() => {
    if (demoRunning && initialBeat === 'sealed') engineApiRef.current?.reseal();
  }, [demoRunning, initialBeat]);

  const activeCard = cards[activeCardIdx] ?? cards[0];
  const meta = BEAT_META[beat];

  const handleStepClick = useCallback((target: PackBeat) => {
    onDemoRunningChangeRef.current?.(false);
    engineApiRef.current?.jumpToBeat(target);
  }, []);

  const handleSelectRipVfx = useCallback(
    (vfxId: RipVfxArchetype) => {
      if (!controlledRipVfx) setInternalRipVfx(vfxId);
      onRipVfxChange?.(vfxId);
      if (soundEnabledRef.current) defaultParallaxFoley.playInspectPop();
    },
    [controlledRipVfx, onRipVfxChange],
  );

  const handleCycleEdition = useCallback(
    (dir: -1 | 1) => {
      if (coverEditions.length <= 1) return;
      const nextSlot = (editionSlotRef.current + dir + coverEditions.length) % coverEditions.length;
      editionSlotRef.current = nextSlot;
      setEditionSlotIdx(nextSlot);
      engineApiRef.current?.refreshPackSkin(dir);
      if (soundEnabledRef.current) defaultParallaxFoley.playCardSwipe(0.45, dir * 0.35);
    },
    [coverEditions.length],
  );

  const activeCoverCard = cards[coverEditions[editionSlotIdx % coverEditions.length] ?? 0] ?? cards[0];
  const activeVfxMeta = RIP_VFX_OPTIONS.find((o) => o.id === activeRipVfx);

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full select-none overflow-hidden touch-none ${className}`}
      style={{
        background: wrapperOnly || !showPhaseHud ? 'transparent' : 'var(--bg-page)',
        cursor:
          beat === 'sealed' || beat === 'silver-mouth' || beat === 'stack'
            ? 'grab'
            : loupeOn
              ? 'zoom-in'
              : 'default',
      }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Minimal Museum Floating Top Phase Strip (sits calmly beneath unified global header) */}
      {showPhaseHud && !hideChrome && (
        <div
          className="pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center gap-1.5 px-4"
          style={{ top: 'calc(var(--header-height) + 4px)', marginLeft: 'var(--safe-left)', marginRight: 'var(--safe-right)' }}
        >
          <div className="glass-surface pill-round pointer-events-auto inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] px-3 py-1.5 text-[var(--ink-primary)]">
            {/* 4 Sequential Beat Steppers */}
            <div className="flex items-center gap-0.5" role="group" aria-label="拆包阶段">
              {(
                [
                  { id: 'sealed' as const, label: '01' },
                  { id: 'silver-mouth' as const, label: '02' },
                  { id: 'stack' as const, label: '03' },
                  { id: 'slab' as const, label: '04' },
                ] as const
              ).map((step) => {
                const isActive = beat === step.id || (step.id === 'stack' && beat === 'inspect');
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => handleStepClick(step.id)}
                    className="btn-tactile pill-round font-mono-code min-h-11 rounded-full px-2 text-[var(--type--2)] font-semibold cursor-pointer"
                    style={{
                      background: isActive ? 'var(--accent-solid)' : 'transparent',
                      color: isActive ? 'var(--on-accent)' : 'var(--ink-muted)',
                    }}
                  >
                    {step.label}
                  </button>
                );
              })}
            </div>

            <span aria-hidden="true" className="h-3.5 w-px bg-[var(--border-subtle)]" />

            <span className="max-w-[240px] truncate text-[var(--type--1)] font-semibold tracking-[var(--tracking-ui)] num-tabular">
              {fakeoutStatus === 'charging'
                ? '稀有度鉴定异变中…'
                : fakeoutStatus === 'broken'
                  ? 'CHASE 隐藏款已觉醒'
                  : beat === 'stack' || beat === 'inspect'
                    ? `${String(activeCard.number).padStart(2, '0')}/${cards.length} · ${activeCard.title.split('·')[0]?.trim()}`
                    : beat === 'slab'
                      ? `GEM MT 10 · ${activeCard.title.split('·')[0]?.trim()}`
                      : meta.label}
            </span>

            {beat === 'sealed' && (
              <button
                type="button"
                onClick={() => engineApiRef.current?.triggerRipNow()}
                className="btn-tactile pill-round min-h-11 rounded-full px-3 text-[var(--type--1)] font-semibold cursor-pointer"
                style={{ background: 'var(--accent-solid)', color: 'var(--on-accent)' }}
              >
                立即拆包
              </button>
            )}

            {beat === 'stack' && (
              <button
                type="button"
                onClick={() => engineApiRef.current?.toggleInspect()}
                className="btn-tactile pill-round min-h-11 rounded-full px-2.5 text-[var(--type--1)] font-semibold cursor-pointer"
                style={{ color: 'var(--sky-accent)' }}
              >
                检视 (I)
              </button>
            )}

            {beat === 'inspect' && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setLoupeOn((v) => !v)}
                  className="btn-tactile pill-round min-h-11 rounded-full px-2.5 text-[var(--type--1)] font-semibold cursor-pointer"
                  style={{
                    background: loupeOn ? 'var(--accent-solid)' : 'transparent',
                    color: loupeOn ? 'var(--on-accent)' : 'var(--ink-primary)',
                  }}
                >
                  放大镜 (L)
                </button>
                <button
                  type="button"
                  onClick={() => engineApiRef.current?.toggleInspectFlip()}
                  className="btn-tactile pill-round min-h-11 rounded-full px-2.5 text-[var(--type--1)] font-semibold cursor-pointer"
                  style={{ color: 'var(--sky-accent)' }}
                >
                  {inspectFlipped ? '看正面' : '看卡背'}
                </button>
                <button
                  type="button"
                  onClick={() => engineApiRef.current?.toggleInspect()}
                  className="btn-tactile pill-round min-h-11 rounded-full px-2 text-[var(--type--1)] font-medium text-[var(--ink-muted)] cursor-pointer"
                >
                  返回
                </button>
              </div>
            )}

            {beat === 'slab' && (
              <button
                type="button"
                onClick={() => engineApiRef.current?.reseal()}
                className="btn-tactile pill-round min-h-11 rounded-full px-2.5 text-[var(--type--1)] font-semibold cursor-pointer"
                style={{ color: 'var(--sky-accent)' }}
              >
                再拆一包 (R)
              </button>
            )}
          </div>

          <p className="hidden sm:block text-center text-[var(--type--1)] text-[var(--ink-muted)]">
            {demoRunning
              ? '自动演示中，点击任意位置即可接管交互'
              : beat === 'sealed'
                ? activeVfxMeta?.hint ?? meta.hint
                : meta.hint}
          </p>
        </div>
      )}

      {/* Weighted Cover Edition Arrows (Beat 1 Sealed Pack) */}
      {beat === 'sealed' && !hideChrome && coverEditions.length > 1 && (
        <>
          <button
            type="button"
            aria-label="切换上一版卡包封面"
            onClick={() => handleCycleEdition(-1)}
            className="glass-surface glass-interactive btn-tactile pill-round absolute top-1/2 left-4 sm:left-6 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-primary)] cursor-pointer"
          >
            <ChevronLeft size={16} />
          </button>

          <button
            type="button"
            aria-label="切换下一版卡包封面"
            onClick={() => handleCycleEdition(1)}
            className="glass-surface glass-interactive btn-tactile pill-round absolute top-1/2 right-4 sm:right-6 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-primary)] cursor-pointer"
          >
            <ChevronRight size={16} />
          </button>
        </>
      )}

      {/* Lower Stage Tray: 6 Pluggable 3D Rip VFX Schemes + Edition Dots (keeps center pack unobstructed) */}
      {beat === 'sealed' && !hideChrome && (
        <div
          className="pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center gap-1.5 px-3"
          style={{ bottom: 'var(--dock-clearance)', marginLeft: 'var(--safe-left)', marginRight: 'var(--safe-right)' }}
        >
          {coverEditions.length > 1 && (
            <div className="pointer-events-auto inline-flex items-center gap-2 text-[var(--type--1)] text-[var(--ink-secondary)] num-tabular">
              <span>
                封面 {editionSlotIdx + 1}/{coverEditions.length} ·{' '}
                <strong className="font-medium text-[var(--ink-primary)]">
                  {activeCoverCard.title.split('·')[0]?.trim() || activeCoverCard.title}
                </strong>
              </span>
              <span className="flex items-center gap-1">
                {coverEditions.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`切换到封面 ${i + 1}`}
                    onClick={() => {
                      const dir: -1 | 1 = i > editionSlotIdx ? 1 : -1;
                      editionSlotRef.current = i;
                      setEditionSlotIdx(i);
                      engineApiRef.current?.refreshPackSkin(i === editionSlotIdx ? 0 : dir);
                    }}
                    className="pill-round h-1.5 rounded-full cursor-pointer"
                    style={{
                      width: i === editionSlotIdx ? '16px' : '5px',
                      background:
                        i === editionSlotIdx ? 'var(--sky-accent)' : 'var(--border-strong)',
                      transition: 'width 240ms var(--ease-out-strong), background-color 180ms var(--ease-out)',
                    }}
                  />
                ))}
              </span>
            </div>
          )}

          <div
            role="radiogroup"
            aria-label="选择 3D 拆包演出特效"
            className="glass-surface no-scrollbar pill-round pointer-events-auto inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-[var(--border-subtle)] p-1"
          >
            {RIP_VFX_OPTIONS.map((opt) => {
              const selected = opt.id === activeRipVfx;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  title={opt.hint}
                  onClick={() => handleSelectRipVfx(opt.id)}
                  className="btn-tactile pill-round inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[var(--type--1)] font-semibold tracking-[var(--tracking-ui)] cursor-pointer"
                  style={{
                    background: selected ? 'var(--accent-solid)' : 'transparent',
                    color: selected ? 'var(--on-accent)' : 'var(--ink-secondary)',
                  }}
                >
                  <VfxIcon archetype={opt.id} size={13} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
