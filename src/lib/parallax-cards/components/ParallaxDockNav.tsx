/**
 * @parallax-cards/ui — Floating Bottom Museum Pill Dock (`ParallaxDockNav`)
 * Supports both Museum Gallery White (`#ffffff`) and Obsidian HDR Dark Studio (`#0d1322`) glass themes,
 * crisp `44px` active pill, crimson `#d72556` Play triangle trigger, Clean Recording Mode (`H`),
 * and Studio popover with Pack Switcher, Theme/2D toggles, Foley Sound, and Gyro controls.
 */

import React, { useEffect, useRef, useState } from 'react';
import { DOCK_EASINGS, PARALLAX_PALETTE } from '../tokens/motionTokens';
import type { CardRenderMode, StudioThemeMode } from '../types';

export type ParallaxDockTab = 'cards' | 'pack' | 'library';

export interface ParallaxDockPackOption {
  id: string;
  label: string;
  subtitle?: string;
}

export interface ParallaxDockNavProps {
  activeTab: ParallaxDockTab;
  onTabChange: (tab: ParallaxDockTab) => void;
  cardCount?: number;
  /** Show Play button (visible in Pack view matching original `/pack`) */
  showPlay?: boolean;
  demoRunning?: boolean;
  onToggleDemo?: () => void;
  /** Optional collectible booster pack selector inside popover */
  packOptions?: ParallaxDockPackOption[];
  activePackId?: string;
  onPackChange?: (packId: string) => void;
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
  /** Sound & Gyro options exposed cleanly in the right popover menu */
  soundMuted?: boolean;
  onToggleSound?: () => void;
  gyroEnabled?: boolean;
  gyroSupported?: boolean;
  onToggleGyro?: () => void;
  onExitToStudio?: () => void;
}

export const ParallaxDockNav: React.FC<ParallaxDockNavProps> = ({
  activeTab,
  onTabChange,
  cardCount = 11,
  showPlay = false,
  demoRunning = false,
  onToggleDemo,
  packOptions,
  activePackId,
  onPackChange,
  studioTheme = 'gallery',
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
  onExitToStudio,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);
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

  if (hideChrome) {
    return onToggleHideChrome ? (
      <button
        type="button"
        onClick={onToggleHideChrome}
        className="fixed right-4 bottom-4 z-40 rounded-full border px-3 py-1.5 text-[11.5px] font-semibold backdrop-blur-md transition-opacity opacity-55 hover:opacity-100 cursor-pointer"
        style={{
          background: isDark ? 'rgba(13, 19, 34, 0.72)' : 'rgba(255, 255, 255, 0.85)',
          borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : PARALLAX_PALETTE.edge,
          color: isDark ? '#e8eef8' : PARALLAX_PALETTE.ink,
        }}
      >
        恢复界面 (H)
      </button>
    ) : null;
  }

  const itemBaseClass =
    'inline-flex h-[44px] items-center gap-[7px] rounded-[30px] px-[16px] text-[13px] font-semibold leading-none tracking-[-0.015em] whitespace-nowrap transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2';

  const activeBg = isDark ? '#ffffff' : PARALLAX_PALETTE.ink;
  const activeColor = isDark ? PARALLAX_PALETTE.ink : '#ffffff';
  const idleColor = isDark ? '#edf2fa' : PARALLAX_PALETTE.ink;
  const mutedColor = isDark ? 'rgba(232, 239, 250, 0.56)' : PARALLAX_PALETTE.muted;
  const dividerColor = isDark ? 'rgba(255, 255, 255, 0.1)' : '#edf1f2';
  const menuHoverClass = isDark ? 'hover:bg-white/10' : 'hover:bg-[#f2f5f6]';

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-center px-3"
      style={{
        height: 'calc(66px + max(env(safe-area-inset-bottom, 0px), 16px))',
        paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 12px)',
        pointerEvents: 'none',
      }}
    >
      <nav
        aria-label="Parallax Cards Navigation"
        className="pointer-events-auto relative inline-flex items-center gap-[2px] backdrop-blur-xl transition-colors duration-300"
        style={{
          background: isDark ? 'rgba(13, 19, 34, 0.84)' : PARALLAX_PALETTE.studioBg,
          border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.14)' : PARALLAX_PALETTE.edge}`,
          borderRadius: '48px',
          padding: '4px',
          boxShadow: isDark
            ? '0 6px 24px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.08)'
            : '0 3px 9px rgba(17, 36, 50, 0.03), 0 8px 25px rgba(17, 36, 50, 0.055)',
          color: idleColor,
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif',
        }}
      >
        {/* Tab 1: 11 cards */}
        <button
          type="button"
          aria-current={activeTab === 'cards' ? 'page' : undefined}
          onClick={() => onTabChange('cards')}
          className={itemBaseClass}
          style={{
            background: activeTab === 'cards' ? activeBg : 'transparent',
            color: activeTab === 'cards' ? activeColor : idleColor,
          }}
        >
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="1.8" y="1.8" width="5.1" height="5.1" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
            <rect x="9.1" y="1.8" width="5.1" height="5.1" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
            <rect x="1.8" y="9.1" width="5.1" height="5.1" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
            <rect x="9.1" y="9.1" width="5.1" height="5.1" rx="1.2" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <span>{cardCount} cards</span>
        </button>

        {/* Tab 2: Pack */}
        <button
          type="button"
          aria-current={activeTab === 'pack' ? 'page' : undefined}
          onClick={() => onTabChange('pack')}
          className={itemBaseClass}
          style={{
            background: activeTab === 'pack' ? activeBg : 'transparent',
            color: activeTab === 'pack' ? activeColor : idleColor,
          }}
        >
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M3.2 2.2h9.6v11.6H3.2V2.2Z"
              stroke="currentColor"
              strokeWidth="1.45"
              strokeLinejoin="round"
            />
            <path d="M3.2 5.1h9.6M6 8.5h4M6 11h2.6" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
          </svg>
          <span>Pack</span>
        </button>

        {/* Play Choreographed Demo Trigger (Visible in Pack mode, matching `/pack`) */}
        {showPlay && onToggleDemo && (
          <button
            type="button"
            onClick={onToggleDemo}
            aria-pressed={demoRunning}
            className={`${itemBaseClass} ${menuHoverClass}`}
            style={{
              background: demoRunning ? 'rgba(252, 56, 107, 0.16)' : 'transparent',
              color: demoRunning ? '#ff4f7d' : idleColor,
            }}
          >
            {demoRunning ? (
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <rect x="1.8" y="1.8" width="8.4" height="8.4" rx="1.6" fill={PARALLAX_PALETTE.rosePlay} />
              </svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path d="M2.6 1.7 10.2 6l-7.6 4.3V1.7Z" fill={PARALLAX_PALETTE.rosePlay} />
              </svg>
            )}
            <span>{demoRunning ? 'Stop' : 'Play'}</span>
          </button>
        )}

        {/* Right Popover Menu (Deck Switch, Studio Light/Dark, 3D/2D, Clean Mode, Component Library, Audio, Gyro) */}
        <div ref={popoverRef} className="relative">
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => setMenuOpen((o) => !o)}
            className={`${itemBaseClass} ${menuHoverClass}`}
            style={{
              background:
                activeTab === 'library'
                  ? activeBg
                  : menuOpen
                    ? isDark
                      ? 'rgba(255, 255, 255, 0.12)'
                      : PARALLAX_PALETTE.hoverTint
                    : 'transparent',
              color: activeTab === 'library' ? activeColor : idleColor,
            }}
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="8" cy="5.2" r="2.7" stroke="currentColor" strokeWidth="1.45" />
              <path
                d="M2.8 13.6c.7-2.4 2.7-3.7 5.2-3.7s4.5 1.3 5.2 3.7"
                stroke="currentColor"
                strokeWidth="1.45"
                strokeLinecap="round"
              />
            </svg>
            <span className="hidden min-[400px]:inline">Studio</span>
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 bottom-[calc(100%+10px)] max-h-[72dvh] w-[272px] overflow-y-auto border p-1.5 backdrop-blur-xl"
              style={{
                borderRadius: '20px',
                background: isDark ? 'rgba(13, 19, 34, 0.94)' : '#ffffff',
                borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : PARALLAX_PALETTE.edge,
                boxShadow: isDark
                  ? '0 14px 40px rgba(0, 0, 0, 0.55)'
                  : '0 8px 30px rgba(11, 27, 33, 0.12)',
                color: idleColor,
                animation: `parallax-popover-in ${DOCK_EASINGS.popoverMs}ms ${DOCK_EASINGS.popover} both`,
              }}
            >
              {/* Collectible Booster Pack Selector */}
              {packOptions && packOptions.length > 1 && onPackChange && (
                <div className="mb-1 border-b pb-1" style={{ borderColor: dividerColor }}>
                  <div
                    className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.06em]"
                    style={{ color: mutedColor }}
                  >
                    卡包系列 · Booster Packs
                  </div>
                  {packOptions.map((opt) => {
                    const isSelected = opt.id === activePackId;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isSelected}
                        onClick={() => {
                          onPackChange(opt.id);
                          setMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-[12px] px-2.5 py-2 text-left cursor-pointer ${menuHoverClass}`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-[12.5px] font-semibold" style={{ color: idleColor }}>
                            {opt.label}
                          </div>
                          {opt.subtitle && (
                            <div className="truncate text-[10.5px]" style={{ color: mutedColor }}>
                              {opt.subtitle}
                            </div>
                          )}
                        </div>
                        {isSelected && (
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ background: PARALLAX_PALETTE.rose }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Display & Studio Mode Controls */}
              <div className="mb-1 border-b pb-1" style={{ borderColor: dividerColor }}>
                {onToggleStudioTheme && (
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={isDark}
                    onClick={onToggleStudioTheme}
                    className={`flex w-full items-center justify-between rounded-[12px] px-2.5 py-2 text-left text-[12.5px] font-medium cursor-pointer ${menuHoverClass}`}
                  >
                    <span>展台光影环境 (T)</span>
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: isDark ? '#78dcff' : PARALLAX_PALETTE.rose }}
                    >
                      {isDark ? '暗夜 HDR' : '白墙画廊'}
                    </span>
                  </button>
                )}

                {onToggleRenderMode && (
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={renderMode === '3d'}
                    onClick={onToggleRenderMode}
                    className={`flex w-full items-center justify-between rounded-[12px] px-2.5 py-2 text-left text-[12.5px] font-medium cursor-pointer ${menuHoverClass}`}
                  >
                    <span>全息渲染模式 (2)</span>
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: renderMode === '3d' ? PARALLAX_PALETTE.rose : mutedColor }}
                    >
                      {renderMode === '3d' ? '5 层景箱 3D' : '纯 2D 对比'}
                    </span>
                  </button>
                )}

                {onToggleTypography && (
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={showTypography}
                    onClick={onToggleTypography}
                    className={`flex w-full items-center justify-between rounded-[12px] px-2.5 py-2 text-left text-[12.5px] font-medium cursor-pointer ${menuHoverClass}`}
                  >
                    <span>玻璃表层金箔字 (X)</span>
                    <span
                      className="text-[11px] font-semibold"
                      style={{ color: showTypography ? '#f5c451' : mutedColor }}
                    >
                      {showTypography ? 'ON · 典藏版' : 'OFF · 纯画'}
                    </span>
                  </button>
                )}

                {onToggleHideChrome && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onToggleHideChrome();
                    }}
                    className={`flex w-full items-center justify-between rounded-[12px] px-2.5 py-2 text-left text-[12.5px] font-medium cursor-pointer ${menuHoverClass}`}
                  >
                    <span>纯净录屏模式 (H)</span>
                    <span className="text-[11px]" style={{ color: mutedColor }}>
                      隐藏 UI
                    </span>
                  </button>
                )}
              </div>

              {/* Component Library Playground */}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onTabChange('library');
                  setMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-[12px] px-2.5 py-2 text-left text-[12.5px] font-semibold cursor-pointer ${menuHoverClass}`}
                style={{ color: idleColor }}
              >
                <span>组件与动效库演示</span>
                <span className="text-[11px]" style={{ color: mutedColor }}>
                  SDK
                </span>
              </button>

              {/* Audio Foley Toggle */}
              {onToggleSound && (
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={!soundMuted}
                  onClick={onToggleSound}
                  className={`flex w-full items-center justify-between rounded-[12px] px-2.5 py-2 text-left text-[12.5px] font-medium cursor-pointer ${menuHoverClass}`}
                >
                  <span>拟物音效 Foley (M)</span>
                  <span
                    className="text-[11px] font-semibold"
                    style={{ color: soundMuted ? mutedColor : PARALLAX_PALETTE.rose }}
                  >
                    {soundMuted ? 'OFF' : 'ON'}
                  </span>
                </button>
              )}

              {/* Mobile Gyroscope Toggle */}
              {gyroSupported && onToggleGyro && (
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={gyroEnabled}
                  onClick={onToggleGyro}
                  className={`flex w-full items-center justify-between rounded-[12px] px-2.5 py-2 text-left text-[12.5px] font-medium cursor-pointer ${menuHoverClass}`}
                >
                  <span>手机陀螺仪视差</span>
                  <span
                    className="text-[11px] font-semibold"
                    style={{ color: gyroEnabled ? PARALLAX_PALETTE.rose : mutedColor }}
                  >
                    {gyroEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>
              )}

              {/* Exit to main MUSE BOX Studio */}
              {onExitToStudio && (
                <div className="mt-1 border-t pt-1" style={{ borderColor: dividerColor }}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onExitToStudio();
                    }}
                    className={`flex w-full items-center justify-between rounded-[12px] px-2.5 py-2 text-left text-[12.5px] font-medium cursor-pointer ${menuHoverClass}`}
                    style={{ color: mutedColor }}
                  >
                    <span>返回 MUSE BOX 换装主机</span>
                    <span>→</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </nav>

      <style>{`
        @keyframes parallax-popover-in {
          from { opacity: 0; transform: translateY(6px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>
    </div>
  );
};
