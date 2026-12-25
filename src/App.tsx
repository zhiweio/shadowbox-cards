/**
 * Shadowbox Holo Cards — Standalone 5-Plane 3D Holographic Collectible Cards Experience
 *
 * - 5-Plane 3D Shadowbox WebGL3 Engine (LaMa Far + Mid + 100% Hero + Counter-Parallax Fore + Glass Typography)
 * - Dual Museum Gallery White (`#ffffff`) ↔ Obsidian HDR Dark Studio (`T`)
 * - 6 Pluggable 3D Rip VFX Schemes (`⚔ 居合斩裂`, `⚡ 雷击召唤`, `🧊 体素重组`, `🔥 封印碎裂`, `🌌 维度星门`, `✨ 经典铝箔`)
 * - 360° Sealed Foil Pack Orbit Inspection + Chase Fake-Out Upgrade + GEM MT 10 Acrylic Slab
 * - 11 Real-Time Collector Foil Crafts + 2.38× Optical Jeweler's Loupe (`L`) + 22-Cue Web Audio Foley
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FOIL_CRAFT_OPTIONS,
  PARALLAX_PACK_CATALOG,
  PARALLAX_PACK_IDS,
  PARALLAX_PALETTE,
  ParallaxCardGrid,
  ParallaxCardViewer,
  ParallaxDockNav,
  ParallaxPackExperience,
  defaultParallaxFoley,
  useParallaxTilt,
  type CardFoilFinish,
  type CardRenderMode,
  type PackBeat,
  type ParallaxCardItem,
  type ParallaxDockTab,
  type ParallaxPackId,
  type RipVfxArchetype,
  type StudioThemeMode,
} from '@/lib/parallax-cards';

function getInitialView(): ParallaxDockTab {
  if (typeof window === 'undefined') return 'cards';
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view')?.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (view === 'pack' || hash.includes('pack')) return 'pack';
  if (view === 'library' || hash.includes('library')) return 'library';
  return 'cards';
}

function getInitialBeat(): PackBeat {
  if (typeof window === 'undefined') return 'sealed';
  const b = new URLSearchParams(window.location.search).get('beat')?.toLowerCase();
  if (b === 'silver-mouth' || b === '2') return 'silver-mouth';
  if (b === 'stack' || b === '3') return 'stack';
  if (b === 'inspect' || b === 'i') return 'inspect';
  if (b === 'slab' || b === '4') return 'slab';
  return 'sealed';
}

function isValidPackId(value: string): value is ParallaxPackId {
  return value in PARALLAX_PACK_CATALOG;
}

function getInitialPackId(): ParallaxPackId {
  if (typeof window === 'undefined') return 'all-chase';
  const raw = new URLSearchParams(window.location.search).get('pack')?.toLowerCase().trim() ?? '';
  const alias: Record<string, ParallaxPackId> = {
    chase: 'all-chase',
    noir: 'all-noir',
    pure: 'all-pure',
    'zhu-yuan': 'zhuyuan',
    jane: 'janedoe',
    'jane-doe': 'janedoe',
    hoshimi: 'miyabi',
    'hoshimi-miyabi': 'miyabi',
  };
  const resolved = alias[raw] ?? raw;
  if (isValidPackId(resolved)) return resolved;
  return 'all-chase';
}

function getInitialStudioTheme(): StudioThemeMode {
  if (typeof window === 'undefined') return 'obsidian';
  const t = new URLSearchParams(window.location.search).get('theme')?.toLowerCase();
  if (t === 'gallery' || t === 'light' || t === 'white') return 'gallery';
  return 'obsidian';
}

function getInitialRipVfx(packId: ParallaxPackId): RipVfxArchetype {
  if (typeof window !== 'undefined') {
    const v = new URLSearchParams(window.location.search).get('vfx')?.toLowerCase();
    if (
      v === 'classic' ||
      v === 'slash' ||
      v === 'lightning' ||
      v === 'voxel' ||
      v === 'crystal' ||
      v === 'vortex'
    ) {
      return v;
    }
  }
  return PARALLAX_PACK_CATALOG[packId].theme.defaultRipVfx ?? 'slash';
}

const PACK_LIST = Object.values(PARALLAX_PACK_CATALOG);

/**
 * Interactive SDK Playground showcasing every independently importable primitive
 * from `src/lib/parallax-cards` — including all 9 Live Foil Crafts, 2.38x Loupe,
 * 3D/2D Mode, and all 22 Procedural Web Audio Foley Cues.
 */
const LibraryPlaygroundView: React.FC<{
  cards: ParallaxCardItem[];
  studioTheme: StudioThemeMode;
  renderMode: CardRenderMode;
  showTypography: boolean;
  onToggleRenderMode: () => void;
  soundEnabled: boolean;
  gyroEnabled: boolean;
}> = ({ cards, studioTheme, renderMode, showTypography, onToggleRenderMode, soundEnabled, gyroEnabled }) => {
  const [selectedIdx, setSelectedIdx] = useState(() => Math.max(0, cards.length - 1));
  const [encased, setEncased] = useState(true);
  const [flipped, setFlipped] = useState(false);
  const [loupeEnabled, setLoupeEnabled] = useState(false);
  const [foilOverride, setFoilOverride] = useState<CardFoilFinish | null>(null);
  const [backMode, setBackMode] = useState<'collector-back' | 'closeup'>('collector-back');
  const [tiltReadout, setTiltReadout] = useState({ x: 0, y: 0 });

  const isDark = studioTheme === 'obsidian';
  const { tiltRef, setPointerTarget } = useParallaxTilt({ enabled: true, gyroEnabled });

  useEffect(() => {
    const id = window.setInterval(() => {
      setTiltReadout({
        x: Number(tiltRef.current.x.toFixed(2)),
        y: Number(tiltRef.current.y.toFixed(2)),
      });
    }, 60);
    return () => window.clearInterval(id);
  }, [tiltRef]);

  const card = cards[selectedIdx] ?? cards[0];
  const cardBg = isDark ? 'rgba(13, 19, 34, 0.78)' : '#ffffff';
  const cardBorder = isDark ? 'rgba(255, 255, 255, 0.12)' : PARALLAX_PALETTE.edge;
  const mutedText = isDark ? 'rgba(232, 239, 250, 0.6)' : PARALLAX_PALETTE.muted;
  const inkText = isDark ? '#f2f6fc' : PARALLAX_PALETTE.ink;

  const foleyButtons: Array<{ label: string; trigger: () => void }> = [
    { label: '01 Belly', trigger: () => defaultParallaxFoley.playBellyPress() },
    { label: '02 Creak', trigger: () => defaultParallaxFoley.playCreak(0.8) },
    { label: '03 Notch Snap', trigger: () => defaultParallaxFoley.playNotchSnap() },
    { label: '04 Foil Tear', trigger: () => defaultParallaxFoley.playTear(0.6) },
    { label: '05 Air Exhale', trigger: () => defaultParallaxFoley.playAirExhale() },
    { label: '06 Strip Off', trigger: () => defaultParallaxFoley.playStripOff() },
    { label: '07 Stack Slide', trigger: () => defaultParallaxFoley.playSlide(0.5) },
    { label: '08/09 Swipe', trigger: () => defaultParallaxFoley.playCardSwipe(0.8) },
    { label: '10 Inspect Pop', trigger: () => defaultParallaxFoley.playInspectPop() },
    { label: '11 Drop Back', trigger: () => defaultParallaxFoley.playDropBack() },
    { label: '12 Shimmer', trigger: () => defaultParallaxFoley.playShimmer(true) },
    { label: '13 Slab Lock', trigger: () => defaultParallaxFoley.playSlabLock() },
    { label: '14 Reseal', trigger: () => defaultParallaxFoley.playReseal() },
    { label: '15 ⚔ 居合斩裂', trigger: () => defaultParallaxFoley.playSlashCut() },
    { label: '16 ⚡ 雷击召唤', trigger: () => defaultParallaxFoley.playLightningStrikes(3) },
    { label: '17 🧊 体素重组', trigger: () => defaultParallaxFoley.playVoxelRebuild() },
    { label: '18 🔥 封印碎裂', trigger: () => defaultParallaxFoley.playCrystalShatter() },
    { label: '19 🌌 维度星门', trigger: () => defaultParallaxFoley.playVortexImplode() },
    { label: '20 升阶蓄力', trigger: () => defaultParallaxFoley.playFakeoutCharge() },
    { label: '21 隐藏款破壳', trigger: () => defaultParallaxFoley.playFakeoutBreak() },
    { label: '22 激光鉴定', trigger: () => defaultParallaxFoley.playGradeLaserScan() },
  ];

  return (
    <div
      className="mx-auto w-full max-w-[1060px] px-5 pt-7 pb-36"
      style={{ color: inkText }}
    >
      <div className="mb-7 text-center">
        <p
          className="text-[11px] font-semibold uppercase tracking-[0.12em]"
          style={{ color: PARALLAX_PALETTE.rose }}
        >
          @parallax-cards/ui · Ultimate Collectible 3D Motion SDK
        </p>
        <h1 className="mt-1.5 text-[26px] font-bold tracking-[-0.03em]">
          次世代 3D 视差闪卡、6 方案特效拆包与 11 工艺全息组件库
        </h1>
        <p className="mt-1 text-[13.5px]" style={{ color: mutedText }}>
          零耦合导出自{' '}
          <code
            className="rounded px-1.5 py-0.5 text-[12px]"
            style={{ background: isDark ? 'rgba(255,255,255,0.08)' : '#f2f5f6' }}
          >
            src/lib/parallax-cards
          </code>{' '}
          — 支持双光影展台、6 套 3D 拆包演出、11 种实时镀膜工艺、2.38× 鉴定放大镜与 22 组程序化拟物声效
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Standalone ParallaxCardViewer + 11 Foil Crafts + Loupe + Graded Slab Toggle */}
        <div
          className="flex flex-col rounded-[28px] border p-5 lg:col-span-7 backdrop-blur-md"
          style={{
            background: cardBg,
            borderColor: cardBorder,
            boxShadow: isDark
              ? '0 12px 36px rgba(0, 0, 0, 0.4)'
              : '0 8px 30px rgba(17, 36, 50, 0.045)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p
                className="text-[11px] font-semibold uppercase tracking-[0.08em]"
                style={{ color: mutedText }}
              >
                1. ParallaxCardViewer (11 Foil Crafts / Loupe / 3D↔2D / Slab)
              </p>
              <p className="mt-0.5 text-[14px] font-semibold">
                NO.{String(card.number).padStart(2, '0')} · {card.title}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEncased((v) => !v)}
                className="rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer"
                style={{
                  background: encased ? (isDark ? '#ffffff' : PARALLAX_PALETTE.ink) : 'transparent',
                  color: encased ? (isDark ? PARALLAX_PALETTE.ink : '#ffffff') : inkText,
                  borderColor: encased ? 'transparent' : cardBorder,
                }}
              >
                {encased ? '评级壳 ON' : '裸卡'}
              </button>
              <button
                type="button"
                onClick={() => setLoupeEnabled((v) => !v)}
                className="rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer"
                style={{
                  background: loupeEnabled ? PARALLAX_PALETTE.rose : 'transparent',
                  color: loupeEnabled ? '#ffffff' : inkText,
                  borderColor: loupeEnabled ? 'transparent' : cardBorder,
                }}
              >
                🔍 2.38× 放大镜
              </button>
              <button
                type="button"
                onClick={onToggleRenderMode}
                className="rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer"
                style={{
                  background: renderMode === '2d' ? '#4a5d73' : 'transparent',
                  color: renderMode === '2d' ? '#ffffff' : inkText,
                  borderColor: renderMode === '2d' ? 'transparent' : cardBorder,
                }}
              >
                {renderMode === '3d' ? '3D 全息' : '纯 2D'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFlipped((f) => !f);
                  if (soundEnabled) defaultParallaxFoley.playInspectPop();
                }}
                className="rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer"
                style={{ borderColor: cardBorder }}
              >
                {flipped ? '翻回正面' : '翻转 180°'}
              </button>
              <button
                type="button"
                onClick={() =>
                  setBackMode((m) => (m === 'collector-back' ? 'closeup' : 'collector-back'))
                }
                className="rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer"
                style={{ borderColor: cardBorder, color: PARALLAX_PALETTE.rose }}
              >
                {backMode === 'collector-back' ? '典藏背' : '特写背'}
              </button>
            </div>
          </div>

          <div className="my-2 h-[410px] w-full">
            <ParallaxCardViewer
              card={card}
              encased={encased}
              deckSize={cards.length}
              backMode={backMode}
              flipped={flipped}
              onFlippedChange={setFlipped}
              foilOverride={foilOverride}
              renderMode={renderMode}
              showTypography={showTypography}
              loupeEnabled={loupeEnabled}
              studioTheme={studioTheme}
              soundEnabled={soundEnabled}
              gyroEnabled={gyroEnabled}
            />
          </div>

          {/* Live Collector Foil Craft Override Strip */}
          <div className="mb-2 flex flex-wrap items-center justify-center gap-1 border-t pt-2.5" style={{ borderColor: cardBorder }}>
            <button
              type="button"
              onClick={() => setFoilOverride(null)}
              className="h-6 rounded-full border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer"
              style={{
                background: foilOverride === null ? (isDark ? '#ffffff' : PARALLAX_PALETTE.ink) : 'transparent',
                color: foilOverride === null ? (isDark ? PARALLAX_PALETTE.ink : '#ffffff') : mutedText,
                borderColor: foilOverride === null ? 'transparent' : cardBorder,
              }}
            >
              原卡工艺
            </button>
            {FOIL_CRAFT_OPTIONS.map((opt) => {
              const active = foilOverride === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.en}
                  onClick={() => {
                    setFoilOverride(opt.id);
                    if (soundEnabled) defaultParallaxFoley.playInspectPop();
                  }}
                  className="h-6 rounded-full border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer"
                  style={{
                    background: active ? PARALLAX_PALETTE.rose : 'transparent',
                    color: active ? '#ffffff' : mutedText,
                    borderColor: active ? 'transparent' : cardBorder,
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* 11-Card Quick Selector Strip */}
          <div className="flex flex-wrap justify-center gap-1.5 pt-1">
            {cards.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedIdx(idx);
                  setFlipped(false);
                }}
                className="h-7 min-w-[34px] rounded-full border px-2 text-[11.5px] font-semibold transition-colors cursor-pointer"
                style={{
                  background:
                    idx === selectedIdx
                      ? item.isChase
                        ? PARALLAX_PALETTE.roseSlab
                        : isDark
                          ? '#ffffff'
                          : PARALLAX_PALETTE.ink
                      : 'transparent',
                  color:
                    idx === selectedIdx
                      ? item.isChase || !isDark
                        ? '#ffffff'
                        : PARALLAX_PALETTE.ink
                      : inkText,
                  borderColor:
                    idx === selectedIdx
                      ? 'transparent'
                      : item.isChase
                        ? 'rgba(255, 57, 108, 0.45)'
                        : cardBorder,
                }}
              >
                {String(item.number).padStart(2, '0')}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Headless useParallaxTilt + 22-Cue Foley Synth Soundboard */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* Card 2: useParallaxTilt Headless Hook Demo */}
          <div
            className="rounded-[28px] border p-5 backdrop-blur-md"
            style={{
              background: cardBg,
              borderColor: cardBorder,
              boxShadow: isDark
                ? '0 12px 36px rgba(0, 0, 0, 0.4)'
                : '0 8px 30px rgba(17, 36, 50, 0.045)',
            }}
          >
            <p
              className="text-[11px] font-semibold uppercase tracking-[0.08em]"
              style={{ color: mutedText }}
            >
              2. useParallaxTilt (120Hz Exponential Damping)
            </p>
            <p className="mt-1 text-[12.5px]" style={{ color: mutedText }}>
              在下方感应区移动指针，驱动 <code className="text-[11.5px]">1 - exp(-dt * 9.6)</code>{' '}
              阻尼与呼吸微晃。
            </p>

            <div
              onPointerMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                const nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
                const ny = -(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1);
                setPointerTarget(nx, ny, true);
              }}
              onPointerLeave={() => setPointerTarget(0, 0, false)}
              className="mt-3 flex h-[120px] flex-col items-center justify-center rounded-[20px] border transition-colors"
              style={{
                borderColor: cardBorder,
                background: isDark
                  ? 'radial-gradient(120% 90% at 50% 10%, #1c2640 0%, #0b101d 100%)'
                  : 'radial-gradient(120% 90% at 50% 10%, #ffffff 0%, #f4f7f8 100%)',
              }}
            >
              <div
                className="flex h-12 w-36 items-center justify-center rounded-[14px] text-[12px] font-semibold shadow-md"
                style={{
                  background: isDark ? '#ffffff' : PARALLAX_PALETTE.ink,
                  color: isDark ? PARALLAX_PALETTE.ink : '#ffffff',
                  transform: `perspective(600px) rotateX(${(-tiltReadout.y * 16).toFixed(1)}deg) rotateY(${(tiltReadout.x * 18).toFixed(1)}deg)`,
                }}
              >
                tx: {tiltReadout.x} · ty: {tiltReadout.y}
              </div>
            </div>
          </div>

          {/* Card 3: 22-Cue Procedural Foley Soundboard */}
          <div
            className="flex-1 rounded-[28px] border p-5 backdrop-blur-md"
            style={{
              background: cardBg,
              borderColor: cardBorder,
              boxShadow: isDark
                ? '0 12px 36px rgba(0, 0, 0, 0.4)'
                : '0 8px 30px rgba(17, 36, 50, 0.045)',
            }}
          >
            <p
              className="text-[11px] font-semibold uppercase tracking-[0.08em]"
              style={{ color: mutedText }}
            >
              3. ParallaxFoleySynth (22 Tactile & VFX Cues · Zero MP3)
            </p>
            <p className="mt-1 text-[12.5px]" style={{ color: mutedText }}>
              覆盖拆包触感、5 大 3D 特效演出、隐藏款破壳升阶与激光评级扫描：
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {foleyButtons.map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={btn.trigger}
                  className="rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer"
                  style={{
                    borderColor: cardBorder,
                    color: inkText,
                    background: isDark ? 'rgba(255,255,255,0.04)' : 'transparent',
                  }}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ParallaxDockTab>(getInitialView);
  const [activePackId, setActivePackId] = useState<ParallaxPackId>(getInitialPackId);
  const [initialBeat] = useState<PackBeat>(getInitialBeat);
  const [studioTheme, setStudioTheme] = useState<StudioThemeMode>(getInitialStudioTheme);
  const [renderMode, setRenderMode] = useState<CardRenderMode>('3d');
  const [showTypography, setShowTypography] = useState(true);
  const [hideChrome, setHideChrome] = useState(false);
  const [ripVfx, setRipVfx] = useState<RipVfxArchetype>(() =>
    getInitialRipVfx(getInitialPackId()),
  );
  const [demoRunning, setDemoRunning] = useState(false);
  const [packDropdownOpen, setPackDropdownOpen] = useState(false);
  const packDropdownRef = useRef<HTMLDivElement | null>(null);
  const [soundMuted, setSoundMuted] = useState(() => defaultParallaxFoley.isMuted());
  const [gyroEnabled, setGyroEnabled] = useState(false);

  // Controlled Grid flipped state (survives Inspect Lightbox open/close cleanly!)
  const [gridFlippedIds, setGridFlippedIds] = useState<Set<string>>(() => new Set());

  // Grid Inspect Lightbox state (with Live 9-Craft Foil Switcher, 2.38x Loupe, 3D↔2D, & Graded Slab!)
  const [inspectedCard, setInspectedCard] = useState<ParallaxCardItem | null>(null);
  const [inspectEncased, setInspectEncased] = useState(false);
  const [inspectFlipped, setInspectFlipped] = useState(false);
  const [inspectLoupe, setInspectLoupe] = useState(false);
  const [inspectFoil, setInspectFoil] = useState<CardFoilFinish | null>(null);
  const [inspectBackMode, setInspectBackMode] = useState<'collector-back' | 'closeup'>(
    'collector-back',
  );

  const { gyroSupported, requestGyroPermission } = useParallaxTilt({ enabled: false });

  useEffect(() => defaultParallaxFoley.subscribe(setSoundMuted), []);

  const isDark = studioTheme === 'obsidian';

  const handleToggleStudioTheme = useCallback(() => {
    setStudioTheme((prev) => {
      const next: StudioThemeMode = prev === 'gallery' ? 'obsidian' : 'gallery';
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('theme', next);
        window.history.replaceState({}, '', url.toString());
      }
      return next;
    });
    if (!soundMuted) defaultParallaxFoley.playInspectPop();
  }, [soundMuted]);

  const handleToggleRenderMode = useCallback(() => {
    setRenderMode((prev) => (prev === '3d' ? '2d' : '3d'));
    if (!soundMuted) defaultParallaxFoley.playInspectPop();
  }, [soundMuted]);

  const handleToggleTypography = useCallback(() => {
    setShowTypography((prev) => !prev);
    if (!soundMuted) defaultParallaxFoley.playInspectPop();
  }, [soundMuted]);

  const handleToggleHideChrome = useCallback(() => {
    setHideChrome((prev) => !prev);
  }, []);

  // Global keyboard shortcuts: T (Gallery/Obsidian), 2 (3D/2D), X (Glass Typography), H (Clean Recording), L (Loupe in Lightbox)
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === 't') {
        handleToggleStudioTheme();
      } else if (k === '2') {
        handleToggleRenderMode();
      } else if (k === 'x') {
        handleToggleTypography();
      } else if (k === 'h') {
        handleToggleHideChrome();
      } else if (k === 'l' && inspectedCard) {
        setInspectLoupe((v) => !v);
      } else if (e.key === 'Escape' && hideChrome && !inspectedCard) {
        setHideChrome(false);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [
    handleToggleStudioTheme,
    handleToggleRenderMode,
    handleToggleTypography,
    handleToggleHideChrome,
    inspectedCard,
    hideChrome,
  ]);

  // Close Inspect Lightbox on Escape in CAPTURE phase so grid cards stay untouched!
  useEffect(() => {
    if (!inspectedCard) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setInspectLoupe(false);
        setInspectedCard(null);
        if (!soundMuted) defaultParallaxFoley.playDropBack();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [inspectedCard, soundMuted]);

  // Close compact Pack dropdown on outside click or Escape
  useEffect(() => {
    if (!packDropdownOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (packDropdownRef.current && !packDropdownRef.current.contains(e.target as Node)) {
        setPackDropdownOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPackDropdownOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [packDropdownOpen]);

  const activePack = PARALLAX_PACK_CATALOG[activePackId];
  const activeDeck = activePack.cards;
  const activePackTheme = activePack.theme;

  const handlePackChange = useCallback(
    (nextId: string) => {
      if (!isValidPackId(nextId)) return;
      setActivePackId(nextId);
      setRipVfx(PARALLAX_PACK_CATALOG[nextId].theme.defaultRipVfx ?? 'slash');
      setDemoRunning(false);
      setPackDropdownOpen(false);
      setGridFlippedIds(new Set());
      setInspectedCard(null);
      if (!soundMuted) defaultParallaxFoley.playReseal();
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('pack', nextId);
        window.history.replaceState({}, '', url.toString());
      }
    },
    [soundMuted],
  );

  const handleStepPack = useCallback(
    (delta: -1 | 1) => {
      const idx = PARALLAX_PACK_IDS.indexOf(activePackId);
      const nextIdx = (idx + delta + PARALLAX_PACK_IDS.length) % PARALLAX_PACK_IDS.length;
      handlePackChange(PARALLAX_PACK_IDS[nextIdx]);
    },
    [activePackId, handlePackChange],
  );

  const handleToggleSound = useCallback(() => {
    const nextMuted = defaultParallaxFoley.toggleMute();
    if (!nextMuted) defaultParallaxFoley.playInspectPop();
  }, []);

  const handleToggleGyro = useCallback(async () => {
    if (gyroEnabled) {
      setGyroEnabled(false);
      return;
    }
    const granted = await requestGyroPermission();
    if (granted) setGyroEnabled(true);
  }, [gyroEnabled, requestGyroPermission]);

  const handleTabChange = useCallback((next: ParallaxDockTab) => {
    setDemoRunning(false);
    setActiveTab(next);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('view', next);
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  const handleInspectCard = useCallback((card: ParallaxCardItem) => {
    setInspectedCard(card);
    setInspectEncased(Boolean(card.isChase));
    setInspectFlipped(false);
    setInspectLoupe(false);
    setInspectFoil(null);
    setInspectBackMode('collector-back');
  }, []);

  const pillSurfaceStyle: React.CSSProperties = {
    background: isDark ? 'rgba(13, 19, 34, 0.78)' : 'rgba(255, 255, 255, 0.92)',
    borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : PARALLAX_PALETTE.edge,
    boxShadow: isDark
      ? '0 4px 18px rgba(0, 0, 0, 0.38)'
      : '0 2px 10px rgba(17, 36, 50, 0.05)',
  };

  const renderPackPill = () => (
    <div
      role="tablist"
      aria-label="切换全息卡包"
      className="pointer-events-auto inline-flex max-w-[calc(100vw-24px)] items-center gap-0.5 overflow-x-auto rounded-full border p-0.5 backdrop-blur-md transition-colors"
      style={pillSurfaceStyle}
    >
      {PACK_LIST.map((pack, idx) => {
        const isSelected = pack.id === activePackId;
        const accent = pack.theme.accentRose ?? PARALLAX_PALETTE.rose;
        const showGroupDivider = idx > 0 && PACK_LIST[idx - 1].group !== pack.group;
        return (
          <React.Fragment key={pack.id}>
            {showGroupDivider && (
              <span
                aria-hidden="true"
                className="mx-0.5 h-3.5 w-px shrink-0"
                style={{ background: isDark ? 'rgba(255,255,255,0.16)' : PARALLAX_PALETTE.edge }}
              />
            )}
            <button
              type="button"
              role="tab"
              aria-selected={isSelected}
              title={pack.name}
              onClick={() => handlePackChange(pack.id)}
              className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-semibold tracking-[-0.015em] whitespace-nowrap transition-colors cursor-pointer"
              style={{
                background: isSelected ? (isDark ? '#ffffff' : PARALLAX_PALETTE.ink) : 'transparent',
                color: isSelected
                  ? isDark
                    ? PARALLAX_PALETTE.ink
                    : '#ffffff'
                  : isDark
                    ? 'rgba(232,239,250,0.68)'
                    : PARALLAX_PALETTE.muted,
              }}
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  background: accent,
                  opacity: isSelected ? 1 : 0.65,
                }}
              />
              <span>{pack.shortLabel}</span>
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );

  const renderCompactPackSwitcher = () => {
    const activeAccent = activePack.theme.accentRose ?? PARALLAX_PALETTE.rose;
    const activeNumber = PARALLAX_PACK_IDS.indexOf(activePackId) + 1;
    return (
      <div ref={packDropdownRef} className="pointer-events-auto relative">
        <div
          className="inline-flex items-center gap-0.5 rounded-full border p-0.5 backdrop-blur-md transition-colors"
          style={pillSurfaceStyle}
        >
          <button
            type="button"
            aria-label="切换上一包卡"
            title="上一包卡"
            onClick={() => handleStepPack(-1)}
            className="flex h-7 w-6 items-center justify-center rounded-full text-[13px] font-bold transition-colors hover:bg-white/10 cursor-pointer"
            style={{ color: isDark ? 'rgba(232,239,250,0.72)' : PARALLAX_PALETTE.muted }}
          >
            ‹
          </button>

          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={packDropdownOpen}
            onClick={() => setPackDropdownOpen((o) => !o)}
            className="inline-flex h-7 items-center gap-1.5 rounded-full px-2 text-[11.5px] font-semibold tracking-[-0.01em] whitespace-nowrap transition-colors cursor-pointer"
            style={{ color: isDark ? '#f2f6fc' : PARALLAX_PALETTE.ink }}
          >
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full"
              style={{ background: activeAccent }}
            />
            <span>{activePack.name}</span>
            <span
              className="text-[10px] font-semibold tabular-nums"
              style={{ color: isDark ? 'rgba(232,239,250,0.5)' : PARALLAX_PALETTE.muted }}
            >
              {activeNumber}/{PACK_LIST.length}
            </span>
            <span className="text-[10px] opacity-60">▾</span>
          </button>

          <button
            type="button"
            aria-label="切换下一包卡"
            title="下一包卡"
            onClick={() => handleStepPack(1)}
            className="flex h-7 w-6 items-center justify-center rounded-full text-[13px] font-bold transition-colors hover:bg-white/10 cursor-pointer"
            style={{ color: isDark ? 'rgba(232,239,250,0.72)' : PARALLAX_PALETTE.muted }}
          >
            ›
          </button>
        </div>

        {packDropdownOpen && (
          <div
            role="listbox"
            aria-label="选择 10 套 V3 景箱全息卡包"
            className="absolute top-[calc(100%+8px)] left-0 z-30 max-h-[70dvh] w-[276px] overflow-y-auto rounded-[18px] border p-1.5 backdrop-blur-xl"
            style={{
              background: isDark ? 'rgba(13, 19, 34, 0.94)' : 'rgba(255, 255, 255, 0.96)',
              borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : PARALLAX_PALETTE.edge,
              boxShadow: isDark
                ? '0 14px 36px rgba(0, 0, 0, 0.52)'
                : '0 8px 28px rgba(17, 36, 50, 0.12)',
            }}
          >
            {PACK_LIST.map((pack, idx) => {
              const selected = pack.id === activePackId;
              const accent = pack.theme.accentRose ?? PARALLAX_PALETTE.rose;
              const isGroupStart = idx === 0 || PACK_LIST[idx - 1].group !== pack.group;
              return (
                <React.Fragment key={pack.id}>
                  {isGroupStart && (
                    <div
                      className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.06em] ${idx > 0 ? 'mt-1 border-t pt-2' : ''}`}
                      style={{
                        color: isDark ? 'rgba(232,239,250,0.48)' : PARALLAX_PALETTE.muted,
                        borderColor: isDark ? 'rgba(255,255,255,0.1)' : PARALLAX_PALETTE.edge,
                      }}
                    >
                      {pack.group === 'theme'
                        ? '全员 7 连主题大包 · ALL-STAR 7'
                        : '角色 3 卡精装景箱 · CHARACTER 3'}
                    </div>
                  )}
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => handlePackChange(pack.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-[12px] px-2.5 py-2 text-left transition-colors cursor-pointer"
                    style={{
                      background: selected
                        ? isDark
                          ? 'rgba(255, 255, 255, 0.1)'
                          : '#f2f5f6'
                        : 'transparent',
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ background: accent }}
                      />
                      <div className="min-w-0">
                        <div
                          className="truncate text-[12px] font-semibold"
                          style={{ color: isDark ? '#f2f6fc' : PARALLAX_PALETTE.ink }}
                        >
                          {String(idx + 1).padStart(2, '0')} · {pack.name}
                        </div>
                        <div
                          className="truncate text-[10.5px]"
                          style={{ color: isDark ? 'rgba(232,239,250,0.56)' : PARALLAX_PALETTE.muted }}
                        >
                          {pack.subtitle}
                        </div>
                      </div>
                    </div>
                    {selected && (
                      <span className="text-[11px] font-bold" style={{ color: accent }}>
                        ✓
                      </span>
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderStudioQuickPill = () => (
    <div
      className="pointer-events-auto inline-flex items-center gap-0.5 rounded-full border p-0.5 backdrop-blur-md transition-colors"
      style={pillSurfaceStyle}
    >
      <button
        type="button"
        title="切换白墙画廊 / 暗夜 HDR 展柜 (T)"
        onClick={handleToggleStudioTheme}
        className="h-7 rounded-full px-2.5 text-[11.5px] font-semibold tracking-[-0.01em] transition-colors cursor-pointer"
        style={{
          background: isDark ? 'rgba(120, 220, 255, 0.16)' : 'transparent',
          color: isDark ? '#8be4ff' : PARALLAX_PALETTE.ink,
        }}
      >
        {isDark ? '☾ 暗夜' : '☀ 白墙'}
      </button>
      <span
        className="h-3.5 w-px"
        style={{ background: isDark ? 'rgba(255,255,255,0.14)' : PARALLAX_PALETTE.edge }}
      />
      <button
        type="button"
        title="实时对比 5 层全息视差 与 纯 2D 平面 (2)"
        onClick={handleToggleRenderMode}
        className="h-7 rounded-full px-2.5 text-[11.5px] font-semibold tracking-[-0.01em] transition-colors cursor-pointer"
        style={{
          background:
            renderMode === '2d'
              ? PARALLAX_PALETTE.rose
              : 'transparent',
          color:
            renderMode === '2d'
              ? '#ffffff'
              : isDark
                ? 'rgba(232,239,250,0.78)'
                : PARALLAX_PALETTE.muted,
        }}
      >
        {renderMode === '3d' ? '3D' : '2D'}
      </button>
      <span
        className="h-3.5 w-px"
        style={{ background: isDark ? 'rgba(255,255,255,0.14)' : PARALLAX_PALETTE.edge }}
      />
      <button
        type="button"
        title="切换玻璃表层金箔排版文字 / 纯净画作 (X)"
        onClick={handleToggleTypography}
        className="h-7 rounded-full px-2.5 text-[11.5px] font-semibold tracking-[-0.01em] transition-colors cursor-pointer"
        style={{
          background: showTypography ? 'rgba(245, 196, 81, 0.16)' : 'transparent',
          color: showTypography
            ? isDark
              ? '#ffd978'
              : '#9c6e12'
            : isDark
              ? 'rgba(232,239,250,0.5)'
              : PARALLAX_PALETTE.muted,
        }}
      >
        {showTypography ? '✦ 铭文' : '纯画'}
      </button>
    </div>
  );

  return (
    <div
      className="relative grid h-dvh w-full overflow-hidden transition-colors duration-300"
      style={{
        background: isDark
          ? 'radial-gradient(72% 68% at 50% 44%, #151e34 0%, #0a0f1c 58%, #05070e 100%)'
          : PARALLAX_PALETTE.studioBg,
        color: isDark ? '#f2f6fc' : PARALLAX_PALETTE.ink,
        gridTemplateRows: hideChrome
          ? 'minmax(0, 1fr) 0px'
          : 'minmax(0, 1fr) calc(66px + max(env(safe-area-inset-bottom, 0px), 16px))',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif',
        WebkitFontSmoothing: 'antialiased',
      }}
    >
      {/* Main Studio Stage */}
      <main className="relative flex min-h-0 w-full items-center justify-center overflow-hidden">
        {/* Top Controls on 11-cards & Library views */}
        {!hideChrome && (activeTab === 'cards' || activeTab === 'library') && (
          <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex flex-wrap items-center justify-center gap-2 px-3">
            {renderPackPill()}
            {renderStudioQuickPill()}
          </div>
        )}

        {/* Discrete Side Controls on Pack view (compact dropdown switcher avoids overlapping center Phase HUD) */}
        {!hideChrome && activeTab === 'pack' && (
          <>
            <div className="pointer-events-none absolute top-3.5 left-4 z-30 hidden lg:flex">
              {renderCompactPackSwitcher()}
            </div>
            <div className="pointer-events-none absolute top-3.5 right-4 z-20 hidden lg:flex">
              {renderStudioQuickPill()}
            </div>
          </>
        )}

        {activeTab === 'cards' && (
          <div
            className={`flex h-full w-full items-center justify-center px-3 pb-2 ${
              hideChrome ? 'pt-2' : 'pt-10'
            }`}
          >
            <ParallaxCardGrid
              key={activePackId}
              cards={activeDeck}
              flippedIds={gridFlippedIds}
              onFlipChange={(card, nextFlipped) => {
                setGridFlippedIds((prev) => {
                  const next = new Set(prev);
                  if (nextFlipped) next.add(card.id);
                  else next.delete(card.id);
                  return next;
                });
              }}
              studioTheme={studioTheme}
              renderMode={renderMode}
              showTypography={showTypography}
              soundEnabled={!soundMuted}
              gyroEnabled={gyroEnabled}
              enableInspectAction
              onInspectCard={handleInspectCard}
            />
          </div>
        )}

        {activeTab === 'pack' && (
          <div className="h-full w-full">
            <ParallaxPackExperience
              key={`${activePackId}-${initialBeat}`}
              cards={activeDeck}
              packTheme={activePackTheme}
              initialBeat={initialBeat}
              ripVfx={ripVfx}
              onRipVfxChange={setRipVfx}
              studioTheme={studioTheme}
              renderMode={renderMode}
              showTypography={showTypography}
              hideChrome={hideChrome}
              enableFakeoutUpgrade
              demoRunning={demoRunning}
              onDemoRunningChange={setDemoRunning}
              soundEnabled={!soundMuted}
              gyroEnabled={gyroEnabled}
              showPhaseHud
            />
          </div>
        )}

        {activeTab === 'library' && (
          <div className="h-full w-full overflow-y-auto pt-8">
            <LibraryPlaygroundView
              key={activePackId}
              cards={activeDeck}
              studioTheme={studioTheme}
              renderMode={renderMode}
              showTypography={showTypography}
              onToggleRenderMode={handleToggleRenderMode}
              soundEnabled={!soundMuted}
              gyroEnabled={gyroEnabled}
            />
          </div>
        )}
      </main>

      {/* Bottom Floating Museum Pill Dock */}
      <ParallaxDockNav
        activeTab={activeTab}
        onTabChange={handleTabChange}
        cardCount={activeDeck.length}
        showPlay={activeTab === 'pack'}
        demoRunning={demoRunning}
        onToggleDemo={() => setDemoRunning((r) => !r)}
        packOptions={PACK_LIST.map((p) => ({
          id: p.id,
          label: p.name,
          subtitle: p.subtitle,
        }))}
        activePackId={activePackId}
        onPackChange={handlePackChange}
        studioTheme={studioTheme}
        onToggleStudioTheme={handleToggleStudioTheme}
        renderMode={renderMode}
        onToggleRenderMode={handleToggleRenderMode}
        showTypography={showTypography}
        onToggleTypography={handleToggleTypography}
        hideChrome={hideChrome}
        onToggleHideChrome={handleToggleHideChrome}
        soundMuted={soundMuted}
        onToggleSound={handleToggleSound}
        gyroEnabled={gyroEnabled}
        gyroSupported={gyroSupported}
        onToggleGyro={handleToggleGyro}
      />

      {/* Grid-to-3D Inspect, 11-Craft Foil Switcher, 2.38x Loupe & Graded Slab Lightbox */}
      {inspectedCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Inspect ${inspectedCard.title}`}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4"
          style={{
            background: isDark ? 'rgba(6, 10, 18, 0.9)' : 'rgba(255, 255, 255, 0.92)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            color: isDark ? '#f2f6fc' : PARALLAX_PALETTE.ink,
          }}
          onClick={() => setInspectedCard(null)}
        >
          <div
            className="relative flex w-full max-w-[760px] flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Card Metadata Header */}
            <div className="mb-1 text-center">
              <div className="inline-flex items-center gap-2">
                <span
                  className="rounded-full px-2 py-0.5 text-[11px] font-bold tracking-[0.04em]"
                  style={{
                    background: inspectedCard.isChase
                      ? PARALLAX_PALETTE.roseSlab
                      : isDark
                        ? '#ffffff'
                        : PARALLAX_PALETTE.ink,
                    color: inspectedCard.isChase || !isDark ? '#ffffff' : PARALLAX_PALETTE.ink,
                  }}
                >
                  NO.{String(inspectedCard.number).padStart(2, '0')} · {inspectedCard.rarity}
                </span>
                <span
                  className="text-[11.5px] font-semibold uppercase tracking-[0.06em]"
                  style={{ color: isDark ? 'rgba(232,239,250,0.6)' : PARALLAX_PALETTE.muted }}
                >
                  {inspectedCard.series}
                </span>
              </div>
              <h2 className="mt-1.5 text-[20px] font-bold tracking-[-0.025em]">
                {inspectedCard.title}
              </h2>
              {inspectedCard.subtitle && (
                <p
                  className="text-[12.5px]"
                  style={{ color: isDark ? 'rgba(232,239,250,0.62)' : PARALLAX_PALETTE.muted }}
                >
                  {inspectedCard.subtitle}
                </p>
              )}
            </div>

            {/* Live 3D WebGL Viewer */}
            <div className="h-[min(63dvh,560px)] w-full">
              <ParallaxCardViewer
                card={inspectedCard}
                encased={inspectEncased}
                deckSize={activeDeck.length}
                backMode={inspectBackMode}
                flipped={inspectFlipped}
                onFlippedChange={setInspectFlipped}
                foilOverride={inspectFoil}
                renderMode={renderMode}
                showTypography={showTypography}
                loupeEnabled={inspectLoupe}
                studioTheme={studioTheme}
                soundEnabled={!soundMuted}
                gyroEnabled={gyroEnabled}
              />
            </div>

            {/* Live 9-Craft Collector Foil Override Selector Strip */}
            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1">
              <button
                type="button"
                onClick={() => setInspectFoil(null)}
                className="h-6 rounded-full border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer"
                style={{
                  background:
                    inspectFoil === null
                      ? isDark
                        ? '#ffffff'
                        : PARALLAX_PALETTE.ink
                      : 'transparent',
                  color:
                    inspectFoil === null
                      ? isDark
                        ? PARALLAX_PALETTE.ink
                        : '#ffffff'
                      : isDark
                        ? 'rgba(232,239,250,0.68)'
                        : PARALLAX_PALETTE.muted,
                  borderColor:
                    inspectFoil === null
                      ? 'transparent'
                      : isDark
                        ? 'rgba(255,255,255,0.14)'
                        : PARALLAX_PALETTE.edge,
                }}
              >
                原卡工艺
              </button>
              {FOIL_CRAFT_OPTIONS.map((opt) => {
                const active = inspectFoil === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.en}
                    onClick={() => {
                      setInspectFoil(opt.id);
                      if (!soundMuted) defaultParallaxFoley.playInspectPop();
                    }}
                    className="h-6 rounded-full border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer"
                    style={{
                      background: active ? PARALLAX_PALETTE.rose : 'transparent',
                      color: active
                        ? '#ffffff'
                        : isDark
                          ? 'rgba(232,239,250,0.68)'
                          : PARALLAX_PALETTE.muted,
                      borderColor: active
                        ? 'transparent'
                        : isDark
                          ? 'rgba(255,255,255,0.14)'
                          : PARALLAX_PALETTE.edge,
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Primary Action Bar */}
            <div
              className="mt-2.5 inline-flex flex-wrap items-center justify-center gap-1 rounded-full border p-1.5 backdrop-blur-md"
              style={pillSurfaceStyle}
            >
              <button
                type="button"
                onClick={() => {
                  setInspectEncased((v) => !v);
                  if (!soundMuted) defaultParallaxFoley.playSlabLock();
                }}
                className="h-8 rounded-full px-3 text-[12px] font-semibold transition-colors cursor-pointer"
                style={{
                  background: inspectEncased
                    ? isDark
                      ? '#ffffff'
                      : PARALLAX_PALETTE.ink
                    : 'transparent',
                  color: inspectEncased
                    ? isDark
                      ? PARALLAX_PALETTE.ink
                      : '#ffffff'
                    : isDark
                      ? '#edf2fa'
                      : PARALLAX_PALETTE.ink,
                }}
              >
                {inspectEncased ? '已装评级壳' : '装入评级壳'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setInspectLoupe((v) => !v);
                  if (!soundMuted) defaultParallaxFoley.playInspectPop();
                }}
                className="h-8 rounded-full px-3 text-[12px] font-semibold transition-colors cursor-pointer"
                style={{
                  background: inspectLoupe ? PARALLAX_PALETTE.rose : 'transparent',
                  color: inspectLoupe ? '#ffffff' : isDark ? '#9be4ff' : PARALLAX_PALETTE.ink,
                }}
              >
                🔍 放大镜 (L)
              </button>

              <button
                type="button"
                onClick={handleToggleRenderMode}
                className="h-8 rounded-full px-3 text-[12px] font-semibold transition-colors cursor-pointer"
                style={{
                  background: renderMode === '2d' ? '#4a5d73' : 'transparent',
                  color: renderMode === '2d' ? '#ffffff' : isDark ? '#edf2fa' : PARALLAX_PALETTE.ink,
                }}
              >
                {renderMode === '3d' ? '3D 全息' : '纯 2D'}
              </button>

              <button
                type="button"
                onClick={handleToggleTypography}
                className="h-8 rounded-full px-3 text-[12px] font-semibold transition-colors cursor-pointer"
                style={{
                  background: showTypography ? 'rgba(245, 198, 108, 0.16)' : 'transparent',
                  color: showTypography
                    ? isDark
                      ? '#ffe3a3'
                      : '#8a5a00'
                    : isDark
                      ? 'rgba(232,239,250,0.62)'
                      : PARALLAX_PALETTE.muted,
                }}
              >
                {showTypography ? '✦ 铭文 (X)' : '纯画 (X)'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setInspectFlipped((f) => !f);
                  if (!soundMuted) defaultParallaxFoley.playInspectPop();
                }}
                className="h-8 rounded-full px-3 text-[12px] font-semibold transition-colors cursor-pointer"
              >
                {inspectFlipped ? '翻回正面' : '翻转 180°'}
              </button>

              <button
                type="button"
                onClick={() =>
                  setInspectBackMode((m) => (m === 'collector-back' ? 'closeup' : 'collector-back'))
                }
                className="h-8 rounded-full px-3 text-[12px] font-semibold transition-colors cursor-pointer"
                style={{ color: PARALLAX_PALETTE.rose }}
              >
                {inspectBackMode === 'collector-back' ? '卡背: 典藏' : '卡背: 特写'}
              </button>

              <button
                type="button"
                onClick={() => setInspectedCard(null)}
                className="h-8 rounded-full px-3 text-[12px] font-semibold transition-colors cursor-pointer"
                style={{ color: isDark ? 'rgba(232,239,250,0.62)' : PARALLAX_PALETTE.muted }}
              >
                关闭 (Esc)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
