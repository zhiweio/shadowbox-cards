/**
 * @parallax-cards/ui — 3D Graded Acrylic Slab Assembly (`04 · CASE`)
 * Upgraded 1:1 translucent frosted double-bevel acrylic shell (`2.44 x 3.68 x 0.16`),
 * sculpted inner window ridge, crystal front pane, 4 recessed ultrasonic corner weld pins,
 * and foil-bordered `#091923` header plate (`kh`) with dark metallic backplate.
 */

import * as THREE from 'three';
import { PARALLAX_PALETTE, SLAB_GEOMETRY } from '../tokens/motionTokens';
import { createSlabHeaderTexture, drawStarDialEmblem } from '../textures/proceduralMaps';
import type { PackThemeConfig } from '../types';

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function createRoundedRectPath(w: number, h: number, r: number): THREE.Path {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const p = new THREE.Path();
  p.moveTo(-hw + r, -hh);
  p.lineTo(hw - r, -hh);
  p.quadraticCurveTo(hw, -hh, hw, -hh + r);
  p.lineTo(hw, hh - r);
  p.quadraticCurveTo(hw, hh, hw - r, hh);
  p.lineTo(-hw + r, hh);
  p.quadraticCurveTo(-hw, hh, -hw, hh - r);
  p.lineTo(-hw, -hh + r);
  p.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return p;
}

function createSlabHeaderBackTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 114;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = PARALLAX_PALETTE.inkDeep;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(207, 249, 252, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, w - 6, h - 6);
  drawStarDialEmblem(ctx, w * 0.5, h * 0.5, 0.42, PARALLAX_PALETTE.roseEmblem);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface GradedSlabHandle {
  group: THREE.Group;
  updateHeader: (deckCount: number, highlightIndex: number, theme?: PackThemeConfig) => void;
  dispose: () => void;
}

export function createGradedAcrylicSlab(
  deckCount = 11,
  highlightIndex = 10,
  theme?: PackThemeConfig,
): GradedSlabHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose(): void }> = [];

  // 1. Subtle frosty inner acrylic backing frame (gives icy depth against pure #ffffff studio wall)
  const backWallShape = createRoundedRectShape(
    SLAB_GEOMETRY.outerWidth - 0.04,
    SLAB_GEOMETRY.outerHeight - 0.04,
    SLAB_GEOMETRY.outerRadius,
  );
  const backWallGeo = new THREE.ShapeGeometry(backWallShape, 16);
  const backWallMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6eef2,
    transparent: true,
    opacity: 0.56,
    roughness: 0.24,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.5,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const backWallMesh = new THREE.Mesh(backWallGeo, backWallMat);
  backWallMesh.position.z = -SLAB_GEOMETRY.depth * 0.5 + 0.004;
  group.add(backWallMesh);

  // 2. Outer translucent frosted beveled acrylic shell (`Jh` — bright icy glass with crisp edge specularity)
  const outerShape = createRoundedRectShape(
    SLAB_GEOMETRY.outerWidth,
    SLAB_GEOMETRY.outerHeight,
    SLAB_GEOMETRY.outerRadius,
  );
  outerShape.holes.push(
    createRoundedRectPath(
      SLAB_GEOMETRY.innerWidth,
      SLAB_GEOMETRY.innerHeight,
      SLAB_GEOMETRY.innerRadius,
    ),
  );

  const outerGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: SLAB_GEOMETRY.depth,
    bevelEnabled: true,
    bevelThickness: SLAB_GEOMETRY.bevelThickness,
    bevelSize: SLAB_GEOMETRY.bevelSize,
    bevelSegments: 5,
    curveSegments: 16,
  });
  outerGeo.translate(0, 0, -SLAB_GEOMETRY.depth * 0.5);

  const outerAcrylicMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2ebef,
    transparent: true,
    opacity: 0.68,
    roughness: 0.13,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    ior: 1.49,
    envMapIntensity: 2.05,
    depthWrite: false,
  });
  const outerMesh = new THREE.Mesh(outerGeo, outerAcrylicMat);
  outerMesh.renderOrder = 3;
  group.add(outerMesh);

  // 3. Crisp bright translucent edge rim wireframe contour (accentuates multi-step chamfer bevel like ref_slab.png)
  const outerEdgePts = createRoundedRectShape(
    SLAB_GEOMETRY.outerWidth + 0.045,
    SLAB_GEOMETRY.outerHeight + 0.045,
    SLAB_GEOMETRY.outerRadius + 0.02,
  ).getSpacedPoints(120);
  const outerLineGeo = new THREE.BufferGeometry().setFromPoints(
    outerEdgePts.map((pt) => new THREE.Vector3(pt.x, pt.y, SLAB_GEOMETRY.depth * 0.5 + 0.015)),
  );
  const rimLineMat = new THREE.LineBasicMaterial({
    color: 0xaabac4,
    transparent: true,
    opacity: 0.72,
  });
  group.add(new THREE.LineLoop(outerLineGeo, rimLineMat));

  // Inner cavity chamfer shadow outline (sharpens recessed window depth like ref_slab.png)
  const innerEdgePts = createRoundedRectShape(2.01, 3.26, 0.09).getSpacedPoints(120);
  const innerLineGeo = new THREE.BufferGeometry().setFromPoints(
    innerEdgePts.map((pt) => new THREE.Vector3(pt.x, pt.y, SLAB_GEOMETRY.depth * 0.5 - 0.025)),
  );
  const innerLineMat = new THREE.LineBasicMaterial({
    color: 0x738691,
    transparent: true,
    opacity: 0.48,
  });
  group.add(new THREE.LineLoop(innerLineGeo, innerLineMat));
  disposables.push(innerLineGeo, innerLineMat);

  // 4. Inner recessed window step (`v0` — double bevel framing the card well & header recess)
  const stepShape = createRoundedRectShape(
    SLAB_GEOMETRY.innerWidth + 0.02,
    SLAB_GEOMETRY.innerHeight + 0.02,
    SLAB_GEOMETRY.innerRadius,
  );
  stepShape.holes.push(createRoundedRectPath(1.99, 3.24, 0.088));
  const stepGeo = new THREE.ExtrudeGeometry(stepShape, {
    depth: 0.095,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.015,
    bevelSegments: 3,
    curveSegments: 14,
  });
  stepGeo.translate(0, 0, -0.048);

  const stepMat = new THREE.MeshPhysicalMaterial({
    color: 0xd0dce2,
    transparent: true,
    opacity: 0.52,
    roughness: 0.16,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.75,
    depthWrite: false,
  });
  const stepMesh = new THREE.Mesh(stepGeo, stepMat);
  stepMesh.renderOrder = 4;
  group.add(stepMesh);

  // Horizontal divider molding bar separating Header Plaque from Card Well
  const barGeo = new THREE.BoxGeometry(SLAB_GEOMETRY.innerWidth, 0.045, 0.065);
  const barMesh = new THREE.Mesh(barGeo, stepMat);
  barMesh.position.set(0, 1.135, 0.015);
  barMesh.renderOrder = 4;
  group.add(barMesh);

  // 5. 4 Ultrasonic Corner Weld Pins (clearly visible recessed circular sockets + metallic pin cores at 4 corners!)
  const socketRingGeo = new THREE.RingGeometry(0.036, 0.056, 20);
  const socketRingMat = new THREE.MeshBasicMaterial({
    color: 0x9aaab5,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
  });

  const pinGeo = new THREE.CylinderGeometry(0.032, 0.032, SLAB_GEOMETRY.depth + 0.036, 18);
  pinGeo.rotateX(Math.PI * 0.5);
  const pinMat = new THREE.MeshPhysicalMaterial({
    color: 0xd6e1e8,
    metalness: 0.78,
    roughness: 0.22,
    clearcoat: 0.9,
    envMapIntensity: 1.85,
  });

  const pinCapGeo = new THREE.CircleGeometry(0.026, 18);
  const pinCapMat = new THREE.MeshPhysicalMaterial({
    color: 0xeff5f8,
    metalness: 0.45,
    roughness: 0.18,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
  });

  const cornerPinCoords: ReadonlyArray<[number, number]> = [
    [-1.08, 1.69],
    [1.08, 1.69],
    [-1.08, -1.69],
    [1.08, -1.69],
  ];

  for (const [px, py] of cornerPinCoords) {
    const pin = new THREE.Mesh(pinGeo, pinMat);
    pin.position.set(px, py, 0);
    pin.renderOrder = 5;

    const frontRing = new THREE.Mesh(socketRingGeo, socketRingMat);
    frontRing.position.set(px, py, SLAB_GEOMETRY.depth * 0.5 + 0.022);
    frontRing.renderOrder = 6;

    const frontCap = new THREE.Mesh(pinCapGeo, pinCapMat);
    frontCap.position.set(px, py, SLAB_GEOMETRY.depth * 0.5 + 0.024);
    frontCap.renderOrder = 7;

    const backRing = new THREE.Mesh(socketRingGeo, socketRingMat);
    backRing.position.set(px, py, -SLAB_GEOMETRY.depth * 0.5 - 0.022);
    backRing.renderOrder = 6;

    group.add(pin, frontRing, frontCap, backRing);
  }

  // 6. Top Collector Header Plaque (`kh`, 1.98 x 0.44 x 0.032 at y=1.40, z=0.016) with dark backplate
  let headerTex = createSlabHeaderTexture(deckCount, highlightIndex, theme);
  const headerBackTex = createSlabHeaderBackTexture();
  const headerGeo = new THREE.BoxGeometry(
    SLAB_GEOMETRY.headerWidth,
    SLAB_GEOMETRY.headerHeight,
    SLAB_GEOMETRY.headerDepth,
  );
  const headerSideMat = new THREE.MeshStandardMaterial({
    color: 0x091923,
    metalness: 0.78,
    roughness: 0.22,
  });
  const headerFrontMat = new THREE.MeshPhysicalMaterial({
    map: headerTex,
    metalness: 0.22,
    roughness: 0.2,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.45,
  });
  const headerBackMat = new THREE.MeshPhysicalMaterial({
    map: headerBackTex,
    metalness: 0.28,
    roughness: 0.25,
    clearcoat: 0.75,
    envMapIntensity: 1.35,
  });

  const headerMesh = new THREE.Mesh(headerGeo, [
    headerSideMat,
    headerSideMat,
    headerSideMat,
    headerSideMat,
    headerFrontMat,
    headerBackMat,
  ]);
  headerMesh.position.set(0, SLAB_GEOMETRY.headerY, SLAB_GEOMETRY.headerZ);
  headerMesh.renderOrder = 2;
  group.add(headerMesh);

  // 7. Crystal-clear front acrylic protective pane (`Yh`, subtle specular glass sheen over card & header)
  const frontPaneGeo = new THREE.PlaneGeometry(2.22, 3.46);
  const frontPaneMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7fcff,
    transparent: true,
    opacity: 0.065,
    roughness: 0.025,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.025,
    reflectivity: 1.0,
    envMapIntensity: 2.3,
    depthWrite: false,
  });
  const frontPane = new THREE.Mesh(frontPaneGeo, frontPaneMat);
  frontPane.position.z = SLAB_GEOMETRY.depth * 0.5 + 0.026;
  frontPane.renderOrder = 10;
  group.add(frontPane);

  disposables.push(
    backWallGeo,
    backWallMat,
    outerGeo,
    outerAcrylicMat,
    outerLineGeo,
    rimLineMat,
    stepGeo,
    stepMat,
    barGeo,
    socketRingGeo,
    socketRingMat,
    pinGeo,
    pinMat,
    pinCapGeo,
    pinCapMat,
    headerGeo,
    headerSideMat,
    headerFrontMat,
    headerBackMat,
    headerBackTex,
    frontPaneGeo,
    frontPaneMat,
  );

  return {
    group,
    updateHeader: (nextCount: number, nextHighlight: number, nextTheme?: PackThemeConfig) => {
      const nextTex = createSlabHeaderTexture(nextCount, nextHighlight, nextTheme ?? theme);
      headerFrontMat.map = nextTex;
      headerFrontMat.needsUpdate = true;
      headerTex.dispose();
      headerTex = nextTex;
    },
    dispose: () => {
      headerTex.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
