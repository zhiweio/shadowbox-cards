/**
 * Full-Viewport Single-Card 3D Exhibition Stage (`SingleCardStage`)
 * Powers both:
 * - `/?view=cards` Spotlight Mode (`单卡精赏`)
 * - Full-screen 3D Inspection Modal when opened from Vault Archive
 *
 * Design principles:
 * - Zero permanent sidebar: the 5-plane 3D card fills ~85-90% of available stage height.
 * - Sleek bottom thumbnail filmstrip + side arrows + keyboard ←/→ let collectors glide through cards.
 * - On-demand floating liquid-glass Craft Drawer (`工艺`) reveals 9 foil crafts, slab, loupe & 3D/2D controls.
 */

import React, { useEffect, useState } from 'react';
import {
  FOIL_CRAFT_OPTIONS,
  ParallaxCardViewer,
  defaultParallaxFoley,
  type CardFoilFinish,
  type CardRenderMode,
  type ParallaxCardItem,
  type StudioThemeMode,
} from '@/lib/parallax-cards';
import {
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconFlip,
  IconGallery,
  IconLoupe,
  IconSlab,
  IconSliders,
  IconTypography,
} from './Icons';
import { ProgressiveThumb } from './ProgressiveThumb';
import { SegmentedControl } from './SegmentedControl';
import { ToggleSwitch } from './ToggleSwitch';
import { Tooltip } from './Tooltip';

type CardFaceView = 'front' | 'collector-back' | 'closeup';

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
  /** Optional return-to-grid or close callback */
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

  const currentIdx = Math.max(
    0,
    deck.findIndex((c) => c.id === card.id),
  );
  const canStep = deck.length > 1;

  const stepCard = (delta: -1 | 1) => {
    if (!canStep) return;
    const next = deck[(currentIdx + delta + deck.length) % deck.length];
    if (next) {
      if (!soundMuted) defaultParallaxFoley.playCardSwipe(0.45, delta * 0.35);
      onSelectCard(next);
    }
  };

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
    currentIdx,
    deck,
    drawerOpen,
    flipped,
    loupeEnabled,
    onBackToGrid,
    onClose,
    onFlippedChange,
    onLoupeChange,
    presentation,
    soundMuted,
  ]);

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

  const primaryTitle = card.title.split('·')[0]?.trim() || card.title;
  const secondarySubtitle = card.subtitle || card.title.split('·')[1]?.trim() || '';
  const isModal = presentation === 'modal';

  const topOffset = isModal ? '14px' : 'calc(var(--header-height) + 4px)';
  const bottomTrayOffset = isModal ? '18px' : 'calc(var(--dock-clearance) + 4px)';

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden"
      style={{
        background:
          studioTheme === 'obsidian'
            ? `radial-gradient(64% 66% at 50% 45%, color-mix(in srgb, ${card.palette.accent} 13%, var(--bg-stage-glow)) 0%, var(--bg-page) 74%)`
            : `radial-gradient(68% 66% at 50% 44%, #ffffff 0%, var(--bg-page) 100%)`,
      }}
    >
      {/* Modal Top Bar (Close & Card Metadata when opened from Vault) */}
      {isModal && !hideChrome && (
        <div
          className="pointer-events-none absolute inset-x-4 sm:inset-x-6 z-20 flex items-center justify-between"
          style={{ top: topOffset }}
        >
          <div className="pointer-events-auto flex items-center gap-2.5">
            <span className="glass-surface pill-round rounded-full border border-[var(--border-subtle)] px-3.5 py-1.5 text-[12px] font-medium text-[var(--ink-secondary)] num-tabular">
              {card.code} · {card.rarity} · {String(currentIdx + 1).padStart(2, '0')}/
              {String(deck.length).padStart(2, '0')}
            </span>
          </div>

          {onClose && (
            <button
              type="button"
              aria-label="关闭单卡精赏"
              onClick={onClose}
              className="pointer-events-auto glass-surface glass-interactive btn-tactile pill-round inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--border-default)] px-3.5 text-[12.5px] font-semibold text-[var(--ink-primary)] cursor-pointer"
            >
              <IconClose size={14} />
              <span className="hidden sm:inline">关闭</span>
            </button>
          )}
        </div>
      )}

      {/* MASSIVE FULL-VIEWPORT 3D CARD VIEWER (Zero permanent sidebar!) */}
      <div
        className="relative flex w-full flex-1 items-center justify-center"
        style={{
          paddingTop: hideChrome ? '12px' : isModal ? '48px' : 'calc(var(--header-height) + 4px)',
          paddingBottom: hideChrome
            ? '12px'
            : isModal
              ? '108px'
              : 'calc(var(--dock-clearance) + 88px)',
          paddingRight: drawerOpen ? undefined : undefined,
        }}
      >
        <div
          className="h-full w-full"
          style={{
            maxWidth: '100%',
            transition: 'transform 300ms var(--ease-out-strong)',
          }}
        >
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
            framing="cinema"
            studioTheme={studioTheme}
            soundEnabled={!soundMuted}
            gyroEnabled={gyroEnabled}
          />
        </div>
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

      {/* Lower Stage Exhibition Rail: Card Title (left) + Cover Filmstrip (center) + Quick Controls (right) */}
      {!hideChrome && (
        <div
          className="pointer-events-none absolute inset-x-3 sm:inset-x-6 z-20 flex items-end justify-between gap-3"
          style={{ bottom: bottomTrayOffset }}
        >
          {/* Left: Quiet Museum Placard (Desktop lg+) */}
          <div className="hidden lg:block min-w-0 max-w-[260px]">
            <p className="text-[11.5px] font-medium text-[var(--ink-muted)] num-tabular">
              NO.{String(card.number).padStart(2, '0')} · {card.code} · {card.rarity}
            </p>
            <h2 className="font-editorial truncate text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[var(--ink-primary)]">
              {primaryTitle}
            </h2>
            {secondarySubtitle && (
              <p className="mt-0.5 truncate text-[12px] text-[var(--ink-secondary)]">
                {secondarySubtitle}
              </p>
            )}
          </div>

          {/* Center: Clickable Miniature Cover Filmstrip */}
          <div className="pointer-events-auto mx-auto flex max-w-full items-center gap-2">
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
                className="glass-surface no-scrollbar squircle flex max-w-[calc(100vw-160px)] sm:max-w-[440px] items-center gap-1.5 overflow-x-auto rounded-[16px] border border-[var(--border-subtle)] p-1.5"
              >
                {deck.map((item) => {
                  const active = item.id === card.id;
                  const shortTitle = item.title.split('·')[0]?.trim() || item.title;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      title={`${String(item.number).padStart(2, '0')} · ${shortTitle}`}
                      onClick={() => {
                        if (item.id !== card.id) {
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

            {/* Quick Optical Action Pill (always reachable right beside filmstrip on mobile & desktop) */}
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
                  className="btn-tactile btn-tactile-ghost pill-round inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold cursor-pointer"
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

          {/* Right Spacer on Desktop lg+ to keep filmstrip visually balanced */}
          <div className="hidden lg:block w-[140px] shrink-0 text-right text-[12px] text-[var(--ink-muted)] num-tabular">
            {String(currentIdx + 1).padStart(2, '0')} / {String(deck.length).padStart(2, '0')}
          </div>
        </div>
      )}

      {/* Collapsible Floating Craft Inspector Drawer (Closed by default -> 100% pure giant artwork!) */}
      {drawerOpen && !hideChrome && (
        <aside
          aria-label="镀膜与参数控制面板"
          className="glass-popover squircle anim-panel-in fixed right-3 sm:right-5 z-30 flex max-h-[min(70dvh,560px)] w-[calc(100vw-24px)] max-w-[336px] flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-default)]"
          style={{
            bottom: `calc(${bottomTrayOffset} + 66px)`,
            transformOrigin: 'bottom right',
          }}
        >
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
            <div className="min-w-0">
              <p className="text-[11.5px] font-medium text-[var(--ink-muted)] num-tabular">
                {card.code} · {card.rarity} · {card.series}
              </p>
              <h3 className="font-editorial mt-0.5 truncate text-[19px] font-semibold text-[var(--ink-primary)]">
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
                <span className="text-[12.5px] font-medium text-[var(--ink-secondary)]">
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
                <span className="text-[12.5px] font-medium text-[var(--ink-secondary)]">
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
                <span className="text-[12.5px] font-medium text-[var(--ink-secondary)]">
                  实时镀膜工艺
                </span>
                <span className="text-[11.5px] text-[var(--ink-muted)]">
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
                  className="btn-tactile squircle flex h-8 items-center justify-between rounded-[var(--radius-sm)] border px-2.5 text-left text-[12px] font-medium cursor-pointer"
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
                      className="btn-tactile squircle flex h-8 items-center justify-between rounded-[var(--radius-sm)] border px-2.5 text-left text-[12px] font-medium cursor-pointer"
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
