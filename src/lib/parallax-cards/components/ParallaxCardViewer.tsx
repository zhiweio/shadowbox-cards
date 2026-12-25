/**
 * @parallax-cards/ui — ParallaxCardViewer (Standalone Reusable Single-Card / Slab 3D Widget)
 * Drop this component into any product modal, collector shelf, profile card, or reward reveal
 * to get full Three.js GLSL multi-layer parallax, enamel foil, analytical AA metallic rim,
 * 180° flip (animated closeup OR engraved collector back), and optional Graded Acrylic Slab!
 */

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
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
} from '../shaders/cardShaders';
import {
  attachStudioLights,
  createFloorShadowMaterial,
  createStudioEnvironment,
} from '../shaders/shadowShaders';
import { buildCardTextureBundle } from '../textures/deckArtGenerator';
import { createGradedAcrylicSlab } from '../physics/gradedSlabBuilder';
import type { ParallaxCardViewerProps } from '../types';

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export const ParallaxCardViewer: React.FC<ParallaxCardViewerProps> = ({
  card,
  encased = false,
  deckSize = 11,
  backMode = 'collector-back',
  flipped = false,
  onFlippedChange,
  foilOverride = null,
  renderMode = '3d',
  showTypography = true,
  loupeEnabled = false,
  framing = 'standard',
  studioTheme = 'gallery',
  soundEnabled = true,
  gyroEnabled = false,
  interactive = true,
  className = '',
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const flippedRef = useRef(flipped);
  flippedRef.current = flipped;

  const encasedRef = useRef(encased);
  encasedRef.current = encased;

  const foilOverrideRef = useRef(foilOverride);
  foilOverrideRef.current = foilOverride;

  const renderModeRef = useRef(renderMode);
  renderModeRef.current = renderMode;

  const showTypographyRef = useRef(showTypography);
  showTypographyRef.current = showTypography;

  const loupeRef = useRef(loupeEnabled);
  loupeRef.current = loupeEnabled;

  const studioThemeRef = useRef(studioTheme);
  studioThemeRef.current = studioTheme;

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const onFlippedChangeRef = useRef(onFlippedChange);
  onFlippedChangeRef.current = onFlippedChange;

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

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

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

    const camera = new THREE.PerspectiveCamera(MOTION_PHYSICS.cameraFov, 1, 0.2, 50);
    camera.position.set(0, 0, 8.2);

    const shadowMat = createFloorShadowMaterial(1.08);
    const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.66), shadowMat);
    shadowMesh.position.set(0, -1.92, -0.55);
    scene.add(shadowMesh);

    const bundle = buildCardTextureBundle(card);
    const crop = card.closeupCrop ?? { cx: 0.5, cy: 0.3, span: 0.42 };
    const foilFinish = card.foilFinish ?? (card.isChase ? 'chase-engraved' : 'enamel');

    const bodyGeo = createCardExtrudeGeometry();
    const faceGeo = createCardFaceGeometry();
    const edgeMat = createCardEdgeMaterial(Boolean(card.isChase));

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

    const backMat =
      backMode === 'closeup'
        ? createParallaxCardMaterial({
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
            foilWeight: card.palette.foilWeight * 1.06,
            foilTint: card.palette.foilTint + 0.5,
            isChase: Boolean(card.isChase),
            fxProfile: card.fxProfile,
            foilFinish,
            closeupCrop: crop,
            accentA: card.palette.accent,
            accentB: card.palette.accentSecondary,
            faceMode: 'closeup',
          })
        : createCollectorBackMaterial(bundle.backTex, Boolean(card.isChase));

    const assembly = new THREE.Group();
    const cardGroup = new THREE.Group();
    const bodyMesh = new THREE.Mesh(bodyGeo, edgeMat);
    bodyMesh.scale.set(0.994, 0.994, 1);
    const frontMesh = new THREE.Mesh(faceGeo, frontMat);
    frontMesh.position.z = CARD_GEOMETRY.thickness * 0.5 + 0.0014;
    const backMesh = new THREE.Mesh(faceGeo, backMat);
    backMesh.position.z = -CARD_GEOMETRY.thickness * 0.5 - 0.0014;
    backMesh.rotation.y = Math.PI;
    cardGroup.add(bodyMesh, frontMesh, backMesh);

    const slab = createGradedAcrylicSlab(deckSize, Math.max(0, card.number - 1));
    slab.group.visible = encasedRef.current;

    assembly.add(cardGroup, slab.group);
    scene.add(assembly);

    const state = {
      pointerInside: false,
      pointerDown: false,
      downX: 0,
      downY: 0,
      lastX: 0,
      lastY: 0,
      moved: false,
      nx: 0,
      ny: 0,
      tx: 0,
      ty: 0,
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
    };

    const raycaster = new THREE.Raycaster();
    const rayNdc = new THREE.Vector2();

    let rawCamZ = 7.4;
    let slabCamZ = 9.4;

    const syncSize = () => {
      const r = wrap.getBoundingClientRect();
      const w = Math.max(1, r.width);
      const h = Math.max(1, r.height);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const fovRad = (camera.fov * Math.PI) / 180;
      const halfTan = Math.tan(fovRad * 0.5);
      const calcDist = (targetH: number, targetW: number) => {
        const distByH = targetH / (2 * halfTan);
        const distByW = targetW / (2 * halfTan * Math.max(0.42, camera.aspect));
        return Math.max(distByH, distByW);
      };
      if (framing === 'cinema') {
        rawCamZ = calcDist(2.96, 2.16);
        slabCamZ = calcDist(4.02, 2.74);
      } else {
        rawCamZ = calcDist(3.55, 2.68);
        slabCamZ = calcDist(4.78, 3.35);
      }
      camera.position.z = rawCamZ + (slabCamZ - rawCamZ) * state.slabLerp;
      camera.updateProjectionMatrix();
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(wrap);

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      state.pointerDown = true;
      state.moved = false;
      state.downX = e.clientX;
      state.downY = e.clientY;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      try {
        wrap.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!interactive) return;
      const r = wrap.getBoundingClientRect();
      state.pointerInside = true;
      state.nx = clamp(((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1, -1, 1);
      state.ny = clamp(-(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1), -1, 1);

      // True 3D raycast against frontMesh for pixel-accurate Optical Loupe tracking (even inside Graded Slab!)
      if (loupeRef.current && !flippedRef.current) {
        rayNdc.set(state.nx, state.ny);
        raycaster.setFromCamera(rayNdc, camera);
        const hits = raycaster.intersectObject(frontMesh, false);
        if (hits.length > 0 && hits[0].uv) {
          state.loupeUvTargetX = clamp(hits[0].uv.x, 0.08, 0.92);
          state.loupeUvTargetY = clamp(hits[0].uv.y, 0.08, 0.92);
        }
      }

      if (state.pointerDown && !loupeRef.current) {
        const dx = e.clientX - state.lastX;
        const dy = e.clientY - state.lastY;
        state.lastX = e.clientX;
        state.lastY = e.clientY;
        if (Math.hypot(e.clientX - state.downX, e.clientY - state.downY) > 6) {
          state.moved = true;
        }
        state.dragYawTarget = clamp(state.dragYawTarget + dx * 0.007, -0.82, 0.82);
        state.dragPitchTarget = clamp(state.dragPitchTarget + dy * 0.006, -0.6, 0.6);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!interactive) return;
      const wasTap = state.pointerDown && !state.moved;
      state.pointerDown = false;
      if (wasTap && !loupeRef.current && onFlippedChangeRef.current) {
        const next = !flippedRef.current;
        if (soundRef.current) {
          if (next) defaultParallaxFoley.playInspectPop();
          else defaultParallaxFoley.playDropBack();
        }
        onFlippedChangeRef.current(next);
      }
      try {
        wrap.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const onPointerLeave = () => {
      if (!state.pointerDown) {
        state.pointerInside = false;
      }
    };

    wrap.addEventListener('pointerdown', onPointerDown);
    wrap.addEventListener('pointermove', onPointerMove);
    wrap.addEventListener('pointerup', onPointerUp);
    wrap.addEventListener('pointerleave', onPointerLeave);

    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const animate = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      const idle = reducedMotion ? 0 : MOTION_PHYSICS.idleAmp * Math.sin(elapsed * MOTION_PHYSICS.idleFreq);
      let targetX = idle;
      let targetY = idle * 0.41;
      if (state.pointerInside) {
        targetX = clamp(state.nx * 1.23 + idle * 0.35, -1, 1);
        targetY = clamp(state.ny + idle * 0.2, -1, 1);
      } else if (gyroRef.current.active) {
        targetX = clamp(gyroRef.current.x + idle * 0.3, -1, 1);
        targetY = clamp(gyroRef.current.y + idle * 0.2, -1, 1);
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
      state.slabLerp += (targetSlab - state.slabLerp) * (1 - Math.exp(-dt * 7.5));
      slab.group.visible = state.slabLerp > 0.02;
      slab.group.scale.setScalar(0.84 + 0.16 * state.slabLerp);

      // Smoothly dolly camera back whenever Slab encasing is toggled so corners NEVER crop!
      camera.position.z = rawCamZ + (slabCamZ - rawCamZ) * state.slabLerp;

      cardGroup.position.set(
        0,
        SLAB_GEOMETRY.cardSeatY * state.slabLerp,
        SLAB_GEOMETRY.cardSeatZ * state.slabLerp,
      );
      cardGroup.scale.setScalar(1 - (1 - 0.99) * state.slabLerp);

      const yaw = clamp(state.tx * 0.36 + state.dragYaw, -0.82, 0.82);
      const pitch = clamp(-state.ty * 0.28 + state.dragPitch, -0.6, 0.6);

      assembly.rotation.set(pitch, yaw + state.flipAngle, state.tx * 0.015);
      const liftZ = Math.abs(Math.sin(state.flipAngle)) * 0.55;
      assembly.position.z = liftZ;

      const phase = (elapsed * Math.PI * 2) / MOTION_PHYSICS.shaderLoopSeconds;
      const isFlat2D = renderModeRef.current === '2d' ? 1.0 : 0.0;
      const boost = 1.45;
      const sx = clamp((state.tx + state.dragYaw * 1.1) * boost, -1.7, 1.7);
      const sy = clamp((state.ty - state.dragPitch * 1.1) * boost, -1.7, 1.7);

      const targetLoupe = loupeRef.current && !flippedRef.current ? 1 : 0;
      state.loupeOpen += (targetLoupe - state.loupeOpen) * (1 - Math.exp(-dt * 14));
      const loupeTrackAlpha = 1 - Math.exp(-dt * 24);
      state.loupeUvX += (state.loupeUvTargetX - state.loupeUvX) * loupeTrackAlpha;
      state.loupeUvY += (state.loupeUvTargetY - state.loupeUvY) * loupeTrackAlpha;

      const baseFoilIdx = FOIL_FINISH_INDEX[foilFinish];
      const activeFoilIdx = foilOverrideRef.current
        ? FOIL_FINISH_INDEX[foilOverrideRef.current]
        : baseFoilIdx;

      if (isFlat2D > 0.5) {
        assembly.rotation.set(pitch * 0.25, yaw * 0.25 + state.flipAngle, 0);
      }

      frontMat.uniforms.uAngle.value.set(sx, sy);
      frontMat.uniforms.uPhase.value = phase;
      frontMat.uniforms.uFlat2D.value = isFlat2D;
      frontMat.uniforms.uFoilMode.value = activeFoilIdx;
      frontMat.uniforms.uShowText.value = showTypographyRef.current ? 1.0 : 0.0;
      frontMat.uniforms.uLoupe.value.set(state.loupeUvX, state.loupeUvY, state.loupeOpen);

      backMat.uniforms.uAngle.value.set(-sx, sy);
      backMat.uniforms.uPhase.value = phase;
      backMat.uniforms.uFlat2D.value = isFlat2D;
      if (backMat.uniforms.uFoilMode) {
        backMat.uniforms.uFoilMode.value = activeFoilIdx;
      }

      shadowMesh.position.x = -state.tx * 0.28;
      shadowMesh.position.y = -1.62 - state.slabLerp * 0.48;
      shadowMesh.scale.setScalar(0.88 + 0.18 * state.slabLerp);
      shadowMat.uniforms.uOpacity.value = studioThemeRef.current === 'obsidian' ? 0.25 : 1.08;
      shadowMat.uniforms.uSqueeze.value = Math.max(0.32, Math.abs(Math.cos(state.flipAngle)));

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      wrap.removeEventListener('pointerdown', onPointerDown);
      wrap.removeEventListener('pointermove', onPointerMove);
      wrap.removeEventListener('pointerup', onPointerUp);
      wrap.removeEventListener('pointerleave', onPointerLeave);

      frontMat.dispose();
      backMat.dispose();
      bodyGeo.dispose();
      faceGeo.dispose();
      edgeMat.dispose();
      bundle.dispose();
      slab.dispose();
      shadowMesh.geometry.dispose();
      shadowMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [card, deckSize, backMode, interactive, framing]);

  return (
    <div
      ref={wrapRef}
      className={`relative h-full w-full select-none touch-none ${loupeEnabled ? 'cursor-zoom-in' : interactive ? 'cursor-grab active:cursor-grabbing' : ''} ${className}`}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
};
