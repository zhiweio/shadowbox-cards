/**
 * @parallax-cards/ui — ParallaxCardGrid (`/` 11-Card Unified WebGL Gallery)
 * 1:1+ faithful recreation of the pure-white 4–4–3 desktop / 3–3–3–2 mobile gallery:
 * - Single high-DPI WebGL canvas aligned pixel-for-pixel with accessible DOM button slots
 * - True 3D extruded metallic cards with 180° Y-axis spring flip (frontFace <-> animated closeupArt)
 * - Analytical SDF fwidth AA rims, live per-card GLSL VFX, dual-Gaussian floor shadows
 * - Full keyboard navigation (Arrows, Space/Enter to flip, Esc to reset, I to inspect)
 * - Surpasses original with zero edge aliasing, optional gyro tilt, and direct Inspect pop-out
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  CARD_GEOMETRY,
  MOTION_PHYSICS,
  PARALLAX_PALETTE,
} from '../tokens/motionTokens';
import { defaultParallaxFoley } from '../audio/packFoleySynth';
import {
  FOIL_FINISH_INDEX,
  createCardEdgeMaterial,
  createCardExtrudeGeometry,
  createCardFaceGeometry,
  createParallaxCardMaterial,
} from '../shaders/cardShaders';
import {
  attachStudioLights,
  createFloorShadowMaterial,
  createStudioEnvironment,
} from '../shaders/shadowShaders';
import { buildCardTextureBundle, type CardTextureBundle } from '../textures/deckArtGenerator';
import type { ParallaxCardGridProps, ParallaxCardItem } from '../types';
import { IconExpand, IconFlip } from '../../../components/Icons';

interface CardRuntimeSlot {
  card: ParallaxCardItem;
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  frontMat: THREE.ShaderMaterial;
  closeupMat: THREE.ShaderMaterial;
  shadowMesh: THREE.Mesh;
  shadowMat: THREE.ShaderMaterial;
  bundle: CardTextureBundle;
  /** Damped tilt [-1..1] */
  tx: number;
  ty: number;
  /** Target tilt from pointer */
  targetTx: number;
  targetTy: number;
  hovered: boolean;
  /** 180-deg Y flip spring state (radians: 0 -> PI) */
  flipAngle: number;
  flipVel: number;
  targetFlip: number;
  /** Cached world slot bounds */
  worldX: number;
  worldY: number;
  scale: number;
}

export const ParallaxCardGrid: React.FC<ParallaxCardGridProps> = ({
  cards,
  flippedIds,
  defaultFlippedIds,
  onFlipChange,
  onInspectCard,
  primaryClickAction = 'flip',
  studioTheme = 'gallery',
  renderMode = '3d',
  showTypography = true,
  foilOverride = null,
  soundEnabled = true,
  gyroEnabled = false,
  enableInspectAction = true,
  className = '',
}) => {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const slotElsRef = useRef<Array<HTMLDivElement | null>>([]);
  const btnElsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const runtimeRef = useRef<CardRuntimeSlot[]>([]);

  const [internalFlipped, setInternalFlipped] = useState<Set<string>>(
    () => new Set(defaultFlippedIds ?? []),
  );
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [isMobileAspect, setIsMobileAspect] = useState<boolean>(false);

  const activeFlipped = flippedIds ?? internalFlipped;
  const activeFlippedRef = useRef(activeFlipped);
  activeFlippedRef.current = activeFlipped;

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const studioThemeRef = useRef(studioTheme);
  studioThemeRef.current = studioTheme;

  const renderModeRef = useRef(renderMode);
  renderModeRef.current = renderMode;

  const showTypographyRef = useRef(showTypography);
  showTypographyRef.current = showTypography;

  const foilOverrideRef = useRef(foilOverride);
  foilOverrideRef.current = foilOverride;

  const gyroTiltRef = useRef<{ x: number; y: number; active: boolean; baseBeta: number | null }>({
    x: 0,
    y: 0,
    active: false,
    baseBeta: null,
  });

  // Track viewport aspect <= 4/5 for exact 4-4-3 desktop <-> 3-3-3-2 mobile switch
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-aspect-ratio: 4/5)');
    const sync = () => setIsMobileAspect(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Optional mobile DeviceOrientation gyroscope support
  useEffect(() => {
    if (!gyroEnabled || typeof window === 'undefined') {
      gyroTiltRef.current.active = false;
      gyroTiltRef.current.baseBeta = null;
      return;
    }
    gyroTiltRef.current.active = true;
    gyroTiltRef.current.baseBeta = null;

    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      if (gyroTiltRef.current.baseBeta === null) {
        gyroTiltRef.current.baseBeta = Math.max(15, Math.min(75, e.beta));
      }
      gyroTiltRef.current.x = Math.max(-1, Math.min(1, e.gamma / 28));
      gyroTiltRef.current.y = Math.max(-1, Math.min(1, -(e.beta - gyroTiltRef.current.baseBeta) / 28));
    };

    window.addEventListener('deviceorientation', onOrient, { passive: true });
    return () => {
      window.removeEventListener('deviceorientation', onOrient);
      gyroTiltRef.current.active = false;
    };
  }, [gyroEnabled]);

  const toggleFlip = useCallback(
    (card: ParallaxCardItem) => {
      const currentlyFlipped = activeFlippedRef.current.has(card.id);
      const nextState = !currentlyFlipped;

      if (!flippedIds) {
        setInternalFlipped((prev) => {
          const next = new Set(prev);
          if (nextState) next.add(card.id);
          else next.delete(card.id);
          return next;
        });
      }
      if (soundEnabledRef.current) {
        if (nextState) defaultParallaxFoley.playInspectPop();
        else defaultParallaxFoley.playDropBack();
      }
      onFlipChange?.(card, nextState);
    },
    [flippedIds, onFlipChange],
  );

  // Sync flipped targets into WebGL runtime immediately
  useEffect(() => {
    runtimeRef.current.forEach((slot) => {
      slot.targetFlip = activeFlipped.has(slot.card.id) ? Math.PI : 0;
    });
  }, [activeFlipped]);

  // Escape key resets all flipped cards ONLY when no modal/dialog lightbox is open above the grid
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || activeFlippedRef.current.size === 0) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (!flippedIds) {
        setInternalFlipped(new Set());
      }
      cards.forEach((c) => {
        if (activeFlippedRef.current.has(c.id)) {
          onFlipChange?.(c, false);
        }
      });
      if (soundEnabledRef.current) {
        defaultParallaxFoley.playDropBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cards, flippedIds, onFlipChange]);

  // Unified Three.js WebGL Grid Scene
  useEffect(() => {
    const canvas = canvasRef.current;
    const board = boardRef.current;
    if (!canvas || !board || cards.length === 0) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = MOTION_PHYSICS.toneMappingExposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const envTex = createStudioEnvironment(renderer);
    scene.environment = envTex;
    attachStudioLights(scene);

    const camZ = 18;
    const camera = new THREE.PerspectiveCamera(MOTION_PHYSICS.cameraFov, 1, 0.5, 60);
    camera.position.set(0, 0, camZ);

    const sharedBodyGeo = createCardExtrudeGeometry();
    const sharedFaceGeo = createCardFaceGeometry();
    const sharedShadowGeo = new THREE.PlaneGeometry(3.05, 0.64);
    const stdEdgeMat = createCardEdgeMaterial(false);
    const chaseEdgeMat = createCardEdgeMaterial(true);

    const slots: CardRuntimeSlot[] = cards.map((card) => {
      const bundle = buildCardTextureBundle(card);
      const crop = card.closeupCrop ?? { cx: 0.5, cy: 0.32, span: 0.44 };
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

      const closeupMat = createParallaxCardMaterial({
        farTex: bundle.farTex,
        midTex: bundle.midTex,
        nearTex: bundle.nearTex,
        foreTex: bundle.foreTex,
        lineartTex: bundle.lineartTex,
        textTex: bundle.textTex,
        hasNear: bundle.hasNear,
        hasFore: false,
        hasLineart: bundle.hasLineart,
        hasText: false,
        showText: false,
        parallaxScale: card.parallaxDepth ?? 1.0,
        foilWeight: card.palette.foilWeight * 1.05,
        foilTint: card.palette.foilTint + 0.55,
        isChase: Boolean(card.isChase),
        fxProfile: card.fxProfile,
        foilFinish,
        closeupCrop: crop,
        accentA: card.palette.accent,
        accentB: card.palette.accentSecondary,
        faceMode: 'closeup',
      });

      const group = new THREE.Group();
      const bodyMesh = new THREE.Mesh(sharedBodyGeo, card.isChase ? chaseEdgeMat : stdEdgeMat);
      // Tuck extruded cardstock 0.6% inside analytical SDF shader planes for razor-smooth zero-fringe borders
      bodyMesh.scale.set(0.994, 0.994, 1);

      const frontFace = new THREE.Mesh(sharedFaceGeo, frontMat);
      frontFace.position.z = CARD_GEOMETRY.thickness * 0.5 + 0.0014;

      const backFace = new THREE.Mesh(sharedFaceGeo, closeupMat);
      backFace.position.z = -CARD_GEOMETRY.thickness * 0.5 - 0.0014;
      backFace.rotation.y = Math.PI;

      group.add(bodyMesh, frontFace, backFace);
      scene.add(group);

      const shadowMat = createFloorShadowMaterial(0.95);
      const shadowMesh = new THREE.Mesh(sharedShadowGeo, shadowMat);
      shadowMesh.position.z = -0.45;
      scene.add(shadowMesh);

      const initFlipped = activeFlippedRef.current.has(card.id) ? Math.PI : 0;
      return {
        card,
        group,
        bodyMesh,
        frontMat,
        closeupMat,
        shadowMesh,
        shadowMat,
        bundle,
        tx: 0,
        ty: 0,
        targetTx: 0,
        targetTy: 0,
        hovered: false,
        flipAngle: initFlipped,
        flipVel: 0,
        targetFlip: initFlipped,
        worldX: 0,
        worldY: 0,
        scale: 1,
      };
    });

    runtimeRef.current = slots;

    // Sync canvas dimensions and slot world coordinates pixel-for-pixel with DOM grid
    const syncLayout = () => {
      const boardRect = board.getBoundingClientRect();
      const w = Math.max(1, boardRect.width);
      const h = Math.max(1, boardRect.height);

      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      const vFovRad = (camera.fov * Math.PI) / 180;
      const visH = 2 * camZ * Math.tan(vFovRad * 0.5);
      const visW = visH * camera.aspect;

      slots.forEach((slot, idx) => {
        const el = slotElsRef.current[idx];
        if (!el) return;
        const r = el.getBoundingClientRect();
        const cx = r.left - boardRect.left + r.width * 0.5;
        const cy = r.top - boardRect.top + r.height * 0.5;

        slot.worldX = (cx / w - 0.5) * visW;
        slot.worldY = (0.5 - cy / h) * visH;
        // Generous museum fill (85% / 87%) so every card's artwork reads crisply while preserving 3D tilt room
        const worldCardW = (r.width / w) * visW * 0.85;
        const worldCardH = (r.height / h) * visH * 0.87;
        slot.scale = Math.min(worldCardW / CARD_GEOMETRY.width, worldCardH / CARD_GEOMETRY.height);
      });
    };

    syncLayout();
    const ro = new ResizeObserver(syncLayout);
    ro.observe(board);
    window.addEventListener('resize', syncLayout);

    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const animate = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      // 120Hz substepping for silky spring consistency across 60/120/144Hz monitors
      const steps = Math.max(1, Math.min(4, Math.ceil(rawDt / MOTION_PHYSICS.substepDt)));
      const dt = rawDt / steps;

      for (let s = 0; s < steps; s++) {
        const dampAlpha = 1 - Math.exp(-dt * MOTION_PHYSICS.tiltDamping);
        for (let i = 0; i < slots.length; i++) {
          const slot = slots[i];
          const idle = reducedMotion
            ? 0
            : MOTION_PHYSICS.idleAmp * Math.sin(elapsed * MOTION_PHYSICS.idleFreq + i * 0.55);

          let desiredTx = idle;
          let desiredTy = idle * 0.41;

          if (slot.hovered) {
            desiredTx = Math.max(-1, Math.min(1, slot.targetTx * 1.23 + idle * 0.35));
            desiredTy = Math.max(-1, Math.min(1, slot.targetTy + idle * 0.15));
          } else if (gyroTiltRef.current.active) {
            desiredTx = Math.max(-1, Math.min(1, gyroTiltRef.current.x + idle * 0.35));
            desiredTy = Math.max(-1, Math.min(1, gyroTiltRef.current.y + idle * 0.2));
          }

          slot.tx += (desiredTx - slot.tx) * dampAlpha;
          slot.ty += (desiredTy - slot.ty) * dampAlpha;

          if (reducedMotion) {
            slot.flipAngle = slot.targetFlip;
            slot.flipVel = 0;
          } else {
            const acc =
              MOTION_PHYSICS.flipStiffness * (slot.targetFlip - slot.flipAngle) -
              MOTION_PHYSICS.flipDamping * slot.flipVel;
            slot.flipVel += acc * dt;
            slot.flipAngle += slot.flipVel * dt;
          }
        }
      }

      // Apply transforms & shader uniforms
      const isFlat2D = renderModeRef.current === '2d' ? 1.0 : 0.0;
      const isDark = studioThemeRef.current === 'obsidian';
      const overrideFoilIdx = foilOverrideRef.current
        ? FOIL_FINISH_INDEX[foilOverrideRef.current]
        : null;

      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        const flipSin = Math.abs(Math.sin(slot.flipAngle));
        const flipCos = Math.abs(Math.cos(slot.flipAngle));
        const hoverLift = slot.hovered ? 0.52 * slot.scale : 0;
        const flipLift = flipSin * 0.72 * slot.scale;
        const hoverScale = slot.hovered ? 1.032 : 1.0;

        slot.group.position.set(slot.worldX, slot.worldY + hoverLift * 0.04, hoverLift + flipLift);
        slot.group.scale.setScalar(slot.scale * hoverScale);
        const tiltScale = 1 - isFlat2D * 0.78;
        slot.group.rotation.set(
          -slot.ty * MOTION_PHYSICS.gridRotX * tiltScale,
          slot.tx * MOTION_PHYSICS.gridRotY * tiltScale + slot.flipAngle,
          slot.tx * 0.014 * tiltScale,
        );

        // Dual-Gaussian floor shadow underneath each card (crisp grounded museum shadow matching ref_grid.png)
        const shadowOffsetY = CARD_GEOMETRY.height * slot.scale * 0.575;
        slot.shadowMesh.position.set(
          slot.worldX - slot.tx * 0.24 * slot.scale,
          slot.worldY - shadowOffsetY,
          -0.45,
        );
        slot.shadowMesh.scale.set(slot.scale * 1.06, slot.scale * 1.06, 1);
        slot.shadowMat.uniforms.uSqueeze.value = Math.max(0.32, flipCos);
        slot.shadowMat.uniforms.uOpacity.value =
          (isDark ? 0.3 : 1.08 - flipSin * 0.24) * (slot.hovered ? 0.9 : 1);

        // Seamless 15-second shader phase loop staggered per card (`idx * 0.81`)
        const phase =
          ((elapsed + i * MOTION_PHYSICS.shaderCardOffsetSec) * Math.PI * 2) /
          MOTION_PHYSICS.shaderLoopSeconds;

        const baseFoilIdx =
          FOIL_FINISH_INDEX[
            slot.card.foilFinish ?? (slot.card.isChase ? 'chase-engraved' : 'enamel')
          ];
        const activeFoilIdx = overrideFoilIdx ?? baseFoilIdx;

        slot.frontMat.uniforms.uAngle.value.set(slot.tx, slot.ty);
        slot.frontMat.uniforms.uPhase.value = phase;
        slot.frontMat.uniforms.uFlat2D.value = isFlat2D;
        slot.frontMat.uniforms.uFoilMode.value = activeFoilIdx;
        slot.frontMat.uniforms.uShowText.value = showTypographyRef.current ? 1.0 : 0.0;

        slot.closeupMat.uniforms.uAngle.value.set(-slot.tx, slot.ty);
        slot.closeupMat.uniforms.uPhase.value = phase;
        slot.closeupMat.uniforms.uFlat2D.value = isFlat2D;
        slot.closeupMat.uniforms.uFoilMode.value = activeFoilIdx;
      }

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', syncLayout);
      slots.forEach((slot) => {
        slot.frontMat.dispose();
        slot.closeupMat.dispose();
        slot.shadowMat.dispose();
        slot.bundle.dispose();
      });
      runtimeRef.current = [];
      sharedBodyGeo.dispose();
      sharedFaceGeo.dispose();
      sharedShadowGeo.dispose();
      stdEdgeMat.dispose();
      chaseEdgeMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [cards]);

  // Adaptive gallery layout: 2 cols on mobile portrait so every artwork stays large & legible;
  // desktop uses 3 cols for 3-card character boxes, 4 cols (4+3) for 7-card sets
  const cols = isMobileAspect
    ? cards.length <= 1
      ? 1
      : 2
    : cards.length <= 3
      ? Math.max(1, cards.length)
      : cards.length === 6
        ? 3
        : cards.length === 9
          ? 5
          : cards.length === 21
            ? 7
            : 4;
  const remainder = cards.length % cols;
  const trailingShiftPercent = useMemo(() => {
    if (remainder === 0) return 0;
    return (cols - remainder) * 50;
  }, [cols, remainder]);

  const handleSlotPointerMove = useCallback(
    (idx: number, e: React.PointerEvent<HTMLDivElement>) => {
      const slot = runtimeRef.current[idx];
      if (!slot) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      slot.hovered = true;
      slot.targetTx = Math.max(-1, Math.min(1, nx));
      slot.targetTy = Math.max(-1, Math.min(1, ny));
      setHoveredIdx((prev) => (prev === idx ? prev : idx));
    },
    [],
  );

  const handleSlotPointerLeave = useCallback((idx: number) => {
    const slot = runtimeRef.current[idx];
    if (slot) {
      slot.hovered = false;
      slot.targetTx = 0;
      slot.targetTy = 0;
    }
    setHoveredIdx((prev) => (prev === idx ? null : prev));
  }, []);

  const handleSlotKeyDown = useCallback(
    (idx: number, card: ParallaxCardItem, e: React.KeyboardEvent<HTMLButtonElement>) => {
      let nextIdx: number | null = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % cards.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + cards.length) % cards.length;
      else if (e.key === 'ArrowDown') nextIdx = Math.min(cards.length - 1, idx + cols);
      else if (e.key === 'ArrowUp') nextIdx = Math.max(0, idx - cols);
      else if ((e.key === 'i' || e.key === 'I') && onInspectCard) {
        e.preventDefault();
        onInspectCard(card);
        return;
      }

      if (nextIdx !== null) {
        e.preventDefault();
        btnElsRef.current[nextIdx]?.focus();
      }
    },
    [cards.length, cols, onInspectCard],
  );

  const boardMaxWidth = isMobileAspect
    ? 'min(96vw, 520px)'
    : cards.length <= 3
      ? 'min(94vw, 146svh, 1340px)'
      : cards.length === 6
        ? 'min(92vw, 96svh, 1140px)'
        : cards.length <= 7
          ? 'min(94vw, 134svh, 1360px)'
          : cards.length === 9
            ? 'min(95vw, 142svh, 1360px)'
            : cards.length === 12
              ? 'min(92vw, 76svh, 1080px)'
              : cards.length === 21
                ? 'min(96vw, 132svh, 1380px)'
                : 'min(92vw, 96svh, 1260px)';

  return (
    <div
      className={`relative mx-auto flex w-full items-center justify-center ${className}`}
      style={{
        maxWidth: boardMaxWidth,
      }}
    >
      <div
        ref={boardRef}
        className="relative grid w-full select-none"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gap: isMobileAspect ? '8px' : cards.length <= 3 ? '18px' : '10px',
        }}
      >
        {/* Unified high-DPI WebGL canvas covering entire gallery board */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        />

        {/* Accessible semantic slot overlays matching 1:1 DOM structure */}
        {cards.map((card, idx) => {
          const isTrailingRow = remainder > 0 && idx >= cards.length - remainder;
          const isFlipped = activeFlipped.has(card.id);
          const isHovered = hoveredIdx === idx;
          const opensSpotlightOnClick = primaryClickAction === 'inspect' && Boolean(onInspectCard);

          return (
            <div
              key={card.id}
              ref={(el) => {
                slotElsRef.current[idx] = el;
              }}
              className="group relative"
              style={{
                aspectRatio: CARD_GEOMETRY.slotAspectCss,
                transform: isTrailingRow ? `translateX(${trailingShiftPercent}%)` : undefined,
              }}
              onPointerMove={(e) => handleSlotPointerMove(idx, e)}
              onPointerLeave={() => handleSlotPointerLeave(idx)}
            >
              <button
                ref={(el) => {
                  btnElsRef.current[idx] = el;
                }}
                type="button"
                aria-label={
                  opensSpotlightOnClick
                    ? `单卡大图精赏 ${card.title}`
                    : `翻转 ${card.title}`
                }
                aria-pressed={opensSpotlightOnClick ? undefined : isFlipped}
                onClick={() => {
                  if (opensSpotlightOnClick && onInspectCard) {
                    if (soundEnabledRef.current) defaultParallaxFoley.playInspectPop();
                    onInspectCard(card);
                  } else {
                    toggleFlip(card);
                  }
                }}
                onKeyDown={(e) => handleSlotKeyDown(idx, card, e)}
                className="absolute inset-[7%] cursor-pointer rounded-[14px] bg-transparent transition-shadow focus:outline-none focus-visible:ring-2"
                style={{
                  outlineColor: PARALLAX_PALETTE.focusRing,
                }}
              />

              {/* Subtle Hover/Touch Micro-Action Pill */}
              {enableInspectAction && (
                <div
                  className="grid-inspect-btn absolute right-[10%] bottom-[10%] z-10 flex items-center gap-1"
                  style={{
                    opacity: isHovered ? 1 : 0,
                    transform: isHovered ? 'translateY(0) scale(1)' : 'translateY(4px) scale(0.95)',
                    pointerEvents: isHovered ? 'auto' : 'none',
                    transition:
                      'opacity 180ms var(--ease-out), transform 220ms var(--ease-out-strong)',
                  }}
                >
                  {opensSpotlightOnClick ? (
                    <>
                      <button
                        type="button"
                        aria-label={`原地翻转 ${card.title}`}
                        title="原地翻转 180°"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFlip(card);
                        }}
                        className="glass-surface glass-interactive btn-tactile pill-round flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-default)] text-[var(--ink-primary)] cursor-pointer"
                      >
                        <IconFlip size={14} />
                      </button>
                      {onInspectCard && (
                        <button
                          type="button"
                          aria-label={`单卡大图精赏 ${card.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (soundEnabledRef.current) defaultParallaxFoley.playInspectPop();
                            onInspectCard(card);
                          }}
                          className="glass-surface glass-interactive btn-tactile pill-round flex h-8 items-center gap-1 rounded-full border border-[var(--border-default)] px-2.5 text-[var(--type--1)] font-semibold tracking-[var(--tracking-ui)] text-[var(--ink-primary)] cursor-pointer"
                        >
                          <IconExpand size={13} />
                          <span>精赏</span>
                        </button>
                      )}
                    </>
                  ) : (
                    onInspectCard && (
                      <button
                        type="button"
                        aria-label={`3D 检视 ${card.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (soundEnabledRef.current) defaultParallaxFoley.playInspectPop();
                          onInspectCard(card);
                        }}
                        className="glass-surface glass-interactive btn-tactile pill-round flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-default)] px-2.5 text-[var(--type--1)] font-semibold tracking-[var(--tracking-ui)] text-[var(--ink-primary)] cursor-pointer"
                      >
                        <IconExpand size={13} />
                        <span>精赏</span>
                      </button>
                    )
                  )}
                </div>
              )}

              {/* Delicate hover metadata cue below card (desktop hover only) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[8%] bottom-[1%] z-10 hidden sm:flex items-center justify-center"
                style={{
                  opacity: isHovered ? 1 : 0,
                  transform: isHovered ? 'translateY(0)' : 'translateY(3px)',
                  transition: 'opacity 180ms var(--ease-out), transform 200ms var(--ease-out-strong)',
                }}
              >
                <span className="truncate rounded-full px-2 py-0.5 text-[var(--type--1)] font-medium text-[var(--ink-secondary)] num-tabular">
                  <span className="font-mono-code">{String(card.number).padStart(2, '0')}</span> ·{' '}
                  {card.title.split('·')[0]?.trim()}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
