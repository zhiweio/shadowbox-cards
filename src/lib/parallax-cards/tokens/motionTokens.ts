/**
 * @parallax-cards/ui — Calibrated Visual, Physics & Motion Tokens
 * Extracted 1:1 from forensic analysis of Parallax-Cards · Eleven,
 * with analytical AA & extended ergonomic tuning.
 */

export const PARALLAX_PALETTE = {
  studioBg: '#ffffff',
  ink: '#0b1b21',
  inkDeep: '#091923',
  rose: '#fc386b',
  rosePlay: '#d72556',
  rosePack: '#ff235e',
  roseSlab: '#ff396c',
  roseEmblem: '#ff577f',
  roseTick: '#ff456e',
  edge: '#dae0e1',
  hoverTint: '#f2f5f6',
  muted: '#62747a',
  focusRing: '#4068be',
  tactileFocus: '#1482d6',
  slabAcrylicHex: 0xd0dcde,
  /** 7-stop metallic opalescent foil gradient (`Dh`) */
  foilStops: [
    '#657f90',
    '#cff9fc',
    '#fffaf2',
    '#b3c6de',
    '#ffded5',
    '#fffaf2',
    '#85a6b6',
  ] as const,
} as const;

export const CARD_GEOMETRY = {
  width: 1.9,
  height: 2.7,
  aspect: 2.7 / 1.9, // 1.42105
  printAspect: 1.4,
  cornerRadius: 0.105,
  thickness: 0.014,
  curveSegments: 12, // slightly smoother than 10 for supersampled edges
  slotAspectCss: '100 / 132',
} as const;

export const PACK_GEOMETRY = {
  width: 2.08,
  height: 3.12,
  bodySplit: 0.858, // 85.8% sculpted body, 14.2% peelable crimp strip
  segX: 64, // ultra-smooth 65 columns for liquid pillow specular highlights
  segYBody: 52,
  segYStrip: 14,
  teethCount: 44, // 44 crisp commercial heat-seal sawtooth crimps
  serrationDepth: 0.026,
  tearSeamY: (0.858 - 0.5) * 3.12, // 1.11696
  stripHeight: (1 - 0.858) * 3.12, // 0.44304
  stripCenterY: (0.858 - 0.5) * 3.12 + (1 - 0.858) * 3.12 * 0.5,
} as const;

export const SLAB_GEOMETRY = {
  outerWidth: 2.44,
  outerHeight: 3.68,
  depth: 0.16,
  outerRadius: 0.16,
  innerWidth: 2.18,
  innerHeight: 3.42,
  innerRadius: 0.09,
  bevelThickness: 0.028,
  bevelSize: 0.025,
  bevelSegments: 4,
  pinPositions: [
    [-1.11, 1.73],
    [1.11, 1.73],
    [-1.11, -1.73],
    [1.11, -1.73],
  ] as const,
  pinRadius: 0.028,
  pinHeight: 0.144,
  headerWidth: 1.98,
  headerHeight: 0.44,
  headerDepth: 0.032,
  headerY: 1.4,
  headerZ: 0.014,
  cardSeatY: -0.255,
  cardSeatZ: 0.006,
  cardSeatScale: 1.035,
} as const;

/** Exact deterministic resting stack pose arrays (`Lt`, `jt`, `Y`) for up to 11 cards */
export const STACK_OFFSETS = {
  x: [0, 0.067, -0.077, 0.089, -0.094, 0.062, -0.057, 0.07, -0.09, 0.095, -0.1],
  y: [0, -0.036, -0.067, -0.08, -0.102, -0.13, -0.147, -0.164, -0.181, -0.198, -0.215],
  rotZ: [0, -0.033, 0.032, -0.046, 0.049, -0.051, 0.046, -0.044, 0.031, -0.042, 0.039],
  baseY: 0.02,
  frontZ: 0.48,
  zStep: 0.058,
  scaleStep: 0.009,
  maxVisibleDepth: 4,
} as const;

export const MOTION_PHYSICS = {
  /** Fixed physics substep rate (120 Hz) */
  substepHz: 120,
  substepDt: 1 / 120,
  /** Exponential tilt damping rate: lerp(cur, target, 1 - exp(-dt * 9.6)) */
  tiltDamping: 9.6,
  /** Idle sway: 0.14 * sin(t * 1.58) */
  idleAmp: 0.14,
  idleFreq: 1.58,
  /** Seamless 15-second shader phase loop */
  shaderLoopSeconds: 15,
  shaderCardOffsetSec: 0.81,
  /** Stack card & pack rotation scales */
  stackRotX: 0.13,
  stackRotY: 0.14,
  packRotY: 0.24,
  packRotX: 0.16,
  packRotZ: 0.022,
  /** Grid card hover rotation limits (radians) */
  gridRotX: 0.25,
  gridRotY: 0.28,
  /** Grid card Y-axis flip damped spring (matches ~290ms crisp turn with subtle physical settle) */
  flipStiffness: 175,
  flipDamping: 20.5,
  /** Pinch-and-tear physics */
  pinchYieldPx: 28,
  tearDetachThreshold: 0.94,
  tearAirExhaleAt: 0.16,
  stripActiveSpring: { stiffness: 190, damping: 20 },
  stripIdleSpring: { stiffness: 120, damping: 14 },
  stripGravity: -4.2,
  stripDrag60: 0.96,
  /** Silver mouth extraction thresholds */
  extractPeek: 0.28,
  extractDragPx: 190,
  extractReleaseComplete: 0.56,
  extractLiveComplete: 0.85,
  /** Swipe / flick commit thresholds */
  swipeCommitPx: 69,
  swipeVelocityPxPerSec: 420,
  swipeVelocityMinPx: 26,
  swipeArcSpeed: 1.61, // ~0.62s total flight
  /** Inspect mode parameters (poised museum sizing with interactive zoom headroom) */
  inspectHoldMs: 220,
  inspectLerp: 10,
  inspectZLandscape: 1.38,
  inspectZPortrait: 1.82,
  inspectScaleLandscape: 0.94,
  inspectScalePortrait: 0.96,
  inspectMaxYaw: 0.78,
  inspectMaxPitch: 0.6,
  inspectShaderBoost: 1.86,
  inspectEclipseDim: 0.52,
  /** Graded slab entrance */
  slabLerp: 4.4,
  slabSnapThreshold: 0.81,
  slabFlashDecay: 2.2,
  /** Studio camera & tone mapping */
  cameraFov: 31,
  toneMappingExposure: 1.05,
} as const;

export const DOCK_EASINGS = {
  popover: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  popoverMs: 160,
} as const;
