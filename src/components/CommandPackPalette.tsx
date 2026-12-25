/**
 * Command Pack Palette (⌘K / Pack Switcher)
 * Scalable instant search across 10 -> 200+ daily character packs.
 * Honors Kubai 027 (centered panel spring entrance, receding stage),
 * Kubai 004 (concentric corners), and Kubai 022 (empty state).
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  filterAndSortPacks,
  type EnrichedPackEntry,
  type ParallaxPackId,
} from '@/lib/parallax-cards';
import { EmptyState } from './EmptyState';
import { IconCheck, IconClose, IconPack, IconSearch } from './Icons';
import { ProgressiveThumb } from './ProgressiveThumb';

interface CommandPackPaletteProps {
  open: boolean;
  activePackId: ParallaxPackId;
  onClose: () => void;
  onSelectPack: (packId: ParallaxPackId) => void;
  onSelectAndUnpack: (packId: ParallaxPackId) => void;
}

export const CommandPackPalette: React.FC<CommandPackPaletteProps> = ({
  open,
  activePackId,
  onClose,
  onSelectPack,
  onSelectAndUnpack,
}) => {
  const [query, setQuery] = useState('');
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const results = useMemo(
    () => filterAndSortPacks(query, 'all', 'latest'),
    [query],
  );

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setHighlightedIdx(0);
    const id = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  useEffect(() => {
    setHighlightedIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIdx((i) => (results.length > 0 ? (i + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIdx((i) =>
          results.length > 0 ? (i - 1 + results.length) % results.length : 0,
        );
      } else if (e.key === 'Enter' && results[highlightedIdx]) {
        e.preventDefault();
        if (e.shiftKey) onSelectAndUnpack(results[highlightedIdx].id);
        else onSelectPack(results[highlightedIdx].id);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, results, highlightedIdx, onClose, onSelectPack, onSelectAndUnpack]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="切换闪卡包"
      className="anim-scrim-in fixed inset-0 z-50 flex items-start justify-center px-4 pt-[min(12dvh,96px)] pb-6"
      style={{ background: 'var(--scrim-bg)' }}
      onClick={onClose}
    >
      <div
        className="glass-popover squircle anim-panel-in flex max-h-[min(74dvh,580px)] w-full max-w-[540px] flex-col overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--border-default)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Search Header */}
        <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-4 py-3">
          <span className="text-[var(--ink-muted)]">
            <IconSearch size={16} />
          </span>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索角色、系列或卡包编号…"
            aria-label="搜索卡包"
            className="h-8 flex-1 bg-transparent text-[var(--type-0)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
          <button
            type="button"
            aria-label="关闭切换面板"
            onClick={onClose}
            className="btn-tactile btn-tactile-ghost flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-muted)] cursor-pointer"
          >
            <IconClose size={14} />
          </button>
        </div>

        {/* Scrollable Pack List (concentric padding 8px -> items 12px) */}
        <div
          role="listbox"
          aria-label="可选卡包"
          className="vault-scroll flex-1 overflow-y-auto p-2"
        >
          {results.length === 0 ? (
            <EmptyState
              size="compact"
              title={`没有找到「${query}」`}
              description="尝试输入其他角色名、中文名或清除关键词。"
              actionLabel="清除搜索"
              onAction={() => setQuery('')}
            />
          ) : (
            <div className="space-y-1">
              {results.map((pack: EnrichedPackEntry, idx: number) => {
                const isSelected = pack.id === activePackId;
                const isHighlighted = idx === highlightedIdx;
                const accent = pack.theme.accentRose ?? '#e6335f';
                return (
                  <div
                    key={pack.id}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightedIdx(idx)}
                    className="squircle flex items-center justify-between gap-3 rounded-[var(--radius-md)] p-2 transition-colors"
                    style={{
                      background: isHighlighted ? 'var(--surface-hover)' : 'transparent',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPack(pack.id);
                        onClose();
                      }}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer focus:outline-none"
                    >
                      <div className="h-11 w-8 shrink-0 overflow-hidden rounded-[6px] border border-[var(--border-subtle)]">
                        <ProgressiveThumb
                          src={pack.coverCard.coverImageSrc ?? ''}
                          alt={pack.name}
                          className="h-full w-full"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ background: accent }}
                          />
                          <span className="truncate text-[var(--type-0)] font-semibold text-[var(--ink-primary)]">
                            {pack.name}
                          </span>
                          {isSelected && (
                            <span style={{ color: accent }}>
                              <IconCheck size={13} />
                            </span>
                          )}
                        </div>
                        <p className="font-mono-code mt-0.5 truncate text-[var(--type--2)] text-[var(--ink-muted)]">
                          {pack.meta.editionCode} · {pack.cards.length} 张 · {pack.meta.collection}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onSelectAndUnpack(pack.id);
                        onClose();
                      }}
                      className="btn-tactile btn-tactile-ghost pill-round inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 text-[var(--type--1)] font-medium text-[var(--ink-secondary)] cursor-pointer"
                    >
                      <IconPack size={13} />
                      <span>拆包</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Minimal Keyboard Footer */}
        <div className="font-mono-code hidden sm:flex items-center justify-between border-t border-[var(--border-subtle)] px-4 py-2 text-[var(--type--2)] text-[var(--ink-muted)]">
          <span>共 {results.length} 个卡包</span>
          <span className="flex items-center gap-3">
            <span>Enter 打开展柜</span>
            <span>Shift + Enter 立即拆包</span>
            <span>Esc 关闭</span>
          </span>
        </div>
      </div>
    </div>
  );
};
