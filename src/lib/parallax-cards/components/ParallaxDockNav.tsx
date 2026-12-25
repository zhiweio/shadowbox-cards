/**
 * @parallax-cards/ui — Floating Museum Pill Dock (`ParallaxDockNav`)
 * - Safari-safe `.dock-plate` (`::before` liquid glass plate so iOS bottom bar stays clean — Kubai 023)
 * - Continuous sliding active pill indicator (Kubai 015 + 011)
 * - Trigger-anchored `transform-origin: bottom right` Studio Popover (Kubai Note: Popover origin + 027)
 * - True `role="switch"` toggles & zero decorative emojis (/unslop + Kubai 020)
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  DockIconGallery,
  DockIconMore,
  DockIconPack,
  DockIconPlay,
  DockIconStop,
  DockIconVault,
  IconCompass,
  IconEyeOff,
  IconGallery,
  IconMoon,
  IconSliders,
  IconSun,
  IconTypography,
  IconVolumeOff,
  IconVolumeOn,
} from '../../../components/Icons';
import { ToggleSwitch } from '../../../components/ToggleSwitch';
import type { CardRenderMode, StudioThemeMode } from '../types';

export type ParallaxDockTab = 'cards' | 'pack' | 'vault' | 'library';

export interface ParallaxDockPackOption {
  id: string;
  label: string;
  subtitle?: string;
}

export interface ParallaxDockNavProps {
  activeTab: ParallaxDockTab;
  onTabChange: (tab: ParallaxDockTab) => void;
  cardCount?: number;
  packCount?: number;
  /** Show Play button (visible in Pack view) */
  showPlay?: boolean;
  demoRunning?: boolean;
  onToggleDemo?: () => void;
  /** Optional legacy pack options prop retained for API compatibility */
  packOptions?: ParallaxDockPackOption[];
  activePackId?: string;
  onPackChange?: (packId: string) => void;
  /** Open scalable Command Pack Switcher */
  onOpenPackPalette?: () => void;
  /** Studio Theme ('gallery' | 'obsidian') */
  studioTheme?: StudioThemeMode;
  onToggleStudioTheme?: () => void;
  /** Card Render Mode ('3d' | '2d') */
  renderMode?: CardRenderMode;
  onToggleRenderMode?: () => void;
  /** Zero-parallax glass surface typography toggle (X) */
  showTypography?: boolean;
  onToggleTypography?: () => void;
  /** Clean Recording Mode (hides UI chrome) */
  hideChrome?: boolean;
  onToggleHideChrome?: () => void;
  /** Sound & Gyro options */
  soundMuted?: boolean;
  onToggleSound?: () => void;
  gyroEnabled?: boolean;
  gyroSupported?: boolean;
  onToggleGyro?: () => void;
  onExitToStudio?: () => void;
}

const PRIMARY_TABS: ReadonlyArray<{ id: 'cards' | 'pack' | 'vault'; label: string }> = [
  { id: 'cards', label: '展柜' },
  { id: 'pack', label: '拆包' },
  { id: 'vault', label: '图鉴' },
];

export const ParallaxDockNav: React.FC<ParallaxDockNavProps> = ({
  activeTab,
  onTabChange,
  cardCount = 7,
  packCount = 10,
  showPlay = false,
  demoRunning = false,
  onToggleDemo,
  studioTheme = 'obsidian',
  onToggleStudioTheme,
  renderMode = '3d',
  onToggleRenderMode,
  showTypography = true,
  onToggleTypography,
  hideChrome = false,
  onToggleHideChrome,
  soundMuted = false,
  onToggleSound,
  gyroEnabled = false,
  gyroSupported = false,
  onToggleGyro,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const tabGroupRef = useRef<HTMLDivElement | null>(null);
  const tabBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number; visible: boolean }>({
    left: 0,
    width: 0,
    visible: false,
  });

  const isDark = studioTheme === 'obsidian';

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, [menuOpen]);

  // Measure active primary tab for smooth continuous indicator glide
  useLayoutEffect(() => {
    const sync = () => {
      const group = tabGroupRef.current;
      const activeEl = tabBtnRefs.current[activeTab];
      if (!group || !activeEl) {
        setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      const gRect = group.getBoundingClientRect();
      const eRect = activeEl.getBoundingClientRect();
      setIndicator({
        left: eRect.left - gRect.left,
        width: eRect.width,
        visible: true,
      });
    };
    sync();
    const ro = new ResizeObserver(sync);
    if (tabGroupRef.current) ro.observe(tabGroupRef.current);
    return () => ro.disconnect();
  }, [activeTab, cardCount, packCount, hideChrome]);

  if (hideChrome) {
    return onToggleHideChrome ? (
      <button
        type="button"
        onClick={onToggleHideChrome}
        className="glass-surface btn-tactile pill-round fixed right-4 bottom-4 z-40 rounded-full border border-[var(--border-default)] px-3.5 py-2 text-[var(--type--1)] font-medium text-[var(--ink-primary)] opacity-65 hover:opacity-100 cursor-pointer"
      >
        恢复界面 (H)
      </button>
    ) : null;
  }

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex items-center justify-center px-3"
      style={{
        height: 'var(--dock-clearance)',
        paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 12px)',
      }}
    >
      <nav
        aria-label="主导航"
        className="dock-plate pill-round pointer-events-auto inline-flex items-center gap-1 rounded-full p-1"
      >
        {/* Primary 3-space sliding capsule tabs */}
        <div ref={tabGroupRef} className="relative flex items-center gap-0.5">
          {indicator.visible && indicator.width > 0 && (
            <span
              aria-hidden="true"
              className="pill-round pointer-events-none absolute top-0 bottom-0 rounded-full"
              style={{
                left: `${indicator.left}px`,
                width: `${indicator.width}px`,
                background: 'var(--pill-active-bg)',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.16)',
                transition:
                  'left 280ms var(--ease-out-strong), width 280ms var(--ease-out-strong), background-color 180ms var(--ease-out)',
              }}
            />
          )}

          {PRIMARY_TABS.map((tab) => {
            const active = activeTab === tab.id;
            const duoCls = active ? 'kubai-duotone-active' : undefined;
            const icon =
              tab.id === 'cards' ? (
                <DockIconGallery size={16} className={duoCls} />
              ) : tab.id === 'pack' ? (
                <DockIconPack size={16} className={duoCls} />
              ) : (
                <DockIconVault size={16} className={duoCls} />
              );
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabBtnRefs.current[tab.id] = el;
                }}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onTabChange(tab.id)}
                className="btn-tactile pill-round relative z-10 inline-flex h-[42px] items-center gap-1.5 rounded-full px-4 text-[var(--type-0)] font-semibold tracking-[var(--tracking-ui)] cursor-pointer"
                style={{
                  color: active ? 'var(--pill-active-ink)' : 'var(--ink-primary)',
                }}
              >
                {icon}
                <span>{tab.label}</span>
                {tab.id === 'cards' && (
                  <span
                    className="font-mono-code hidden sm:inline text-[var(--type--2)] font-medium"
                    style={{ opacity: active ? 0.68 : 0.5 }}
                  >
                    {cardCount}
                  </span>
                )}
                {tab.id === 'vault' && (
                  <span
                    className="font-mono-code hidden sm:inline text-[var(--type--2)] font-medium"
                    style={{ opacity: active ? 0.68 : 0.5 }}
                  >
                    {packCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Contextual Auto-Demo Play/Stop (visible in Unpack mode) */}
        {showPlay && onToggleDemo && (
          <>
            <span
              aria-hidden="true"
              className="mx-0.5 h-5 w-px bg-[var(--border-subtle)]"
            />
            <button
              type="button"
              onClick={onToggleDemo}
              aria-pressed={demoRunning}
              className="btn-tactile btn-tactile-ghost pill-round inline-flex h-[42px] items-center gap-1.5 rounded-full px-3.5 text-[var(--type-0)] font-semibold cursor-pointer"
              style={{
                background: demoRunning
                  ? 'color-mix(in srgb, var(--stage-accent) 16%, transparent)'
                  : 'transparent',
                color: demoRunning ? 'var(--stage-accent)' : 'var(--ink-primary)',
              }}
            >
              <span style={{ color: 'var(--stage-accent)' }}>
                {demoRunning ? <DockIconStop size={14} /> : <DockIconPlay size={14} />}
              </span>
              <span>{demoRunning ? '停止' : '演示'}</span>
            </button>
          </>
        )}

        {/* Right Options Popover Menu (origin anchored to bottom-right trigger) */}
        <span
          aria-hidden="true"
          className="mx-0.5 h-5 w-px bg-[var(--border-subtle)]"
        />

        <div ref={popoverRef} className="relative">
          <button
            type="button"
            aria-label="展厅设置与工具"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => setMenuOpen((o) => !o)}
            className="btn-tactile btn-tactile-ghost pill-round inline-flex h-[42px] w-[42px] items-center justify-center rounded-full cursor-pointer"
            style={{
              background:
                activeTab === 'library'
                  ? 'var(--pill-active-bg)'
                  : menuOpen
                    ? 'var(--surface-active)'
                    : 'transparent',
              color: activeTab === 'library' ? 'var(--pill-active-ink)' : 'var(--ink-primary)',
            }}
          >
            <DockIconMore
              size={17}
              className={activeTab === 'library' ? 'kubai-duotone-active' : undefined}
            />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="glass-popover squircle anim-popover-up absolute right-0 bottom-[calc(100%+12px)] max-h-[min(70dvh,460px)] w-[276px] overflow-y-auto rounded-[var(--radius-xl)] border border-[var(--border-default)] p-2"
              style={{ transformOrigin: 'bottom right' }}
            >
              <div className="space-y-0.5">
                {onToggleStudioTheme && (
                  <ToggleSwitch
                    checked={isDark}
                    onChange={onToggleStudioTheme}
                    label="暗夜展柜模式"
                    shortcut="T"
                    icon={isDark ? <IconMoon size={14} /> : <IconSun size={14} />}
                  />
                )}

                {onToggleRenderMode && (
                  <ToggleSwitch
                    checked={renderMode === '3d'}
                    onChange={onToggleRenderMode}
                    label="5 平面立体景箱"
                    shortcut="2"
                    icon={<IconGallery size={14} />}
                  />
                )}

                {onToggleTypography && (
                  <ToggleSwitch
                    checked={showTypography}
                    onChange={onToggleTypography}
                    label="玻璃表层铭文"
                    shortcut="X"
                    icon={<IconTypography size={14} />}
                  />
                )}

                {onToggleSound && (
                  <ToggleSwitch
                    checked={!soundMuted}
                    onChange={onToggleSound}
                    label="拟物声效"
                    shortcut="M"
                    icon={soundMuted ? <IconVolumeOff size={14} /> : <IconVolumeOn size={14} />}
                  />
                )}

                {gyroSupported && onToggleGyro && (
                  <ToggleSwitch
                    checked={gyroEnabled}
                    onChange={onToggleGyro}
                    label="陀螺仪视差"
                    icon={<IconCompass size={14} />}
                  />
                )}
              </div>

              <div className="my-1.5 h-px bg-[var(--border-subtle)]" />

              <div className="space-y-0.5">
                {onToggleHideChrome && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onToggleHideChrome();
                    }}
                    className="btn-tactile btn-tactile-ghost squircle flex w-full items-center justify-between rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[var(--type-0)] font-medium text-[var(--ink-primary)] cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <IconEyeOff size={15} className="text-[var(--ink-secondary)]" />
                      <span>纯净录屏模式</span>
                    </span>
                    <kbd
                      className="font-mono-code rounded-[5px] border px-1.5 py-0.5 text-[var(--type--2)] font-semibold"
                      style={{
                        borderColor: 'var(--border-default)',
                        color: 'var(--ink-muted)',
                        background: 'var(--surface-2)',
                      }}
                    >
                      H
                    </kbd>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onTabChange('library');
                    setMenuOpen(false);
                  }}
                  className="btn-tactile btn-tactile-ghost squircle flex w-full items-center justify-between rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[var(--type-0)] font-medium text-[var(--ink-primary)] cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <IconSliders size={15} className="text-[var(--ink-secondary)]" />
                    <span>工艺与声学工坊</span>
                  </span>
                  <span className="text-[var(--type--1)] text-[var(--ink-muted)]">工坊</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </nav>
    </div>
  );
};
