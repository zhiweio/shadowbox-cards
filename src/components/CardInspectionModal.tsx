/**
 * 3D Card Inspection Room (Swiss Watchmaker / Private Vitrine Viewing Chamber)
 * - Unobstructed 3D WebGL stage + architectural right inspection rail (desktop) / compact tray (mobile)
 * - Fixed header & deck-stepper footer, scrollable middle body (Kubai 026)
 * - Proper switches, segmented controls, and hairline foil craft matrix (Kubai 020)
 * - Full keyboard control: ←/→ step cards, L loupe, F flip, 2 3D/2D, X typography, Esc close
 */

import React, { useEffect } from 'react';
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
  IconLoupe,
  IconSlab,
  IconTypography,
} from './Icons';
import { SegmentedControl } from './SegmentedControl';
import { ToggleSwitch } from './ToggleSwitch';

type CardFaceView = 'front' | 'collector-back' | 'closeup';

interface CardInspectionModalProps {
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
  onEncasedChange: (v: boolean) => void;
  onFlippedChange: (v: boolean) => void;
  onLoupeChange: (v: boolean) => void;
  onFoilChange: (v: CardFoilFinish | null) => void;
  onBackModeChange: (v: 'collector-back' | 'closeup') => void;
  onRenderModeChange: (v: CardRenderMode) => void;
  onTypographyChange: (v: boolean) => void;
  onSelectCard: (card: ParallaxCardItem) => void;
  onClose: () => void;
}

export const CardInspectionModal: React.FC<CardInspectionModalProps> = ({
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
  onEncasedChange,
  onFlippedChange,
  onLoupeChange,
  onFoilChange,
  onBackModeChange,
  onRenderModeChange,
  onTypographyChange,
  onSelectCard,
  onClose,
}) => {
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
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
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
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [currentIdx, deck, flipped, onClose, onFlippedChange, soundMuted]);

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
  const secondaryEn = card.title.split('·')[1]?.trim() || '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`检视 ${primaryTitle}`}
      className="anim-scrim-in fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      style={{ background: 'var(--scrim-bg)' }}
      onClick={onClose}
    >
      <div
        className="glass-popover squircle anim-panel-in flex max-h-[calc(100dvh-24px)] w-full max-w-[1080px] flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--border-default)] lg:h-[min(86dvh,760px)] lg:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: Unobstructed 3D Optical Viewing Chamber */}
        <div
          className="relative flex h-[48dvh] min-h-[290px] w-full flex-col lg:h-full lg:flex-1"
          style={{
            background: `radial-gradient(66% 62% at 50% 48%, color-mix(in srgb, ${card.palette.accent} 13%, var(--bg-stage-glow)) 0%, var(--bg-page) 100%)`,
          }}
        >
          {/* Mobile Close Button (keeps 3D viewing chamber unobstructed on desktop) */}
          <button
            type="button"
            aria-label="关闭检视室"
            onClick={onClose}
            className="glass-surface btn-tactile pill-round absolute top-3.5 right-3.5 z-10 flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-primary)] cursor-pointer lg:hidden"
          >
            <IconClose size={14} />
          </button>

          <div className="h-full w-full">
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
              studioTheme={studioTheme}
              soundEnabled={!soundMuted}
              gyroEnabled={gyroEnabled}
            />
          </div>

          <p className="pointer-events-none absolute inset-x-0 bottom-3 hidden text-center text-[12px] text-[var(--ink-muted)] lg:block">
            拖拽旋转 3D 角度 · 单击翻转 · L 放大镜 · 左右方向键切换卡牌
          </p>
        </div>

        {/* Right: Architectural Inspection Control Rail */}
        <aside className="flex max-h-[44dvh] w-full flex-col border-t border-[var(--border-subtle)] bg-[var(--surface-solid)] lg:max-h-none lg:w-[336px] lg:shrink-0 lg:border-t-0 lg:border-l">
          {/* Fixed Header */}
          <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
            <div className="min-w-0">
              <p className="text-[11.5px] font-medium text-[var(--ink-muted)] num-tabular">
                {card.code} · {card.rarity} · {card.series}
              </p>
              <h2 className="font-editorial mt-0.5 truncate text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[var(--ink-primary)]">
                {primaryTitle}
              </h2>
              {(secondaryEn || card.subtitle) && (
                <p className="mt-1 line-clamp-2 text-[12.5px] text-[var(--ink-secondary)]">
                  {card.subtitle || secondaryEn}
                </p>
              )}
            </div>

            <button
              type="button"
              aria-label="关闭检视室"
              onClick={onClose}
              className="btn-tactile btn-tactile-ghost hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--ink-secondary)] cursor-pointer lg:flex"
            >
              <IconClose size={15} />
            </button>
          </div>

          {/* Scrollable Inspection Settings */}
          <div className="vault-scroll flex-1 space-y-5 overflow-y-auto px-5 py-4">
            {/* Face & Render Mode Segmented Controls */}
            <div className="space-y-3">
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
                  渲染方式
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

            {/* Instant Optical Switches */}
            <div className="space-y-0.5 border-t border-[var(--border-subtle)] pt-3">
              <ToggleSwitch
                checked={encased}
                onChange={(v) => {
                  onEncasedChange(v);
                  if (!soundMuted) defaultParallaxFoley.playSlabLock();
                }}
                label="GEM MT 10 评级壳"
                icon={<IconSlab size={14} />}
              />
              <ToggleSwitch
                checked={loupeEnabled}
                onChange={(v) => {
                  onLoupeChange(v);
                  if (!soundMuted) defaultParallaxFoley.playInspectPop();
                }}
                label="2.38× 鉴定放大镜"
                shortcut="L"
                icon={<IconLoupe size={14} />}
              />
              <ToggleSwitch
                checked={showTypography}
                onChange={onTypographyChange}
                label="玻璃表层铭文"
                shortcut="X"
                icon={<IconTypography size={14} />}
              />
            </div>

            {/* Real-time Foil Craft Swatch Matrix */}
            <div className="border-t border-[var(--border-subtle)] pt-4">
              <div className="mb-2.5 flex items-center justify-between">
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
                  className="btn-tactile squircle h-8 rounded-[var(--radius-sm)] border px-2.5 text-left text-[12px] font-medium cursor-pointer"
                  style={{
                    background: foilOverride === null ? 'var(--pill-active-bg)' : 'var(--surface-2)',
                    color: foilOverride === null ? 'var(--pill-active-ink)' : 'var(--ink-secondary)',
                    borderColor: foilOverride === null ? 'transparent' : 'var(--border-subtle)',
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

          {/* Fixed Deck Stepper Footer */}
          {canStep && (
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-4 py-3">
              <button
                type="button"
                onClick={() => stepCard(-1)}
                className="btn-tactile btn-tactile-ghost pill-round inline-flex h-8 items-center gap-1 rounded-full px-3 text-[12.5px] font-medium text-[var(--ink-primary)] cursor-pointer"
              >
                <IconChevronLeft size={14} />
                <span>上一张</span>
              </button>

              <span className="text-[12px] font-medium text-[var(--ink-muted)] num-tabular">
                {String(currentIdx + 1).padStart(2, '0')} / {String(deck.length).padStart(2, '0')}
              </span>

              <button
                type="button"
                onClick={() => stepCard(1)}
                className="btn-tactile btn-tactile-ghost pill-round inline-flex h-8 items-center gap-1 rounded-full px-3 text-[12.5px] font-medium text-[var(--ink-primary)] cursor-pointer"
              >
                <span>下一张</span>
                <IconChevronRight size={14} />
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
