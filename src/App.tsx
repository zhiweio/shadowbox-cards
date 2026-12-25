/**
 * Shadowbox Holo Cards — Museum Vitrine & Scalable Collector's Vault
 *
 * Three cohesive spaces sharing one calm top bar & Safari-safe floating dock:
 * - Showcase (`cards`): Dual-mode 展墙 (5-Plane WebGL Grid) ↔ 单卡 (Full-Viewport Cinema Spotlight)
 * - Unpack   (`pack`) : 3D Deformable Foil Booster Pack + 6 Rip VFX + GEM MT 10 Slab
 * - Vault    (`vault`): Scalable daily character pack archive & master card index
 * Plus ⌘K Command Pack Palette, Full-Viewport Inspection Modal, and Craft Atelier (`library`).
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ENRICHED_PACKS,
  PARALLAX_PACK_CATALOG,
  PARALLAX_PACK_IDS,
  ParallaxCardGrid,
  ParallaxDockNav,
  ParallaxPackExperience,
  defaultParallaxFoley,
  getEnrichedPack,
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
import { CardInspectionModal } from '@/components/CardInspectionModal';
import { CommandPackPalette } from '@/components/CommandPackPalette';
import { CraftAtelierView } from '@/components/CraftAtelierView';
import {
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconGallery,
  IconMoon,
  IconPack,
  IconSpotlight,
  IconSun,
  IconTypography,
  IconVolumeOff,
  IconVolumeOn,
} from '@/components/Icons';
import { ProgressiveThumb } from '@/components/ProgressiveThumb';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SingleCardStage } from '@/components/SingleCardStage';
import { Tooltip } from '@/components/Tooltip';
import { VaultArchiveView } from '@/components/VaultArchiveView';

type ShowcaseLayoutMode = 'grid' | 'spotlight';

function getInitialView(): ParallaxDockTab {
  if (typeof window === 'undefined') return 'cards';
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view')?.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (view === 'pack' || hash.includes('pack')) return 'pack';
  if (view === 'vault' || hash.includes('vault')) return 'vault';
  if (view === 'library' || hash.includes('library')) return 'library';
  return 'cards';
}

function getInitialShowcaseMode(): ShowcaseLayoutMode {
  if (typeof window === 'undefined') return 'grid';
  const m = new URLSearchParams(window.location.search).get('mode')?.toLowerCase();
  if (m === 'spotlight' || m === 'single' || m === 'focus') return 'spotlight';
  return 'grid';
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
  if (typeof window === 'undefined') return 'leg-couture';
  const raw = new URLSearchParams(window.location.search).get('pack')?.toLowerCase().trim() ?? '';
  const alias: Record<string, ParallaxPackId> = {
    leg: 'leg-couture',
    legs: 'leg-couture',
    silk: 'leg-couture',
    hosiery: 'leg-couture',
    stockings: 'leg-couture',
    '21': 'all-new-21',
    new21: 'all-new-21',
    'all-new': 'all-new-21',
    'new-chase': 'all-new-chase',
    latest: 'latest-duo',
    new: 'latest-duo',
    duo: 'latest-duo',
    'nami-shizuka': 'latest-duo',
    onepiece: 'nami',
    'one-piece': 'nami',
    doraemon: 'shizuka',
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
  return 'leg-couture';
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

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ParallaxDockTab>(getInitialView);
  const [activePackId, setActivePackId] = useState<ParallaxPackId>(getInitialPackId);
  const [showcaseMode, setShowcaseMode] = useState<ShowcaseLayoutMode>(getInitialShowcaseMode);
  const [spotlightIdx, setSpotlightIdx] = useState<number>(0);

  const [initialBeat] = useState<PackBeat>(getInitialBeat);
  const [studioTheme, setStudioTheme] = useState<StudioThemeMode>(getInitialStudioTheme);
  const [renderMode, setRenderMode] = useState<CardRenderMode>('3d');
  const [showTypography, setShowTypography] = useState(true);
  const [hideChrome, setHideChrome] = useState(false);
  const [ripVfx, setRipVfx] = useState<RipVfxArchetype>(() =>
    getInitialRipVfx(getInitialPackId()),
  );
  const [demoRunning, setDemoRunning] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [soundMuted, setSoundMuted] = useState(() => defaultParallaxFoley.isMuted());
  const [gyroEnabled, setGyroEnabled] = useState(false);

  // Controlled Grid flipped state
  const [gridFlippedIds, setGridFlippedIds] = useState<Set<string>>(() => new Set());

  // Shared Single-Card Optical Controls (used by both Showcase Spotlight & Vault Inspection Modal)
  const [inspectEncased, setInspectEncased] = useState(false);
  const [inspectFlipped, setInspectFlipped] = useState(false);
  const [inspectLoupe, setInspectLoupe] = useState(false);
  const [inspectFoil, setInspectFoil] = useState<CardFoilFinish | null>(null);
  const [inspectBackMode, setInspectBackMode] = useState<'collector-back' | 'closeup'>(
    'collector-back',
  );

  // Full-Viewport Modal state (for inspecting cards opened from Vault Archive)
  const [modalCard, setModalCard] = useState<ParallaxCardItem | null>(null);
  const [modalDeck, setModalDeck] = useState<ParallaxCardItem[] | null>(null);

  const { gyroSupported, requestGyroPermission } = useParallaxTilt({ enabled: false });

  useEffect(() => defaultParallaxFoley.subscribe(setSoundMuted), []);

  // Enable :active touch feedback on iOS Safari (Kubai 023 sec 2a)
  useEffect(() => {
    const noop = () => {};
    document.addEventListener('touchstart', noop, { passive: true });
    return () => document.removeEventListener('touchstart', noop);
  }, []);

  const activePack = getEnrichedPack(activePackId);
  const activeDeck = activePack.cards;
  const activePackTheme = activePack.theme;
  const activeAccent = activePackTheme.accentRose ?? '#e6335f';
  const isDark = studioTheme === 'obsidian';

  const safeSpotlightIdx = Math.min(spotlightIdx, Math.max(0, activeDeck.length - 1));
  const spotlightCard = activeDeck[safeSpotlightIdx] ?? activeDeck[0];

  // Sync unified CSS theme attribute & dynamic pack accent token to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = studioTheme;
    root.style.setProperty('--stage-accent', activeAccent);
  }, [studioTheme, activeAccent]);

  const syncUrlParams = useCallback((updates: Record<string, string | null>) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    Object.entries(updates).forEach(([k, v]) => {
      if (v === null) url.searchParams.delete(k);
      else url.searchParams.set(k, v);
    });
    window.history.replaceState({}, '', url.toString());
  }, []);

  const resetOpticalState = useCallback((card?: ParallaxCardItem) => {
    setInspectEncased(Boolean(card?.isChase && false)); // start un-encased so raw full-bleed art is maximal!
    setInspectFlipped(false);
    setInspectLoupe(false);
    setInspectFoil(null);
    setInspectBackMode('collector-back');
  }, []);

  const handleToggleStudioTheme = useCallback(() => {
    setStudioTheme((prev) => {
      const next: StudioThemeMode = prev === 'gallery' ? 'obsidian' : 'gallery';
      syncUrlParams({ theme: next });
      return next;
    });
    if (!soundMuted) defaultParallaxFoley.playInspectPop();
  }, [soundMuted, syncUrlParams]);

  const handleRenderModeChange = useCallback(
    (next: CardRenderMode) => {
      setRenderMode(next);
      if (!soundMuted) defaultParallaxFoley.playInspectPop();
    },
    [soundMuted],
  );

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

  const handleTabChange = useCallback(
    (next: ParallaxDockTab) => {
      setDemoRunning(false);
      setActiveTab(next);
      syncUrlParams({ view: next, mode: next === 'cards' && showcaseMode === 'spotlight' ? 'spotlight' : null });
    },
    [showcaseMode, syncUrlParams],
  );

  const handleShowcaseModeChange = useCallback(
    (next: ShowcaseLayoutMode) => {
      setShowcaseMode(next);
      if (next === 'spotlight') {
        resetOpticalState(spotlightCard);
      }
      if (!soundMuted) defaultParallaxFoley.playInspectPop();
      syncUrlParams({ view: 'cards', mode: next === 'spotlight' ? 'spotlight' : null });
    },
    [resetOpticalState, soundMuted, spotlightCard, syncUrlParams],
  );

  const handlePackChange = useCallback(
    (nextId: string) => {
      if (!isValidPackId(nextId)) return;
      setActivePackId(nextId);
      setRipVfx(PARALLAX_PACK_CATALOG[nextId].theme.defaultRipVfx ?? 'slash');
      setDemoRunning(false);
      setGridFlippedIds(new Set());
      setSpotlightIdx(0);
      setModalCard(null);
      resetOpticalState();
      if (!soundMuted) defaultParallaxFoley.playReseal();
      syncUrlParams({ pack: nextId });
    },
    [resetOpticalState, soundMuted, syncUrlParams],
  );

  const handleStepPack = useCallback(
    (delta: -1 | 1) => {
      const idx = PARALLAX_PACK_IDS.indexOf(activePackId);
      const nextIdx = (idx + delta + PARALLAX_PACK_IDS.length) % PARALLAX_PACK_IDS.length;
      handlePackChange(PARALLAX_PACK_IDS[nextIdx]);
    },
    [activePackId, handlePackChange],
  );

  const handleOpenPackInShowcase = useCallback(
    (packId: ParallaxPackId) => {
      handlePackChange(packId);
      setActiveTab('cards');
      setShowcaseMode('grid');
      syncUrlParams({ pack: packId, view: 'cards', mode: null });
    },
    [handlePackChange, syncUrlParams],
  );

  const handleOpenPackToUnpack = useCallback(
    (packId: ParallaxPackId) => {
      handlePackChange(packId);
      setActiveTab('pack');
      syncUrlParams({ pack: packId, view: 'pack', mode: null });
    },
    [handlePackChange, syncUrlParams],
  );

  // Clicking a card in Showcase Grid transitions smoothly into Full-Viewport Spotlight mode on that card!
  const handleFocusCardFromGrid = useCallback(
    (card: ParallaxCardItem) => {
      const idx = activeDeck.findIndex((c) => c.id === card.id);
      setSpotlightIdx(idx >= 0 ? idx : 0);
      resetOpticalState(card);
      setShowcaseMode('spotlight');
      syncUrlParams({ view: 'cards', mode: 'spotlight' });
    },
    [activeDeck, resetOpticalState, syncUrlParams],
  );

  // Clicking a card in Vault Archive opens the full-viewport SingleCardStage modal
  const handleVaultInspectCard = useCallback(
    (card: ParallaxCardItem, packId: ParallaxPackId) => {
      const packCards = PARALLAX_PACK_CATALOG[packId]?.cards ?? [card];
      if (!soundMuted) defaultParallaxFoley.playInspectPop();
      setModalCard(card);
      setModalDeck(packCards);
      resetOpticalState(card);
    },
    [resetOpticalState, soundMuted],
  );

  const handleCloseModal = useCallback(() => {
    setInspectLoupe(false);
    setModalCard(null);
    if (!soundMuted) defaultParallaxFoley.playDropBack();
  }, [soundMuted]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === '/' && !modalCard && !paletteOpen) {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (k === 't') {
        handleToggleStudioTheme();
      } else if (k === '2') {
        handleToggleRenderMode();
      } else if (k === 'x') {
        handleToggleTypography();
      } else if (k === 'h') {
        handleToggleHideChrome();
      } else if (k === 'm') {
        handleToggleSound();
      } else if (k === '[' && !modalCard && !paletteOpen) {
        handleStepPack(-1);
      } else if (k === ']' && !modalCard && !paletteOpen) {
        handleStepPack(1);
      } else if (e.key === 'Escape' && hideChrome && !modalCard && !paletteOpen) {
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
    handleToggleSound,
    handleStepPack,
    modalCard,
    paletteOpen,
    hideChrome,
  ]);

  const isReceded = Boolean(modalCard || paletteOpen);
  const showPackContext = activeTab === 'cards' || activeTab === 'pack' || activeTab === 'library';

  return (
    <div
      className="relative h-dvh w-full overflow-hidden"
      style={{
        background: isDark
          ? 'radial-gradient(68% 66% at 50% 45%, color-mix(in srgb, var(--stage-accent) 9%, var(--bg-stage-glow)) 0%, var(--bg-page) 74%)'
          : 'radial-gradient(72% 68% at 50% 44%, #ffffff 0%, var(--bg-page) 100%)',
        color: 'var(--ink-primary)',
      }}
    >
      {/* Main Receding Stage Shell (Kubai 027 Principle d) */}
      <div className="stage-shell relative h-full w-full" data-receded={isReceded ? 'true' : 'false'}>
        {/* Unified Single-Line Museum Top Header */}
        {!hideChrome && (
          <header
            className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-5"
            style={{
              height: 'var(--header-height)',
              paddingTop: 'env(safe-area-inset-top, 0px)',
              background:
                activeTab === 'vault' || activeTab === 'library'
                  ? 'var(--bg-page)'
                  : 'transparent',
            }}
          >
            {/* Left: Brand Wordmark + Scalable Pack Selector */}
            <div className="pointer-events-auto flex min-w-0 items-center gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => handleTabChange(activeTab === 'cards' ? 'vault' : 'cards')}
                className="btn-tactile flex shrink-0 items-center gap-2 rounded-full py-1 pr-1.5 text-left cursor-pointer focus:outline-none"
                aria-label="Shadowbox 首页"
              >
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-[var(--border-default)] bg-[var(--surface-1)]"
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                    <rect
                      x="2.5"
                      y="1.75"
                      width="11"
                      height="12.5"
                      rx="2"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    />
                    <path
                      d="M8 4.75 9.2 6.8 11.25 8 9.2 9.2 8 11.25 6.8 9.2 4.75 8 6.8 6.8 8 4.75Z"
                      fill="var(--stage-accent)"
                    />
                  </svg>
                </span>
                <span
                  lang="en"
                  className="type-display-md hidden md:inline text-[var(--ink-primary)]"
                >
                  Shadowbox
                </span>
              </button>

              {showPackContext && (
                <div className="glass-surface pill-round flex min-w-0 items-center gap-0.5 rounded-full border border-[var(--border-subtle)] p-0.5">
                  <Tooltip label="上一包" shortcut="[">
                    <button
                      type="button"
                      aria-label="切换上一包卡"
                      onClick={() => handleStepPack(-1)}
                      className="btn-tactile btn-tactile-ghost pill-round hidden sm:flex h-8 w-7 items-center justify-center rounded-full text-[var(--ink-secondary)] cursor-pointer"
                    >
                      <IconChevronLeft size={14} />
                    </button>
                  </Tooltip>

                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={paletteOpen}
                    onClick={() => setPaletteOpen(true)}
                    className="btn-tactile btn-tactile-ghost pill-round flex h-8 min-w-0 items-center gap-2 rounded-full px-2 text-left cursor-pointer"
                  >
                    <div className="h-6 w-[18px] shrink-0 overflow-hidden rounded-[4px] border border-[var(--border-subtle)]">
                      <ProgressiveThumb
                        src={activePack.coverCard.coverImageSrc ?? ''}
                        alt={activePack.name}
                        className="h-full w-full"
                      />
                    </div>
                    <span className="max-w-[110px] sm:max-w-[180px] truncate text-[var(--type-0)] font-semibold tracking-[var(--tracking-ui)] text-[var(--ink-primary)]">
                      {activePack.name}
                    </span>
                    <span className="font-mono-code hidden lg:inline text-[var(--type--2)] text-[var(--ink-muted)]">
                      {activeDeck.length} 张
                    </span>
                    <kbd
                      className="font-mono-code hidden xl:inline-flex h-[18px] items-center rounded-[5px] border px-1 text-[var(--type--2)] font-semibold"
                      style={{
                        borderColor: 'var(--border-default)',
                        color: 'var(--ink-muted)',
                        background: 'var(--surface-2)',
                      }}
                    >
                      ⌘K
                    </kbd>
                    <IconChevronDown size={13} className="text-[var(--ink-muted)]" />
                  </button>

                  <Tooltip label="下一包" shortcut="]">
                    <button
                      type="button"
                      aria-label="切换下一包卡"
                      onClick={() => handleStepPack(1)}
                      className="btn-tactile btn-tactile-ghost pill-round hidden sm:flex h-8 w-7 items-center justify-center rounded-full text-[var(--ink-secondary)] cursor-pointer"
                    >
                      <IconChevronRight size={14} />
                    </button>
                  </Tooltip>
                </div>
              )}

              {activeTab === 'cards' && (
                <button
                  type="button"
                  onClick={() => handleTabChange('pack')}
                  className="glass-surface glass-interactive btn-tactile pill-round hidden xl:inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3.5 text-[var(--type--1)] font-semibold text-[var(--ink-primary)] cursor-pointer"
                >
                  <IconPack size={15} className="text-[var(--stage-accent)]" />
                  <span>拆封此包</span>
                </button>
              )}
            </div>

            {/* Right: Showcase View Switch (展墙 ↔ 单卡) + Calm Studio Controls */}
            <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
              {activeTab === 'cards' && (
                <SegmentedControl<ShowcaseLayoutMode>
                  ariaLabel="切换展墙总览与单卡大图模式"
                  surface="glass"
                  value={showcaseMode}
                  onChange={handleShowcaseModeChange}
                  options={[
                    { value: 'grid', label: '展墙', icon: <IconGallery size={13} /> },
                    { value: 'spotlight', label: '单卡', icon: <IconSpotlight size={13} /> },
                  ]}
                />
              )}

              {(activeTab === 'cards' || activeTab === 'pack') && (
                <div className="hidden md:inline-flex">
                  <SegmentedControl<CardRenderMode>
                    ariaLabel="切换 3D 与 2D 渲染对比"
                    surface="glass"
                    value={renderMode}
                    onChange={handleRenderModeChange}
                    options={[
                      { value: '3d', label: '3D' },
                      { value: '2d', label: '2D' },
                    ]}
                  />
                </div>
              )}

              <div className="glass-surface pill-round inline-flex items-center gap-0.5 rounded-full border border-[var(--border-subtle)] p-0.5">
                {(activeTab === 'cards' || activeTab === 'pack') && (
                  <Tooltip label={showTypography ? '隐藏表层铭文' : '显示表层铭文'} shortcut="X">
                    <button
                      type="button"
                      aria-label={showTypography ? '隐藏表层铭文' : '显示表层铭文'}
                      aria-pressed={showTypography}
                      onClick={handleToggleTypography}
                      className="btn-tactile btn-tactile-ghost pill-round hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-full cursor-pointer"
                      style={{
                        color: showTypography ? 'var(--ink-primary)' : 'var(--ink-muted)',
                        background: showTypography ? 'var(--surface-active)' : 'transparent',
                      }}
                    >
                      <IconTypography size={15} />
                    </button>
                  </Tooltip>
                )}

                <Tooltip label={isDark ? '切换白墙画廊' : '切换暗夜展柜'} shortcut="T">
                  <button
                    type="button"
                    aria-label={isDark ? '切换白墙画廊' : '切换暗夜展柜'}
                    onClick={handleToggleStudioTheme}
                    className="btn-tactile btn-tactile-ghost pill-round inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-primary)] cursor-pointer"
                  >
                    {isDark ? <IconSun size={15} /> : <IconMoon size={15} />}
                  </button>
                </Tooltip>

                <Tooltip label={soundMuted ? '开启拟物声效' : '静音'} shortcut="M">
                  <button
                    type="button"
                    aria-label={soundMuted ? '开启拟物声效' : '静音'}
                    aria-pressed={!soundMuted}
                    onClick={handleToggleSound}
                    className="btn-tactile btn-tactile-ghost pill-round hidden min-[420px]:inline-flex h-8 w-8 items-center justify-center rounded-full cursor-pointer"
                    style={{
                      color: soundMuted ? 'var(--ink-muted)' : 'var(--ink-primary)',
                    }}
                  >
                    {soundMuted ? <IconVolumeOff size={15} /> : <IconVolumeOn size={15} />}
                  </button>
                </Tooltip>
              </div>
            </div>
          </header>
        )}

        {/* Active Space Canvas */}
        <main className="relative h-full w-full">
          {activeTab === 'cards' && showcaseMode === 'grid' && (
            <div
              className="vault-scroll flex h-full w-full items-center justify-center overflow-y-auto px-3"
              style={{
                paddingTop: hideChrome ? '12px' : 'calc(var(--header-height) + 4px)',
                paddingBottom: hideChrome ? '12px' : 'var(--dock-clearance)',
              }}
            >
              <ParallaxCardGrid
                key={activePackId}
                cards={activeDeck}
                flippedIds={gridFlippedIds}
                primaryClickAction="inspect"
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
                onInspectCard={handleFocusCardFromGrid}
              />
            </div>
          )}

          {activeTab === 'cards' && showcaseMode === 'spotlight' && spotlightCard && (
            <SingleCardStage
              key={`${activePackId}-spotlight`}
              card={spotlightCard}
              deck={activeDeck}
              studioTheme={studioTheme}
              renderMode={renderMode}
              showTypography={showTypography}
              soundMuted={soundMuted}
              gyroEnabled={gyroEnabled}
              encased={inspectEncased}
              flipped={inspectFlipped}
              loupeEnabled={inspectLoupe}
              foilOverride={inspectFoil}
              backMode={inspectBackMode}
              presentation="embedded"
              hideChrome={hideChrome}
              onEncasedChange={setInspectEncased}
              onFlippedChange={setInspectFlipped}
              onLoupeChange={setInspectLoupe}
              onFoilChange={setInspectFoil}
              onBackModeChange={setInspectBackMode}
              onRenderModeChange={handleRenderModeChange}
              onTypographyChange={setShowTypography}
              onSelectCard={(nextCard) => {
                const idx = activeDeck.findIndex((c) => c.id === nextCard.id);
                setSpotlightIdx(idx >= 0 ? idx : 0);
                setInspectFlipped(false);
                setInspectLoupe(false);
                setInspectFoil(null);
              }}
              onBackToGrid={() => handleShowcaseModeChange('grid')}
            />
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

          {activeTab === 'vault' && (
            <VaultArchiveView
              activePackId={activePackId}
              onOpenPackInShowcase={handleOpenPackInShowcase}
              onOpenPackToUnpack={handleOpenPackToUnpack}
              onInspectCard={handleVaultInspectCard}
            />
          )}

          {activeTab === 'library' && (
            <CraftAtelierView
              key={activePackId}
              cards={activeDeck}
              studioTheme={studioTheme}
              renderMode={renderMode}
              showTypography={showTypography}
              onRenderModeChange={handleRenderModeChange}
              onTypographyChange={setShowTypography}
              soundEnabled={!soundMuted}
              gyroEnabled={gyroEnabled}
            />
          )}
        </main>

        {/* Bottom Floating Museum Capsule Dock */}
        <ParallaxDockNav
          activeTab={activeTab}
          onTabChange={handleTabChange}
          cardCount={activeDeck.length}
          packCount={ENRICHED_PACKS.length}
          showPlay={activeTab === 'pack'}
          demoRunning={demoRunning}
          onToggleDemo={() => setDemoRunning((r) => !r)}
          onOpenPackPalette={() => setPaletteOpen(true)}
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
      </div>

      {/* Scalable Command Pack Switcher (⌘K) */}
      <CommandPackPalette
        open={paletteOpen}
        activePackId={activePackId}
        onClose={() => setPaletteOpen(false)}
        onSelectPack={(packId) => {
          handlePackChange(packId);
          if (activeTab === 'vault') handleTabChange('cards');
        }}
        onSelectAndUnpack={handleOpenPackToUnpack}
      />

      {/* Full-Viewport 3D Card Inspection Modal (when opened from Vault Archive) */}
      {modalCard && (
        <CardInspectionModal
          card={modalCard}
          deck={modalDeck ?? activeDeck}
          studioTheme={studioTheme}
          renderMode={renderMode}
          showTypography={showTypography}
          soundMuted={soundMuted}
          gyroEnabled={gyroEnabled}
          encased={inspectEncased}
          flipped={inspectFlipped}
          loupeEnabled={inspectLoupe}
          foilOverride={inspectFoil}
          backMode={inspectBackMode}
          onEncasedChange={setInspectEncased}
          onFlippedChange={setInspectFlipped}
          onLoupeChange={setInspectLoupe}
          onFoilChange={setInspectFoil}
          onBackModeChange={setInspectBackMode}
          onRenderModeChange={handleRenderModeChange}
          onTypographyChange={setShowTypography}
          onSelectCard={(nextCard) => {
            setModalCard(nextCard);
            setInspectFlipped(false);
            setInspectLoupe(false);
            setInspectFoil(null);
          }}
          onClose={handleCloseModal}
        />
      )}
    </div>
  );
};

export default App;
