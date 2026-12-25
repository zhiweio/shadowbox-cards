/**
 * Vault Archive View — Collector's Sealed Booster Pack Shelf & Master Card Archive
 * - `卡包合集` exhibits every pack as a sculpted sealed foil booster pouch (building anticipation before ripping!)
 *   Primary click opens the 3D Foil Booster Pack to rip; quick button opens the 3D Card Showcase.
 * - `全部闪卡` exhibits every deduplicated master card across all packs, opening directly into Full-Viewport SingleCardStage.
 */

import React, { useMemo, useRef, useState } from 'react';
import {
  CHARACTER_PACKS,
  ENRICHED_PACKS,
  LATEST_DROP_PACK,
  UNIQUE_MASTER_CARDS,
  filterAndSortPacks,
  filterMasterCards,
  type CardRarity,
  type EnrichedPackEntry,
  type MasterCardRecord,
  type PackFilterKind,
  type PackSortKind,
  type ParallaxCardItem,
  type ParallaxPackId,
} from '@/lib/parallax-cards';
import { BoosterPackObject } from './BoosterPackObject';
import { EmptyState } from './EmptyState';
import {
  IconArrowUpRight,
  IconChevronDown,
  IconClose,
  IconGallery,
  IconPack,
  IconSearch,
} from './Icons';
import { ProgressiveThumb } from './ProgressiveThumb';
import { SegmentedControl } from './SegmentedControl';

type VaultMode = 'packs' | 'cards';

interface VaultArchiveViewProps {
  activePackId: ParallaxPackId;
  onOpenPackInShowcase: (packId: ParallaxPackId) => void;
  onOpenPackToUnpack: (packId: ParallaxPackId) => void;
  onInspectCard: (card: ParallaxCardItem, packId: ParallaxPackId) => void;
}

const RARITY_COLOR: Record<CardRarity, string> = {
  CHASE: 'var(--rarity-chase)',
  SSR: 'var(--rarity-ssr)',
  SR: 'var(--rarity-sr)',
  R: 'var(--rarity-r)',
};

const SealedPackStage: React.FC<{ pack: EnrichedPackEntry }> = ({ pack }) => {
  const accent = pack.theme.accentRose ?? '#e6335f';
  return (
    <div
      className="relative flex aspect-[4/4.15] w-full items-center justify-center overflow-hidden rounded-[var(--radius-md)] px-4 py-4"
      style={{
        background: `radial-gradient(82% 76% at 50% 45%, color-mix(in srgb, ${accent} 17%, var(--surface-2)) 0%, var(--surface-2) 100%)`,
      }}
    >
      {/* Subtle vitrine floor glow ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[8%] h-[18%] w-[64%] rounded-full opacity-45"
        style={{
          background: `radial-gradient(closest-side, color-mix(in srgb, ${accent} 34%, transparent) 0%, transparent 100%)`,
        }}
      />

      <div className="relative z-10 w-[56%] max-w-[152px]">
        <BoosterPackObject pack={pack} size="tile" />
      </div>
    </div>
  );
};

export const VaultArchiveView: React.FC<VaultArchiveViewProps> = ({
  activePackId,
  onOpenPackInShowcase,
  onOpenPackToUnpack,
  onInspectCard,
}) => {
  const [vaultMode, setVaultMode] = useState<VaultMode>('packs');
  const [query, setQuery] = useState('');
  const [packFilter, setPackFilter] = useState<PackFilterKind>('all');
  const [packSort, setPackSort] = useState<PackSortKind>('latest');
  const [rarityFilter, setRarityFilter] = useState<'ALL' | CardRarity>('ALL');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const visiblePacks = useMemo(
    () => filterAndSortPacks(query, packFilter, packSort),
    [query, packFilter, packSort],
  );

  const visibleCards = useMemo(
    () => filterMasterCards(query, rarityFilter),
    [query, rarityFilter],
  );

  const hasActiveFilter =
    query.trim().length > 0 ||
    (vaultMode === 'packs' ? packFilter !== 'all' : rarityFilter !== 'ALL');

  const clearFilters = () => {
    setQuery('');
    setPackFilter('all');
    setRarityFilter('ALL');
    searchInputRef.current?.focus();
  };

  const latestPack = LATEST_DROP_PACK;
  const latestAccent = latestPack.theme.accentRose ?? '#e6335f';

  // Pick 2 companion sealed packs flanking the Latest Drop hero pouch with distinct cover artwork
  const spotlightCompanions = useMemo(() => {
    const heroSrc = latestPack.coverCard.coverImageSrc;
    const distinct = CHARACTER_PACKS.filter(
      (p) => p.id !== latestPack.id && p.coverCard.coverImageSrc !== heroSrc,
    );
    const fallback = CHARACTER_PACKS.filter((p) => p.id !== latestPack.id);
    return {
      left: distinct[0] ?? fallback[0] ?? latestPack,
      right: distinct[1] ?? fallback[1] ?? latestPack,
    };
  }, [latestPack]);

  return (
    <div
      className="vault-scroll h-full w-full overflow-y-auto"
      style={{
        paddingTop: 'calc(var(--header-height) + 12px)',
        paddingBottom: 'calc(var(--dock-clearance) + 28px)',
      }}
    >
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
        {/* Editorial Archive Header */}
        <header className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="font-editorial text-[clamp(2rem,3.8vw,2.75rem)] font-semibold leading-[1.06] tracking-[-0.025em] text-[var(--ink-primary)]">
              典藏图鉴
            </h1>
            <p className="mt-2 text-[14px] text-[var(--ink-secondary)] num-tabular">
              共收录 {ENRICHED_PACKS.length} 套密封铝箔卡包与 {UNIQUE_MASTER_CARDS.length} 张 5 平面景箱闪卡，点击卡包即可拆封。
            </p>
          </div>

          <SegmentedControl<VaultMode>
            ariaLabel="切换浏览维度"
            size="md"
            value={vaultMode}
            onChange={setVaultMode}
            className="self-start md:self-auto"
            options={[
              { value: 'packs', label: `卡包合集 (${ENRICHED_PACKS.length})` },
              { value: 'cards', label: `全部闪卡 (${UNIQUE_MASTER_CARDS.length})` },
            ]}
          />
        </header>

        {/* Sticky Filter & Search Bar (clears fixed top header cleanly on scroll) */}
        <div
          className="sticky z-20 -mx-4 px-4 pt-2 pb-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
          style={{
            top: 'calc(var(--header-height) - 2px)',
            background: 'linear-gradient(to bottom, var(--bg-page) 78%, transparent 100%)',
          }}
        >
          <div className="glass-surface squircle flex flex-col gap-2.5 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] p-2.5 md:flex-row md:items-center md:justify-between">
            {/* Search input */}
            <div className="relative flex min-w-0 flex-1 items-center">
              <span className="pointer-events-none absolute left-3 text-[var(--ink-muted)]">
                <IconSearch size={15} />
              </span>
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  vaultMode === 'packs'
                    ? '搜索角色名、系列名或卡包编号...'
                    : '搜索闪卡标题、角色、编号或稀有度...'
                }
                aria-label="搜索卡包或闪卡"
                className="h-9 w-full rounded-[var(--radius-sm)] bg-transparent pr-9 pl-9 text-[13.5px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  aria-label="清空搜索"
                  onClick={() => {
                    setQuery('');
                    searchInputRef.current?.focus();
                  }}
                  className="btn-tactile btn-tactile-ghost absolute right-1.5 flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-muted)] cursor-pointer"
                >
                  <IconClose size={13} />
                </button>
              )}
            </div>

            {/* Mode-specific Filters */}
            <div className="flex flex-wrap items-center gap-2">
              {vaultMode === 'packs' ? (
                <>
                  <SegmentedControl<PackFilterKind>
                    ariaLabel="筛选卡包类型"
                    value={packFilter}
                    onChange={setPackFilter}
                    options={[
                      { value: 'all', label: '全部' },
                      { value: 'character', label: '角色精装' },
                      { value: 'theme', label: '主题合集' },
                    ]}
                  />
                  <label className="sr-only" htmlFor="vault-pack-sort">
                    排序方式
                  </label>
                  <div className="relative inline-flex items-center">
                    <select
                      id="vault-pack-sort"
                      value={packSort}
                      onChange={(e) => setPackSort(e.target.value as PackSortKind)}
                      className="pill-round h-8 appearance-none rounded-full border border-[var(--border-subtle)] bg-[var(--surface-2)] pr-7 pl-3 text-[12px] font-medium text-[var(--ink-primary)] cursor-pointer focus:outline-none"
                    >
                      <option value="latest">最新上架</option>
                      <option value="name">按名称排序</option>
                      <option value="cards">按卡数优先</option>
                    </select>
                    <IconChevronDown
                      size={12}
                      className="pointer-events-none absolute right-2.5 text-[var(--ink-muted)]"
                    />
                  </div>
                </>
              ) : (
                <SegmentedControl<'ALL' | CardRarity>
                  ariaLabel="按稀有度筛选"
                  value={rarityFilter}
                  onChange={setRarityFilter}
                  options={[
                    { value: 'ALL', label: '全部' },
                    { value: 'CHASE', label: 'CHASE' },
                    { value: 'SSR', label: 'SSR' },
                    { value: 'SR', label: 'SR' },
                  ]}
                />
              )}
            </div>
          </div>
        </div>

        {/* PACKS MODE (Sealed Foil Booster Packs!) */}
        {vaultMode === 'packs' && (
          <div className="mt-3 space-y-8">
            {/* Latest Daily Drop Sealed Booster Spotlight */}
            {!hasActiveFilter && (
              <section
                aria-label="最新上架密封卡包"
                className="squircle relative overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-6 sm:p-8"
                style={{
                  boxShadow: 'var(--card-shadow)',
                  background: `radial-gradient(58% 92% at 76% 42%, color-mix(in srgb, ${latestAccent} 16%, transparent) 0%, transparent 72%), var(--surface-1)`,
                }}
              >
                <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <p className="text-[12px] font-medium text-[var(--ink-muted)] num-tabular">
                      最新上架 · {latestPack.meta.editionCode} · {latestPack.meta.releasedAt} · {latestPack.meta.collection}
                    </p>
                    <h2 className="font-editorial mt-2 text-[clamp(1.65rem,2.6vw,2.25rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-[var(--ink-primary)]">
                      {latestPack.name}
                    </h2>
                    <p className="mt-3 max-w-[44ch] text-[14px] text-[var(--ink-secondary)]">
                      {latestPack.subtitle}
                    </p>

                    <div className="mt-6 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenPackToUnpack(latestPack.id)}
                        className="btn-tactile pill-round inline-flex h-10 items-center gap-2 rounded-full px-5 text-[13.5px] font-semibold cursor-pointer"
                        style={{
                          background: 'var(--pill-active-bg)',
                          color: 'var(--pill-active-ink)',
                        }}
                      >
                        <IconPack size={15} />
                        <span>立即拆封</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenPackInShowcase(latestPack.id)}
                        className="btn-tactile btn-tactile-ghost pill-round inline-flex h-10 items-center gap-2 rounded-full border border-[var(--border-default)] px-5 text-[13.5px] font-medium text-[var(--ink-primary)] cursor-pointer"
                      >
                        <IconGallery size={15} />
                        <span>直接看展柜</span>
                      </button>
                    </div>
                  </div>

                  {/* Sculpted 3-Pack Sealed Foil Showcase (preserves unboxing mystery!) */}
                  <div className="relative flex min-h-[270px] sm:min-h-[320px] items-center justify-center lg:col-span-7">
                    {/* Left Companion Sealed Pack */}
                    <button
                      type="button"
                      aria-label={`拆封 ${spotlightCompanions.left.name}`}
                      onClick={() => onOpenPackToUnpack(spotlightCompanions.left.id)}
                      className="spotlight-pack-btn hidden sm:block w-[142px] md:w-[158px] -mr-7 cursor-pointer focus:outline-none"
                      style={{
                        transform: 'translateY(10px) rotate(-8deg)',
                        opacity: 0.88,
                        transition: 'transform 320ms var(--ease-out-strong), opacity 220ms var(--ease-out)',
                      }}
                    >
                      <BoosterPackObject pack={spotlightCompanions.left} size="companion" />
                    </button>

                    {/* Center Monumental Latest Drop Sealed Pack */}
                    <button
                      type="button"
                      aria-label={`拆封最新卡包 ${latestPack.name}`}
                      onClick={() => onOpenPackToUnpack(latestPack.id)}
                      className="spotlight-pack-btn relative z-20 w-[184px] sm:w-[202px] md:w-[216px] cursor-pointer focus:outline-none"
                    >
                      <BoosterPackObject pack={latestPack} size="hero" />
                    </button>

                    {/* Right Companion Sealed Pack */}
                    <button
                      type="button"
                      aria-label={`拆封 ${spotlightCompanions.right.name}`}
                      onClick={() => onOpenPackToUnpack(spotlightCompanions.right.id)}
                      className="spotlight-pack-btn hidden sm:block w-[142px] md:w-[158px] -ml-7 cursor-pointer focus:outline-none"
                      style={{
                        transform: 'translateY(10px) rotate(8deg)',
                        opacity: 0.88,
                        transition: 'transform 320ms var(--ease-out-strong), opacity 220ms var(--ease-out)',
                      }}
                    >
                      <BoosterPackObject pack={spotlightCompanions.right} size="companion" />
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* Scalable Sealed Booster Pack Shelf */}
            {visiblePacks.length === 0 ? (
              <EmptyState
                title={`没有找到匹配 "${query}" 的卡包`}
                description="尝试输入角色中文名、英文名或清除筛选条件。"
                actionLabel="清除筛选"
                onAction={clearFilters}
              />
            ) : (
              <section aria-label="全部密封卡包展架">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {visiblePacks.map((pack: EnrichedPackEntry, idx: number) => {
                    const isCurrent = pack.id === activePackId;
                    const accent = pack.theme.accentRose ?? '#e6335f';
                    return (
                      <article
                        key={pack.id}
                        className="pack-tile squircle anim-item-rise group relative flex flex-col rounded-[var(--radius-xl)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-3"
                        style={{
                          boxShadow: 'var(--card-shadow)',
                          animationDelay: `${Math.min(idx, 7) * 28}ms`,
                          transition:
                            'transform 260ms var(--ease-out-strong), border-color 180ms var(--ease-out), box-shadow 260ms var(--ease-out)',
                        }}
                      >
                        {/* Primary click on the sealed foil booster pack opens 3D Unpack to rip it! */}
                        <button
                          type="button"
                          aria-label={`拆封 ${pack.name}`}
                          onClick={() => onOpenPackToUnpack(pack.id)}
                          className="flex flex-1 flex-col text-left cursor-pointer focus:outline-none"
                        >
                          <SealedPackStage pack={pack} />

                          <div className="mt-3 flex flex-1 flex-col px-1 pb-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <h3 className="flex min-w-0 items-center gap-2 text-[15px] font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
                                <span
                                  aria-hidden="true"
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{
                                    background: accent,
                                    boxShadow: isCurrent
                                      ? `0 0 0 3px color-mix(in srgb, ${accent} 28%, transparent)`
                                      : 'none',
                                  }}
                                />
                                <span className="truncate">{pack.name}</span>
                              </h3>
                              <span className="shrink-0 text-[12px] text-[var(--ink-muted)] num-tabular">
                                {pack.cards.length} 张
                              </span>
                            </div>

                            <p className="mt-1 line-clamp-1 text-[12px] text-[var(--ink-secondary)]">
                              {pack.subtitle}
                            </p>

                            <div className="mt-2.5 flex items-center justify-between text-[11.5px] text-[var(--ink-muted)] num-tabular">
                              <span>
                                {pack.meta.editionCode} · {pack.meta.collection}
                              </span>
                              <span>{pack.meta.releasedAt}</span>
                            </div>
                          </div>
                        </button>

                        {/* Secondary Quick Action: Jump straight to Showcase Grid without ripping */}
                        <button
                          type="button"
                          aria-label={`在展柜查看 ${pack.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenPackInShowcase(pack.id);
                          }}
                          className="pack-tile-rip glass-surface glass-interactive btn-tactile pill-round absolute top-5 right-5 z-20 inline-flex h-8 items-center gap-1 rounded-full border border-[var(--border-default)] px-3 text-[12px] font-semibold text-[var(--ink-primary)] opacity-0 cursor-pointer"
                          style={{
                            transform: 'translateY(4px)',
                            transition:
                              'opacity 180ms var(--ease-out), transform 220ms var(--ease-out-strong), background-color 140ms var(--ease-out)',
                          }}
                        >
                          <IconGallery size={13} />
                          <span>展柜</span>
                        </button>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}

        {/* ALL MASTER CARDS ARCHIVE MODE */}
        {vaultMode === 'cards' && (
          <div className="mt-4">
            {visibleCards.length === 0 ? (
              <EmptyState
                title={query ? `没有找到匹配 "${query}" 的闪卡` : '当前筛选条件下没有闪卡'}
                description="切换稀有度筛选或输入其他关键词继续查找。"
                actionLabel="清除筛选"
                onAction={clearFilters}
              />
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {visibleCards.map((rec: MasterCardRecord, idx: number) => (
                  <button
                    key={rec.card.id}
                    type="button"
                    onClick={() => onInspectCard(rec.card, rec.packId)}
                    className="pack-tile squircle anim-item-rise group flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-2 text-left cursor-pointer"
                    style={{
                      boxShadow: 'var(--card-shadow)',
                      animationDelay: `${Math.min(idx, 7) * 24}ms`,
                      transition:
                        'transform 260ms var(--ease-out-strong), border-color 180ms var(--ease-out), box-shadow 260ms var(--ease-out)',
                    }}
                  >
                    <div className="relative aspect-[100/140] w-full overflow-hidden rounded-[var(--radius-sm)]">
                      <ProgressiveThumb
                        src={rec.card.coverImageSrc ?? ''}
                        alt={rec.card.title}
                        className="h-full w-full"
                      />
                      <span
                        aria-hidden="true"
                        className="pack-tile-rip glass-surface pill-round absolute right-2 bottom-2 flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-primary)] opacity-0"
                        style={{
                          transform: 'translateY(4px)',
                          transition:
                            'opacity 180ms var(--ease-out), transform 220ms var(--ease-out-strong)',
                        }}
                      >
                        <IconArrowUpRight size={13} />
                      </span>
                    </div>

                    <div className="mt-2 px-1 pb-0.5">
                      <div className="flex items-center justify-between gap-1 text-[11px] num-tabular">
                        <span className="truncate text-[var(--ink-muted)]">{rec.card.code}</span>
                        <span
                          className="shrink-0 font-semibold"
                          style={{ color: RARITY_COLOR[rec.card.rarity] }}
                        >
                          {rec.card.rarity}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[13px] font-semibold text-[var(--ink-primary)]">
                        {rec.card.title.split('·')[0]?.trim() || rec.card.title}
                      </p>
                      <p className="truncate text-[11.5px] text-[var(--ink-muted)]">
                        {rec.characterCn}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
