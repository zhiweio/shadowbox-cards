/**
 * Museum Vitrine Single-Card 3D Exhibition Stage (`SingleCardStage`)
 * Powers both:
 * - `/?view=cards&mode=spotlight` (`单卡精赏`)
 * - Full-screen 3D Inspection Modal when opened from Vault Archive
 *
 * Experience & Typography Craft:
 * - Poised museum framing (`framing="vitrine"` ~67% height at 100%) — balanced, never oversized.
 * - Silky 3D Camera Dolly Zoom (55%..260%) via wheel, trackpad pinch, touch pinch, double-click
 *   smart focus (100% ↔ 185%), scrubbable optical zoom dial, +/-/0 keys, and transient Leica-style
 *   vernier lens HUD with quick focal presets (`0.7×` / `1.0×` / `1.6×` / `2.4×`).
 * - Monumental sliced-serif kinetic backdrop (`KineticStageBackdrop`) that rack-focuses optically
 *   with zoom and glides directionally on card switches, paired with a sliced-serif placard title.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FOIL_CRAFT_OPTIONS,
  ParallaxCardViewer,
  defaultParallaxFoley,
  type CardFoilFinish,
  type CardRenderMode,
  type ParallaxCardItem,
  type StudioThemeMode,
} from '@/lib/parallax-cards';
import { formatMicroCopy, splitCardTitle } from '@/lib/typography';
import {
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconFlip,
  IconGallery,
  IconLoupe,
  IconResetView,
  IconSlab,
  IconSliders,
  IconTypography,
  IconZoomIn,
  IconZoomOut,
} from './Icons';
import { KineticSerifTitle, KineticStageBackdrop } from './KineticSerifTitle';
import { ProgressiveThumb } from './ProgressiveThumb';
import { SegmentedControl } from './SegmentedControl';
import { ToggleSwitch } from './ToggleSwitch';
import { Tooltip } from './Tooltip';

type CardFaceView = 'front' | 'collector-back' | 'closeup';

const MIN_ZOOM = 0.55;
const MAX_ZOOM = 2.6;
const ZOOM_PRESETS = [
  { value: 0.72, label: '0.7×' },
  { value: 1.0, label: '1.0×' },
  { value: 1.65, label: '1.7×' },
  { value: 2.35, label: '2.4×' },
] as const;

function clampZoom(v: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, v));
}

function zoomToProgress(z: number): number {
  const logMin = Math.log(MIN_ZOOM);
  const logMax = Math.log(MAX_ZOOM);
  return Math.max(0, Math.min(1, (Math.log(clampZoom(z)) - logMin) / (logMax - logMin)));
}

export interface SingleCardStageProps {
  card: ParallaxCardItem;
  deck: ParallaxCardItem[];
  studioTheme: StudioThemeMode;
  renderMode: CardRenderMode;
  showTypography: boolean;
  soundMuted: boolean;
  gyroEnabled: boolean;
  encased: boolean;
  flipped: boolean;
  loupeEnabled: boolean;
  foilOverride: CardFoilFinish | null;
  backMode: 'collector-back' | 'closeup';
  /** 'embedded' sits inside /?view=cards above the floating dock; 'modal' is a full-screen overlay */
  presentation?: 'embedded' | 'modal';
  hideChrome?: boolean;
  onEncasedChange: (v: boolean) => void;
  onFlippedChange: (v: boolean) => void;
  onLoupeChange: (v: boolean) => void;
  onFoilChange: (v: CardFoilFinish | null) => void;
  onBackModeChange: (v: 'collector-back' | 'closeup') => void;
  onRenderModeChange: (v: CardRenderMode) => void;
  onTypographyChange: (v: boolean) => void;
  onSelectCard: (card: ParallaxCardItem) => void;
  onBackToGrid?: () => void;
  onClose?: () => void;
}

export const SingleCardStage: React.FC<SingleCardStageProps> = ({
  card,
  deck,
  studioTheme,
  renderMode,
  showTypography,
  soundMuted,
  gyroEnabled,
  encased,
  flipped,
  loupeEnabled,
  foilOverride,
  backMode,
  presentation = 'embedded',
  hideChrome = false,
  onEncasedChange,
  onFlippedChange,
  onLoupeChange,
  onFoilChange,
  onBackToGrid,
  onBackModeChange,
  onRenderModeChange,
  onTypographyChange,
  onSelectCard,
  onClose,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [zoom, setZoom] = useState<number>(1.0);
  const [hudVisible, setHudVisible] = useState(false);
  const [hudPinned, setHudPinned] = useState(false);
  const [stepDir, setStepDir] = useState<-1 | 1>(1);
  const [backdropParallaxX, setBackdropParallaxX] = useState(0);

  const hudTimerRef = useRef<number | null>(null);
  const scrubRef = useRef<{ active: boolean; startX: number; startZoom: number; moved: boolean }>({
    active: false,
    startX: 0,
    startZoom: 1,
    moved: false,
  });

  const currentIdx = Math.max(
    0,
    deck.findIndex((c) => c.id === card.id),
  );
  const canStep = deck.length > 1;

  // Reset optical zoom gracefully when switching to a different card
  useEffect(() => {
    setZoom(1.0);
  }, [card.id]);

  const pulseZoomHud = useCallback(() => {
    setHudVisible(true);
    if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
    hudTimerRef.current = window.setTimeout(() => {
      hudTimerRef.current = null;
      setHudVisible(false);
    }, 1650);
  }, []);

  useEffect(
    () => () => {
      if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
    },
    [],
  );

  const applyZoomWithFeedback = useCallback(
    (nextRaw: number, playTick = true) => {
      const next = Math.round(clampZoom(nextRaw) * 100) / 100;
      setZoom(next);
      pulseZoomHud();
      if (playTick && !soundMuted) {
        defaultParallaxFoley.playZoomDetent(next);
      }
    },
    [pulseZoomHud, soundMuted],
  );

  const handleViewerZoomChange = useCallback(
    (nextZoom: number) => {
      setZoom(nextZoom);
      pulseZoomHud();
    },
    [pulseZoomHud],
  );

  const stepCard = useCallback(
    (delta: -1 | 1) => {
      if (!canStep) return;
      const next = deck[(currentIdx + delta + deck.length) % deck.length];
      if (next) {
        setStepDir(delta);
        if (!soundMuted) defaultParallaxFoley.playCardSwipe(0.45, delta * 0.35);
        onSelectCard(next);
      }
    },
    [canStep, currentIdx, deck, onSelectCard, soundMuted],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'Escape') {
        if (drawerOpen) {
          e.preventDefault();
          e.stopImmediatePropagation();
          setDrawerOpen(false);
          return;
        }
        if (Math.abs(zoom - 1) > 0.08) {
          e.preventDefault();
          e.stopImmediatePropagation();
          applyZoomWithFeedback(1.0);
          return;
        }
        if (presentation === 'modal' && onClose) {
          e.preventDefault();
          e.stopImmediatePropagation();
          onClose();
        } else if (presentation === 'embedded' && onBackToGrid) {
          e.preventDefault();
          onBackToGrid();
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepCard(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepCard(-1);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        applyZoomWithFeedback(zoom * 1.22);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        applyZoomWithFeedback(zoom / 1.22);
      } else if (e.key === '0') {
        e.preventDefault();
        applyZoomWithFeedback(1.0);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        onFlippedChange(!flipped);
        if (!soundMuted) defaultParallaxFoley.playInspectPop();
      } else if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        onLoupeChange(!loupeEnabled);
        if (!soundMuted) defaultParallaxFoley.playInspectPop();
      } else if (e.key.toLowerCase() === 'g' && presentation === 'embedded' && onBackToGrid) {
        e.preventDefault();
        onBackToGrid();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [
    applyZoomWithFeedback,
    drawerOpen,
    flipped,
    loupeEnabled,
    onBackToGrid,
    onClose,
    onFlippedChange,
    onLoupeChange,
    presentation,
    soundMuted,
    stepCard,
    zoom,
  ]);

  // Scrubbable optical zoom pill interaction (drag left/right like a precision lens ring; click resets/toggles)
  const handleScrubDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    scrubRef.current = {
      active: true,
      startX: e.clientX,
      startZoom: zoom,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    pulseZoomHud();
  };

  const handleScrubMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!scrubRef.current.active) return;
    const dx = e.clientX - scrubRef.current.startX;
    if (Math.abs(dx) > 4) scrubRef.current.moved = true;
    if (!scrubRef.current.moved) return;
    const next = clampZoom(scrubRef.current.startZoom * Math.exp(dx * 0.0085));
    const snapped = Math.abs(next - 1) < 0.03 ? 1.0 : next;
    setZoom(Math.round(snapped * 100) / 100);
    pulseZoomHud();
  };

  const handleScrubUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!scrubRef.current.active) return;
    const wasTap = !scrubRef.current.moved;
    scrubRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (wasTap) {
      if (Math.abs(zoom - 1) > 0.04) {
        applyZoomWithFeedback(1.0);
      } else {
        applyZoomWithFeedback(1.65);
      }
    }
  };

  const faceValue: CardFaceView = !flipped ? 'front' : backMode;
  const handleFaceChange = (next: CardFaceView) => {
    if (next === 'front') {
      if (flipped) {
        onFlippedChange(false);
        if (!soundMuted) defaultParallaxFoley.playDropBack();
      }
      return;
    }
    onBackModeChange(next);
    if (!flipped) {
      onFlippedChange(true);
      if (!soundMuted) defaultParallaxFoley.playInspectPop();
    }
  };

  const { primary: primaryTitle, secondary: parsedSecondary } = splitCardTitle(card.title);
  const secondarySubtitle = formatMicroCopy(card.subtitle || parsedSecondary);
  const isModal = presentation === 'modal';
  const isDark = studioTheme === 'obsidian';

  const zoomPercent = Math.round(zoom * 100);
  const isZoomModified = Math.abs(zoom - 1) > 0.03;
  const isZoomedIn = zoom > 1.08;
  const zoomZoneLabel = zoom < 0.85 ? '全景' : zoom > 1.15 ? '微距' : '标准';
  const zoomProgress = zoomToProgress(zoom);
  const unityProgress = zoomToProgress(1.0);

  const topOffset = isModal ? '14px' : 'calc(var(--header-height) + 8px)';
  const bottomTrayOffset = isModal ? '18px' : 'calc(var(--dock-clearance) + 6px)';
  const showVernierHud = !hideChrome && (hudVisible || hudPinned);

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{
        background: isDark
          ? `radial-gradient(${(58 - Math.max(0, zoom - 1) * 10).toFixed(0)}% 62% at 50% 45%, color-mix(in srgb, ${card.palette.accent} 14%, var(--bg-stage-glow)) 0%, var(--bg-page) 74%)`
          : `radial-gradient(66% 64% at 50% 44%, #ffffff 0%, var(--bg-page) 100%)`,
      }}
    >
      {/* Monumental Kinetic Sliced-Serif Backdrop (optically coupled to camera zoom & tilt!) */}
      <KineticStageBackdrop
        title={primaryTitle}
        subtitle={`${card.code} · ${card.rarity} · ${card.series}`}
        cardKey={card.id}
        accentColor={card.palette.accent}
        zoom={zoom}
        isDark={isDark}
        direction={stepDir}
        parallaxX={backdropParallaxX}
      />

      {/* Modal Top Bar (Close & Card Metadata when opened from Vault) */}
      {isModal && !hideChrome && (
        <div
          className="pointer-events-none absolute inset-x-4 sm:inset-x-6 z-20 flex items-center justify-between"
          style={{ top: topOffset }}
        >
          <div className="pointer-events-auto flex items-center gap-2">
            <span className="glass-surface pill-round font-mono-code rounded-full border border-[var(--border-subtle)] px-3.5 py-1.5 text-[var(--type--1)] font-medium text-[var(--ink-secondary)]">
              {card.code} · {card.rarity} · {String(currentIdx + 1).padStart(2, '0')}/
              {String(deck.length).padStart(2, '0')}
            </span>
          </div>

          {onClose && (
            <button
              type="button"
              aria-label="关闭单卡精赏"
              onClick={onClose}
              className="pointer-events-auto glass-surface glass-interactive btn-tactile pill-round inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--border-default)] px-3.5 text-[var(--type--1)] font-semibold text-[var(--ink-primary)] cursor-pointer"
            >
              <IconClose size={14} />
              <span className="hidden sm:inline">关闭</span>
            </button>
          )}
        </div>
      )}

      {/* Leica-Style Optical Vernier Zoom HUD (expands with ruler during zoom; stays a tiny reset pill if zoomed) */}
      {!hideChrome && (showVernierHud || isZoomModified) && (
        <div
          onPointerEnter={() => setHudPinned(true)}
          onPointerLeave={() => {
            setHudPinned(false);
            if (hudVisible) pulseZoomHud();
          }}
          className="glass-popover pill-round anim-zoom-hud absolute left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[var(--border-default)] px-3 py-1.5"
          style={{ top: isModal ? '60px' : 'calc(var(--header-height) + 10px)' }}
        >
          <span
            className="font-mono-code rounded-full px-2 py-0.5 text-[var(--type--2)] font-semibold"
            style={{
              background: 'color-mix(in srgb, var(--stage-accent) 18%, transparent)',
              color: 'var(--stage-accent)',
            }}
          >
            {zoomZoneLabel}
          </span>

          <span className="font-mono-code min-w-[44px] text-center text-[var(--type--1)] font-semibold text-[var(--ink-primary)]">
            {zoomPercent}%
          </span>

          {/* Miniature Vernier Optical Tick Gauge (visible during active zoom / hover) */}
          {showVernierHud && (
            <>
              <div
                aria-hidden="true"
                className="relative hidden sm:flex h-4 w-[96px] items-center"
              >
                <div className="h-[2px] w-full rounded-full bg-[var(--border-default)]" />
                <span
                  className="absolute top-1/2 h-2.5 w-[1.5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--ink-muted)]"
                  style={{ left: `${(unityProgress * 100).toFixed(1)}%` }}
                />
                <span
                  className="absolute top-1/2 h-3.5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{
                    left: `${(zoomProgress * 100).toFixed(1)}%`,
                    background: 'var(--stage-accent)',
                    boxShadow: '0 0 8px color-mix(in srgb, var(--stage-accent) 70%, transparent)',
                    transition: 'left 90ms var(--ease-out)',
                  }}
                />
              </div>

              <div className="hidden md:flex items-center gap-0.5 border-l border-[var(--border-subtle)] pl-2">
                {ZOOM_PRESETS.map((preset) => {
                  const active = Math.abs(zoom - preset.value) < 0.08;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyZoomWithFeedback(preset.value)}
                      className="btn-tactile pill-round font-mono-code h-6 rounded-full px-2 text-[var(--type--2)] font-semibold cursor-pointer"
                      style={{
                        background: active ? 'var(--pill-active-bg)' : 'transparent',
                        color: active ? 'var(--pill-active-ink)' : 'var(--ink-muted)',
                      }}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {isZoomModified && (
            <button
              type="button"
              onClick={() => applyZoomWithFeedback(1.0)}
              className="btn-tactile pill-round inline-flex h-6 items-center gap-1 rounded-full border border-[var(--border-default)] bg-[var(--surface-2)] px-2.5 font-mono-code text-[var(--type--2)] font-semibold text-[var(--ink-primary)] cursor-pointer"
            >
              <IconResetView size={11} />
              <span>还原 100%</span>
            </button>
          )}
        </div>
      )}

      {/* FULL-BLEED 3D VITRINE VIEWER (poised ~58% height at 100%, unclipped cinema zoom up to 260%!) */}
      <div className="absolute inset-0 z-10">
        <ParallaxCardViewer
          card={card}
          encased={encased}
          deckSize={deck.length}
          backMode={backMode}
          flipped={flipped}
          onFlippedChange={onFlippedChange}
          foilOverride={foilOverride}
          renderMode={renderMode}
          showTypography={showTypography}
          loupeEnabled={loupeEnabled}
          framing="vitrine"
          centerOffsetY={hideChrome ? 0 : isModal ? 0.16 : 0.24}
          enableZoom
          zoom={zoom}
          minZoom={MIN_ZOOM}
          maxZoom={MAX_ZOOM}
          onZoomChange={handleViewerZoomChange}
          onPointerParallax={setBackdropParallaxX}
          studioTheme={studioTheme}
          soundEnabled={!soundMuted}
          gyroEnabled={gyroEnabled}
        />
      </div>

      {/* Left / Right Card Stepper Arrows */}
      {canStep && !hideChrome && (
        <>
          <button
            type="button"
            aria-label="上一张闪卡"
            onClick={() => stepCard(-1)}
            className="glass-surface glass-interactive btn-tactile pill-round absolute top-1/2 left-3 sm:left-6 z-20 flex h-10 w-10 sm:h-11 sm:w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-primary)] cursor-pointer"
          >
            <IconChevronLeft size={18} />
          </button>

          {!drawerOpen && (
            <button
              type="button"
              aria-label="下一张闪卡"
              onClick={() => stepCard(1)}
              className="glass-surface glass-interactive btn-tactile pill-round absolute top-1/2 right-3 sm:right-6 z-20 flex h-10 w-10 sm:h-11 sm:w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-primary)] cursor-pointer"
            >
              <IconChevronRight size={18} />
            </button>
          )}
        </>
      )}

      {/* Lower Stage Exhibition Rail: Kinetic Placard (left) + Filmstrip & Zoom/Optical Controls (center) + Counter (right) */}
      {!hideChrome && (
        <div
          className="pointer-events-none absolute inset-x-3 sm:inset-x-6 z-20 flex items-end justify-between gap-3"
          style={{ bottom: bottomTrayOffset }}
        >
          {/* Left: Quiet Museum Placard with Kinetic Sliced Serif Title (Desktop lg+) */}
          <div className="pointer-events-auto hidden lg:block min-w-0 max-w-[205px] xl:max-w-[245px]">
            <p className="font-mono-code text-[var(--type--2)] font-medium uppercase text-[var(--ink-muted)]">
              NO.{String(card.number).padStart(2, '0')} · {card.code} · {card.rarity}
            </p>
            <div className="mt-0.5 max-w-full overflow-x-clip">
              <KineticSerifTitle
                text={primaryTitle}
                as="h2"
                slices={4}
                enterAmpPx={10}
                direction={stepDir}
                className="type-display-md text-[var(--ink-primary)] whitespace-nowrap"
              />
            </div>
            {secondarySubtitle && (
              <p className="mt-0.5 truncate text-[var(--type--1)] text-[var(--ink-secondary)]">
                {secondarySubtitle}
              </p>
            )}
          </div>

          {/* Center: Single-Row Filmstrip + Precision Optical Zoom Pill + Action Pill (NEVER wraps!) */}
          <div className="pointer-events-auto mx-auto flex min-w-0 max-w-full flex-col items-center gap-1.5">
            {/* Fixed-height single-line subtle gesture cue */}
            <p className="hidden sm:block h-4 text-center text-[var(--type--2)] leading-4 text-[var(--ink-muted)] whitespace-nowrap">
              {isZoomedIn
                ? '拖拽平移细赏微距 · Shift 拖拽旋转 · 双击还原'
                : '滚轮 / 双指自由拉近拉远 · 双击聚焦 · 拖拽旋转'}
            </p>

            <div className="flex max-w-full flex-nowrap items-center justify-center gap-1.5 sm:gap-2">
              {onBackToGrid && (
                <Tooltip label="返回展墙总览" shortcut="G" side="top">
                  <button
                    type="button"
                    aria-label="返回展墙总览"
                    onClick={onBackToGrid}
                    className="glass-surface glass-interactive btn-tactile pill-round hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-primary)] cursor-pointer"
                  >
                    <IconGallery size={16} />
                  </button>
                </Tooltip>
              )}

              {deck.length > 1 && (
                <div
                  role="tablist"
                  aria-label="切换当前卡包闪卡"
                  className="glass-surface no-scrollbar squircle flex max-w-[140px] min-[480px]:max-w-[200px] sm:max-w-[260px] md:max-w-[320px] xl:max-w-[380px] items-center gap-1.5 overflow-x-auto rounded-[16px] border border-[var(--border-subtle)] p-1.5"
                >
                  {deck.map((item, idx) => {
                    const active = item.id === card.id;
                    const { primary: shortTitle } = splitCardTitle(item.title);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        title={`${String(item.number).padStart(2, '0')} · ${shortTitle}`}
                        onClick={() => {
                          if (item.id !== card.id) {
                            setStepDir(idx >= currentIdx ? 1 : -1);
                            if (!soundMuted) defaultParallaxFoley.playCardSwipe(0.42, 0.25);
                            onSelectCard(item);
                          }
                        }}
                        className="btn-tactile relative h-[42px] w-[30px] shrink-0 overflow-hidden rounded-[6px] cursor-pointer focus:outline-none"
                        style={{
                          transform: active ? 'scale(1.08) translateY(-2px)' : 'scale(0.96)',
                          opacity: active ? 1 : 0.56,
                          boxShadow: active
                            ? `0 0 0 1.5px ${item.palette.accent}, 0 6px 14px rgba(0, 0, 0, 0.35)`
                            : '0 0 0 1px var(--border-subtle)',
                          transition:
                            'transform 220ms var(--ease-out-strong), opacity 180ms var(--ease-out), box-shadow 180ms var(--ease-out)',
                        }}
                      >
                        <ProgressiveThumb
                          src={item.coverImageSrc ?? ''}
                          alt={shortTitle}
                          className="h-full w-full"
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Precision Scrubbable Optical Zoom Capsule (− | 100% | +) */}
              <div
                role="group"
                aria-label="拉近拉远光学缩放控制"
                className="glass-surface pill-round flex shrink-0 items-center gap-0.5 rounded-full border border-[var(--border-subtle)] p-1"
              >
                <Tooltip label="拉远缩小" shortcut="-" side="top">
                  <button
                    type="button"
                    aria-label="拉远缩小"
                    disabled={zoom <= MIN_ZOOM + 0.01}
                    onClick={() => applyZoomWithFeedback(zoom / 1.22)}
                    className="btn-tactile btn-tactile-ghost pill-round flex h-9 w-8 items-center justify-center rounded-full text-[var(--ink-primary)] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <IconZoomOut size={15} />
                  </button>
                </Tooltip>

                <Tooltip
                  label={isZoomModified ? '点击还原 100% · 左右拖动精调缩放' : '左右拖动精调缩放 · 点击微距'}
                  shortcut="0"
                  side="top"
                >
                  <button
                    type="button"
                    aria-label={`当前缩放 ${zoomPercent}%，左右拖动可连续缩放，点击还原`}
                    onPointerDown={handleScrubDown}
                    onPointerMove={handleScrubMove}
                    onPointerUp={handleScrubUp}
                    onPointerCancel={handleScrubUp}
                    className="btn-tactile btn-tactile-ghost pill-round relative flex h-9 min-w-[56px] flex-col items-center justify-center rounded-full px-2 cursor-ew-resize select-none"
                    style={{
                      background: isZoomModified ? 'var(--surface-active)' : 'transparent',
                      color: isZoomModified ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                    }}
                  >
                    <span className="font-mono-code text-[var(--type--1)] font-semibold leading-none">
                      {zoomPercent}%
                    </span>
                    {/* Micro lens-ring progress bar beneath percentage */}
                    <span
                      aria-hidden="true"
                      className="relative mt-1 h-[2px] w-8 overflow-hidden rounded-full bg-[var(--border-default)]"
                    >
                      <span
                        className="absolute inset-y-0 left-0 rounded-full"
                        style={{
                          width: `${(zoomProgress * 100).toFixed(1)}%`,
                          background: isZoomModified ? 'var(--stage-accent)' : 'var(--ink-muted)',
                        }}
                      />
                    </span>
                  </button>
                </Tooltip>

                <Tooltip label="拉近放大" shortcut="+" side="top">
                  <button
                    type="button"
                    aria-label="拉近放大"
                    disabled={zoom >= MAX_ZOOM - 0.01}
                    onClick={() => applyZoomWithFeedback(zoom * 1.22)}
                    className="btn-tactile btn-tactile-ghost pill-round flex h-9 w-8 items-center justify-center rounded-full text-[var(--ink-primary)] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <IconZoomIn size={15} />
                  </button>
                </Tooltip>
              </div>

              {/* Quick Optical Action Pill */}
              <div className="glass-surface pill-round flex shrink-0 items-center gap-0.5 rounded-full border border-[var(--border-subtle)] p-1">
                <Tooltip label={flipped ? '翻回正面' : '翻转 180°'} shortcut="F" side="top">
                  <button
                    type="button"
                    aria-label={flipped ? '翻回正面' : '翻转 180°'}
                    aria-pressed={flipped}
                    onClick={() => {
                      onFlippedChange(!flipped);
                      if (!soundMuted) defaultParallaxFoley.playInspectPop();
                    }}
                    className="btn-tactile btn-tactile-ghost pill-round flex h-9 w-9 items-center justify-center rounded-full cursor-pointer"
                    style={{
                      background: flipped ? 'var(--pill-active-bg)' : 'transparent',
                      color: flipped ? 'var(--pill-active-ink)' : 'var(--ink-primary)',
                    }}
                  >
                    <IconFlip size={16} />
                  </button>
                </Tooltip>

                <Tooltip label="2.38× 鉴定放大镜" shortcut="L" side="top">
                  <button
                    type="button"
                    aria-label="2.38× 鉴定放大镜"
                    aria-pressed={loupeEnabled}
                    onClick={() => {
                      onLoupeChange(!loupeEnabled);
                      if (!soundMuted) defaultParallaxFoley.playInspectPop();
                    }}
                    className="btn-tactile btn-tactile-ghost pill-round flex h-9 w-9 items-center justify-center rounded-full cursor-pointer"
                    style={{
                      background: loupeEnabled ? 'var(--pill-active-bg)' : 'transparent',
                      color: loupeEnabled ? 'var(--pill-active-ink)' : 'var(--ink-primary)',
                    }}
                  >
                    <IconLoupe size={16} />
                  </button>
                </Tooltip>

                <Tooltip label={encased ? '取出评级壳' : '装入 GEM MT 10 评级壳'} side="top">
                  <button
                    type="button"
                    aria-label="切换评级壳"
                    aria-pressed={encased}
                    onClick={() => {
                      onEncasedChange(!encased);
                      if (!soundMuted) defaultParallaxFoley.playSlabLock();
                    }}
                    className="btn-tactile btn-tactile-ghost pill-round hidden min-[380px]:flex h-9 w-9 items-center justify-center rounded-full cursor-pointer"
                    style={{
                      background: encased ? 'var(--pill-active-bg)' : 'transparent',
                      color: encased ? 'var(--pill-active-ink)' : 'var(--ink-primary)',
                    }}
                  >
                    <IconSlab size={16} />
                  </button>
                </Tooltip>

                <Tooltip label="实时镀膜与参数面板" side="top">
                  <button
                    type="button"
                    aria-label="打开镀膜与参数面板"
                    aria-expanded={drawerOpen}
                    onClick={() => setDrawerOpen((v) => !v)}
                    className="btn-tactile btn-tactile-ghost pill-round inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[var(--type--1)] font-semibold cursor-pointer"
                    style={{
                      background: drawerOpen ? 'var(--pill-active-bg)' : 'transparent',
                      color: drawerOpen ? 'var(--pill-active-ink)' : 'var(--ink-primary)',
                    }}
                  >
                    <IconSliders size={15} />
                    <span className="hidden sm:inline">工艺</span>
                  </button>
                </Tooltip>
              </div>
            </div>
          </div>

          {/* Right Deck Position Counter (Desktop lg+) */}
          <div className="hidden lg:block w-[68px] shrink-0 text-right font-mono-code text-[var(--type--1)] text-[var(--ink-muted)]">
            {String(currentIdx + 1).padStart(2, '0')} / {String(deck.length).padStart(2, '0')}
          </div>
        </div>
      )}

      {/* Collapsible Floating Craft Inspector Drawer */}
      {drawerOpen && !hideChrome && (
        <aside
          aria-label="镀膜与参数控制面板"
          className="glass-popover squircle anim-panel-in fixed right-3 sm:right-5 z-30 flex max-h-[min(70dvh,560px)] w-[calc(100vw-24px)] max-w-[336px] flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-default)]"
          style={{
            bottom: `calc(${bottomTrayOffset} + 72px)`,
            transformOrigin: 'bottom right',
          }}
        >
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
            <div className="min-w-0">
              <p className="font-mono-code text-[var(--type--2)] font-medium uppercase text-[var(--ink-muted)]">
                {card.code} · {card.rarity} · {card.series}
              </p>
              <h3 className="type-display-md mt-0.5 truncate text-[var(--ink-primary)]">
                {primaryTitle}
              </h3>
            </div>
            <button
              type="button"
              aria-label="收起工艺面板"
              onClick={() => setDrawerOpen(false)}
              className="btn-tactile btn-tactile-ghost flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--ink-secondary)] cursor-pointer"
            >
              <IconClose size={14} />
            </button>
          </div>

          <div className="vault-scroll flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--type--1)] font-medium text-[var(--ink-secondary)]">
                  观赏面
                </span>
                <SegmentedControl<CardFaceView>
                  ariaLabel="切换卡牌观赏面"
                  value={faceValue}
                  onChange={handleFaceChange}
                  options={[
                    { value: 'front', label: '正面' },
                    { value: 'collector-back', label: '典藏背' },
                    { value: 'closeup', label: '特写背' },
                  ]}
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--type--1)] font-medium text-[var(--ink-secondary)]">
                  渲染对比
                </span>
                <SegmentedControl<CardRenderMode>
                  ariaLabel="切换 3D 与 2D 对比"
                  value={renderMode}
                  onChange={onRenderModeChange}
                  options={[
                    { value: '3d', label: '3D 景箱' },
                    { value: '2d', label: '2D 平面' },
                  ]}
                />
              </div>

              {/* Optical Focal Presets inside Craft Drawer */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--type--1)] font-medium text-[var(--ink-secondary)]">
                  取景焦距
                </span>
                <div className="flex items-center gap-1">
                  {ZOOM_PRESETS.map((preset) => {
                    const active = Math.abs(zoom - preset.value) < 0.08;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => applyZoomWithFeedback(preset.value)}
                        className="btn-tactile pill-round font-mono-code h-7 rounded-full border px-2 text-[var(--type--2)] font-semibold cursor-pointer"
                        style={{
                          background: active ? 'var(--pill-active-bg)' : 'var(--surface-2)',
                          color: active ? 'var(--pill-active-ink)' : 'var(--ink-secondary)',
                          borderColor: active ? 'transparent' : 'var(--border-subtle)',
                        }}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-0.5 border-t border-[var(--border-subtle)] pt-2.5">
              <ToggleSwitch
                checked={encased}
                onChange={(v) => {
                  onEncasedChange(v);
                  if (!soundMuted) defaultParallaxFoley.playSlabLock();
                }}
                label="GEM MT 10 评级壳"
                icon={<IconSlab size={15} />}
              />
              <ToggleSwitch
                checked={loupeEnabled}
                onChange={(v) => {
                  onLoupeChange(v);
                  if (!soundMuted) defaultParallaxFoley.playInspectPop();
                }}
                label="2.38× 鉴定放大镜"
                shortcut="L"
                icon={<IconLoupe size={15} />}
              />
              <ToggleSwitch
                checked={showTypography}
                onChange={onTypographyChange}
                label="玻璃表层铭文"
                shortcut="X"
                icon={<IconTypography size={15} />}
              />
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[var(--type--1)] font-medium text-[var(--ink-secondary)]">
                  实时镀膜工艺
                </span>
                <span className="text-[var(--type--1)] text-[var(--ink-muted)]">
                  {foilOverride
                    ? FOIL_CRAFT_OPTIONS.find((f) => f.id === foilOverride)?.label
                    : '原卡预设'}
                </span>
              </div>

              <div
                role="radiogroup"
                aria-label="选择实时镀膜工艺"
                className="grid grid-cols-2 gap-1.5"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={foilOverride === null}
                  onClick={() => onFoilChange(null)}
                  className="btn-tactile squircle flex h-8 items-center justify-between rounded-[var(--radius-sm)] border px-2.5 text-left text-[var(--type--1)] font-medium cursor-pointer"
                  style={{
                    background: foilOverride === null ? 'var(--pill-active-bg)' : 'var(--surface-2)',
                    color: foilOverride === null ? 'var(--pill-active-ink)' : 'var(--ink-secondary)',
                    borderColor: foilOverride === null ? 'transparent' : 'var(--border-subtle)',
                  }}
                >
                  <span>原卡工艺</span>
                  {foilOverride === null && (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ background: 'var(--stage-accent)' }}
                    />
                  )}
                </button>
                {FOIL_CRAFT_OPTIONS.map((opt) => {
                  const active = foilOverride === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      title={opt.en}
                      onClick={() => {
                        onFoilChange(opt.id);
                        if (!soundMuted) defaultParallaxFoley.playInspectPop();
                      }}
                      className="btn-tactile squircle flex h-8 items-center justify-between rounded-[var(--radius-sm)] border px-2.5 text-left text-[var(--type--1)] font-medium cursor-pointer"
                      style={{
                        background: active ? 'var(--pill-active-bg)' : 'var(--surface-2)',
                        color: active ? 'var(--pill-active-ink)' : 'var(--ink-secondary)',
                        borderColor: active ? 'transparent' : 'var(--border-subtle)',
                      }}
                    >
                      <span className="truncate">{opt.label}</span>
                      {active && (
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: 'var(--stage-accent)' }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
};
