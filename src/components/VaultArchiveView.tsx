import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { BookOpen, Check, ChevronDown, ChevronRight, Heart, Layers, Package, Search, Sliders, Sparkle, X } from './Icons';
import { GlassButton, GlassCounter, GlassTabs } from '@/components/liquid-glass';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import {
  GlassMenu,
  GlassMenuContent,
  GlassMenuGroup,
  GlassMenuLabel,
  GlassMenuRadioGroup,
  GlassMenuRadioItem,
  GlassMenuTrigger,
} from '@/components/liquid-glass/glass-menu';
import { cardKey, useCollection } from '@/lib/collection';
import { editionName, matchEditions, searchPacks } from '@/lib/editions';
import type { AlbumFilter } from '@/lib/navigation';
import {
  CHARACTER_PACKS,
  ENRICHED_PACKS,
  UNIQUE_MASTER_CARDS,
  filterMasterCards,
  getEnrichedPack,
  type EnrichedPackEntry,
  type PackFilterKind,
  type PackSortKind,
} from '@/lib/parallax-cards/presets/packRegistry';
import type { ParallaxPackId } from '@/lib/parallax-cards/presets/sevenPacksCatalog';
import type { CardRarity, ParallaxCardItem } from '@/lib/parallax-cards/types';
import { splitCardTitle } from '@/lib/typography';
import { BoosterPackObject } from './BoosterPackObject';
import { ProgressiveThumb } from './ProgressiveThumb';
import '@/styles/album.css';

interface VaultArchiveViewProps {
  activePackId: ParallaxPackId;
  mode: AlbumFilter;
  setMode: (mode: AlbumFilter) => void;
  onOpenPackInShowcase: (packId: ParallaxPackId) => void;
  onOpenPackToUnpack: (packId: ParallaxPackId) => void;
  onInspectCard: (card: ParallaxCardItem, packId: ParallaxPackId) => void;
}

const rarities = [...new Set(UNIQUE_MASTER_CARDS.map(({ card }) => card.rarity))];
const total = UNIQUE_MASTER_CARDS.length;
const masters = new Map(UNIQUE_MASTER_CARDS.map(record => [cardKey(record.card), record]));
const allPrints = new Set([...CHARACTER_PACKS.map(pack => cardKey(pack.coverCard)), ...masters.keys()]);

const groupLabels: Record<PackFilterKind, string> = {
  all: '全部类型',
  character: '角色套组',
  theme: '主题合集',
};

const sortOptions = [
  { value: 'latest', label: '最新上架' },
  { value: 'name', label: '按名称' },
  { value: 'cards', label: '按卡数' },
];

function searchCards(query: string, rarity: 'ALL' | CardRarity, keys: Iterable<string>, pack?: EnrichedPackEntry) {
  const matches = new Set(filterMasterCards(query, rarity).map(({ card }) => cardKey(card)));
  if (query.trim()) {
    for (const edition of matchEditions(query)) {
      for (const card of edition.cards) {
        if (rarity === 'ALL' || card.rarity === rarity) matches.add(cardKey(card));
      }
    }
  }
  return Array.from(keys).flatMap(key => {
    const record = masters.get(key);
    if (!record || !matches.has(key)) return [];
    if (!pack) return [record];
    const card = pack.cards.find(item => cardKey(item) === key);
    return card ? [{ ...record, card, packId: pack.id }] : [];
  });
}

function FilterTools({ count, children }: { count: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <GlassButton className="album-filter-toggle" size="lg" icon={<Sliders />} iconPosition="start"
        aria-expanded={open} aria-controls="album-extra-filters" onClick={() => setOpen(!open)}>
        筛选{count > 0 && ` · ${count}`}
      </GlassButton>
      <div className="album-extra" id="album-extra-filters" data-open={open}>
        {children}
      </div>
    </>
  );
}

function AlbumSeal({ count }: { count: number }) {
  return (
    <span className="album-seal" aria-hidden="true">
      <svg viewBox="0 0 84 84">
        <circle cx="42" cy="42" r="38" fill="var(--print-sea)" stroke="var(--border-strong)" strokeWidth="4" />
        <circle cx="42" cy="42" r="38" fill="none" stroke="currentColor" strokeWidth="4"
          transform="rotate(-90 42 42)" pathLength={total} strokeDasharray={total}
          strokeDashoffset={total - count} strokeLinecap="round" />
      </svg>
      <BookOpen size="52%" variant="line-duo" trigger="parent" hover />
    </span>
  );
}

function PackShelfOrbit() {
  return (
    <svg className="album-pack-orbit" viewBox="0 0 320 320" fill="none" stroke="currentColor" aria-hidden="true">
      <g transform="translate(160 160)">
        <g opacity=".34">
          <circle r="134" />
          <circle r="142" strokeWidth=".65" />
          <circle r="126" strokeDasharray="1 6" />
          <ellipse rx="154" ry="52" transform="rotate(-24)" />
        </g>
        <g fill="var(--print-brass)" stroke="var(--print-paper)" strokeWidth="1.2">
          <path d="M-112-86l2.5 11 10 2.5-10 2.5-2.5 11-2.5-11-10-2.5 10-2.5z" />
          <path d="M116 64l2 8.5 8 2-8 2-2 8.5-2-8.5-8-2 8-2z" />
        </g>
      </g>
    </svg>
  );
}

function AlbumPack({ pack, current, count, preview, open }: {
  pack: EnrichedPackEntry;
  current: boolean;
  count: number;
  preview: () => void;
  open: () => void;
}) {
  const name = editionName(pack.id);
  const complete = count === pack.cards.length;
  const stageRef = useRef<HTMLSpanElement>(null);
  const frameRef = useRef(0);
  const [tilting, setTilting] = useState(false);

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  function handlePointerMove(event: PointerEvent<HTMLSpanElement>) {
    if (event.pointerType === 'touch' || event.buttons) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const node = stageRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
    const y = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
    if (!tilting) setTilting(true);
    cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() => {
      node.style.setProperty('--tilt-x', x.toFixed(3));
      node.style.setProperty('--tilt-y', y.toFixed(3));
    });
  }

  function resetTilt() {
    cancelAnimationFrame(frameRef.current);
    setTilting(false);
    const node = stageRef.current;
    if (!node) return;
    node.style.setProperty('--tilt-x', '0');
    node.style.setProperty('--tilt-y', '0');
  }

  return (
    <article
      className="album-pack"
      data-current={current || undefined}
      data-complete={complete || undefined}
    >
      <button type="button" className="album-preview" onClick={preview} aria-label={`查看套组 ${name}`}>
        <span
          ref={stageRef}
          className="album-pack-stage"
          data-tilting={tilting}
          aria-hidden="true"
          onPointerMove={handlePointerMove}
          onPointerLeave={resetTilt}
          onPointerCancel={resetTilt}
        >
          {current && <PackShelfOrbit />}
          <span className="album-pack-shadow" />
          <span className="album-pack-rig">
            <BoosterPackObject
              pack={pack}
              size="tile"
              cardCount={pack.cards.length}
              render3d
              interactiveSheen
              tilting={tilting}
            />
          </span>
        </span>
        <span className="album-pack-title">
          <span className="album-pack-name">{name}</span>
          {current && <span className="album-pack-badge">当前</span>}
        </span>
        <span className="album-pack-progress">
          <span className="album-pack-bar" aria-hidden="true">
            <span style={{ width: `${(count / pack.cards.length) * 100}%` }} />
          </span>
          <span className="album-pack-count">
            {complete && <Sparkle variant="fill" size={13} />}
            {complete ? '已集齐' : `${count} / ${pack.cards.length} 张`}
          </span>
        </span>
      </button>
      <GlassButton size="sm" icon={<Package />} iconPosition="start"
        className="album-open" onClick={open} aria-label={`拆包 ${name}`}>
        拆包
      </GlassButton>
    </article>
  );
}

type AlbumCardProps = Pick<VaultArchiveViewProps, 'onInspectCard' | 'onOpenPackToUnpack'> & {
  card: ParallaxCardItem;
  characterCn: string;
  sourcePackId: ParallaxPackId;
  hasCard: boolean;
  liked: boolean;
  favoritesMode: boolean;
  toggleFavorite: (card: ParallaxCardItem) => void;
};

const AlbumCard = memo(function AlbumCard({
  card, characterCn, sourcePackId, hasCard, liked, favoritesMode,
  onInspectCard, onOpenPackToUnpack, toggleFavorite,
}: AlbumCardProps) {
  const title = splitCardTitle(card.title).primary;
  return (
    <article className="album-card">
      <button type="button" className="album-inspect" data-kubai-trigger onClick={() => onInspectCard(card, sourcePackId)}
        aria-label={`查看 ${title}，${characterCn}，${card.rarity}，${card.code}，${hasCard ? '已获得' : '未获得'}`}>
        <span className="album-art">
          <ProgressiveThumb observeVisibility src={card.coverImageSrc ?? ''} className="album-print" alt="" />
          {hasCard && <span className="album-owned" aria-hidden="true"><Check size={15} strokeWidth={3} /></span>}
        </span>
        <span className="album-title">{title}</span>
        <span className="album-meta">
          {characterCn}<b data-rarity={card.rarity}>{card.rarity}</b>
        </span>
      </button>
      <button type="button" className="album-heart" aria-pressed={liked}
        aria-label={`${liked ? '移出心愿' : '加入心愿'} ${title}`}
        title={liked ? '移出心愿' : '加入心愿，提高抽中机会'} onClick={() => toggleFavorite(card)}>
        <Heart size={19} variant="solid-tint" />
      </button>
      {favoritesMode && !hasCard && (
        <GlassButton
          size="sm"
          icon={<Package />}
          iconPosition="start"
          className="album-open mt-3"
          onClick={() => onOpenPackToUnpack(sourcePackId)}
          aria-label={`去拆 ${editionName(sourcePackId)}，抽取 ${title}`}
        >
          去拆包
        </GlassButton>
      )}
    </article>
  );
});

export function VaultArchiveView({
  activePackId,
  mode,
  setMode,
  onOpenPackInShowcase,
  onOpenPackToUnpack,
  onInspectCard,
}: VaultArchiveViewProps) {
  const { owned, favorites, opened, persistent, toggleFavorite } = useCollection();
  const [query, setQuery] = useState('');
  const [rarity, setRarity] = useState<'ALL' | CardRarity>('ALL');
  const [packId, setPackId] = useState<'all' | ParallaxPackId>('all');
  const [group, setGroup] = useState<PackFilterKind>('all');
  const [order, setOrder] = useState<PackSortKind>('latest');
  const scroll = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLElement>(null);
  const removedWish = useRef<number | null>(null);

  const viewingPacks = mode === 'packs';
  const selected = !viewingPacks && packId !== 'all' ? getEnrichedPack(packId) : undefined;
  const counts = new Map(ENRICHED_PACKS.map(pack => [
    pack.id, pack.cards.filter(card => owned.has(cardKey(card))).length,
  ]));
  const incomplete = ENRICHED_PACKS.filter(pack => counts.get(pack.id) !== pack.cards.length);
  const completed = ENRICHED_PACKS.length - incomplete.length;
  const obtained = [...owned].filter(key => masters.has(key)).reverse();
  const recentWishes = [...favorites].filter(key => masters.has(key)).reverse();
  const wish = recentWishes.find(key => !owned.has(key));
  const wishPack = wish ? masters.get(wish)?.packId : undefined;
  const suggested = selected?.id ?? wishPack ?? incomplete.find(pack => pack.id === activePackId)?.id ?? incomplete[0]?.id ?? activePackId;

  const packSelectOptions = useMemo(
    () => [
      { value: 'all', label: '全部套组' },
      ...ENRICHED_PACKS.map(pack => ({
        value: pack.id,
        label: editionName(pack.id),
        group: pack.meta.collection,
      })),
    ],
    [],
  );

  const tabOptions = useMemo(
    () => [
      { value: 'all' as AlbumFilter, label: <span className="album-tab-label">全部<b>{total}</b></span> },
      { value: 'owned' as AlbumFilter, label: <span className="album-tab-label">已获得<b>{obtained.length}</b></span> },
      { value: 'favorites' as AlbumFilter, label: <span className="album-tab-label">心愿<b>{recentWishes.length}</b></span> },
      { value: 'packs' as AlbumFilter, label: <span className="album-tab-label">套组<b>{ENRICHED_PACKS.length}</b></span> },
    ],
    [obtained.length, recentWishes.length],
  );

  const packs = viewingPacks ? searchPacks(query, group, order) : [];
  const keys = mode === 'owned' ? obtained
    : mode === 'favorites' ? recentWishes
    : selected ? selected.cards.map(cardKey)
    : query.trim() ? masters.keys() : allPrints;
  const cards = viewingPacks ? [] : searchCards(query, rarity, keys, selected);
  const empty = viewingPacks ? !packs.length : !cards.length;
  const filtered = !!query.trim() || (viewingPacks ? group !== 'all' : !!selected || rarity !== 'ALL');
  const filterCount = viewingPacks ? Number(group !== 'all') : Number(!!selected) + Number(rarity !== 'ALL');
  const noWishes = mode === 'favorites' && !recentWishes.length;
  const noCards = mode === 'owned' && !obtained.length;

  useLayoutEffect(() => {
    const view = scroll.current;
    if (!view) return;
    const top = header.current?.offsetHeight ?? 0;
    if (view.scrollTop >= top && !noWishes && !noCards) view.scrollTop = top;
  }, [mode, query, rarity, packId, group, order, noWishes, noCards]);

  useLayoutEffect(() => {
    const index = removedWish.current;
    if (index === null || !scroll.current) return;
    removedWish.current = null;
    const hearts = scroll.current.querySelectorAll<HTMLButtonElement>('.album-heart');
    const next = hearts[Math.min(index, hearts.length - 1)] ?? scroll.current.querySelector<HTMLButtonElement>('.album-empty button');
    next?.focus();
  }, [favorites]);

  function resetFilters(resetMode = true) {
    setQuery('');
    setGroup('all');
    setPackId('all');
    setRarity('ALL');
    if (resetMode && (noWishes || noCards)) setMode('all');
  }

  return (
    <div className="album-scroll glass-scroll" ref={scroll}>
      <section className="album" aria-label="我的卡册">
        <header className="album-header" ref={header}>
          <AlbumSeal count={obtained.length} />
          <h1>我的卡册</h1>
          <p className="album-progress">
            <span>已获得 <b><GlassCounter value={obtained.length} /></b> / {total} 张</span>
            <span>集齐 <b><GlassCounter value={completed} /></b> / {ENRICHED_PACKS.length} 套</span>
          </p>
          <p className="album-hint">
            {obtained.length === total ? '全卡收集达成' :
              opened ? `已拆 ${opened} 包` : '拆开卡包，点亮喜欢的心愿卡'}
          </p>
          <a className="print-link album-index" href="/?view=prints" aria-label="浏览人物图册">
            人物图册 <ChevronRight size={15} />
          </a>
          <GlassButton
            size="lg"
            material="tinted"
            className="album-cta bg-[#2462eb] text-white dark:bg-[#ffcf58] dark:text-[#132d5a]"
            icon={<Package />}
            iconPosition="start"
            onClick={() => onOpenPackToUnpack(suggested)}
            title={`拆包 ${editionName(suggested)}`}
          >
            去拆包
          </GlassButton>
        </header>
        {!persistent && <p role="status" className="album-persist-warn">浏览器无法保存进度，关闭页面后本次收集记录会丢失。</p>}

        <div className="album-toolbar">
          <div className="album-tabs-wrap">
            <GlassTabs<AlbumFilter>
              aria-label="浏览卡册"
              size="lg"
              value={mode}
              onValueChange={id => {
                if (viewingPacks !== (id === 'packs')) resetFilters(false);
                setMode(id);
              }}
              options={tabOptions}
              highlightClassName="bg-white/95 text-[#154fc8] shadow-xs dark:bg-white/16 dark:text-[#85ceff]"
            />
          </div>

          <div className="album-filters">
            <GlassInput
              size="lg"
              type="search"
              value={query}
              onValueChange={setQuery}
              start={<Search />}
              clearLabel="清空搜索"
              placeholder={viewingPacks ? '搜索套组' : '搜索卡牌'}
              enterKeyHint="search"
              aria-label={viewingPacks ? '搜索套组' : '搜索卡牌'}
              className="album-glass-search w-[clamp(172px,17vw,240px)]"
            />

            <FilterTools count={filterCount}>
              {viewingPacks ? (
                <>
                  <GlassMenu>
                    <GlassMenuTrigger className="album-menu-trigger px-4">
                      <Sliders />
                      <span>{groupLabels[group]}</span>
                      <ChevronDown className="opacity-60" />
                    </GlassMenuTrigger>
                    <GlassMenuContent align="end" className="min-w-44">
                      <GlassMenuGroup>
                        <GlassMenuLabel>套组类型</GlassMenuLabel>
                        <GlassMenuRadioGroup value={group} onValueChange={val => setGroup(val as PackFilterKind)}>
                          <GlassMenuRadioItem closeOnSelect value="all">全部类型</GlassMenuRadioItem>
                          <GlassMenuRadioItem closeOnSelect value="character">角色套组</GlassMenuRadioItem>
                          <GlassMenuRadioItem closeOnSelect value="theme">主题合集</GlassMenuRadioItem>
                        </GlassMenuRadioGroup>
                      </GlassMenuGroup>
                    </GlassMenuContent>
                  </GlassMenu>

                  <GlassSelect
                    label="套组排序"
                    options={sortOptions}
                    value={order}
                    onValueChange={val => setOrder((val as PackSortKind) ?? 'latest')}
                    className="album-glass-select w-[136px] gap-0 [&>:first-child]:sr-only"
                  />
                </>
              ) : (
                <>
                  <GlassSelect
                    label="筛选套组"
                    search="搜索套组"
                    empty="没有匹配套组"
                    options={packSelectOptions}
                    value={packId}
                    onValueChange={val => setPackId((val as 'all' | ParallaxPackId) ?? 'all')}
                    className="album-glass-select w-[184px] gap-0 [&>:first-child]:sr-only"
                  />

                  <GlassMenu>
                    <GlassMenuTrigger className="album-menu-trigger px-4">
                      <span>{rarity === 'ALL' ? '稀有度' : rarity}</span>
                      <ChevronDown className="opacity-60" />
                    </GlassMenuTrigger>
                    <GlassMenuContent align="end" className="min-w-40">
                      <GlassMenuGroup>
                        <GlassMenuLabel>筛选稀有度</GlassMenuLabel>
                        <GlassMenuRadioGroup value={rarity} onValueChange={val => setRarity(val as 'ALL' | CardRarity)}>
                          <GlassMenuRadioItem closeOnSelect value="ALL">全部稀有度</GlassMenuRadioItem>
                          {rarities.map(value => (
                            <GlassMenuRadioItem closeOnSelect key={value} value={value}>{value}</GlassMenuRadioItem>
                          ))}
                        </GlassMenuRadioGroup>
                      </GlassMenuGroup>
                    </GlassMenuContent>
                  </GlassMenu>
                </>
              )}
            </FilterTools>
          </div>
        </div>

        <div className={filtered && !empty ? 'album-results' : 'sr-only'}>
          <span role="status">{viewingPacks ? `${packs.length} 个套组` : `${cards.length} 张卡牌`}</span>
          {filtered && !empty && (
            <GlassButton size="sm" icon={<X />} iconPosition="start" onClick={() => resetFilters()}>
              清除筛选
            </GlassButton>
          )}
        </div>

        {empty ? (
          <section className="album-empty" data-kubai-trigger>
            {noWishes ? <Heart /> : noCards ? <Layers /> : <Search />}
            <h2>{noWishes ? '还没有心愿卡' : noCards ? '还没获得卡牌' : '没有匹配的结果'}</h2>
            <p>{noWishes ? '点亮卡旁的爱心，就能在这里找到它。' :
              noCards ? '拆开卡包或完成翻牌挑战，收集喜欢的卡牌。' : '换个关键词，或清除筛选再试试。'}</p>
            <GlassButton
              size="md"
              className="mt-3"
              onClick={noCards ? () => onOpenPackToUnpack(suggested) : () => resetFilters()}
            >
              {noCards ? '拆第一包' : noWishes ? '挑选心愿卡' : '清除筛选'}
            </GlassButton>
          </section>
        ) : viewingPacks ? (
          <div className="album-grid album-packs">
            {packs.map(pack => (
              <AlbumPack key={pack.id} pack={pack} current={pack.id === activePackId}
                count={counts.get(pack.id) ?? 0} preview={() => onOpenPackInShowcase(pack.id)}
                open={() => onOpenPackToUnpack(pack.id)} />
            ))}
          </div>
        ) : (
          <div className="album-grid" onClickCapture={mode === 'favorites' ? event => {
            if (event.detail !== 0) return;
            const heart = document.activeElement;
            if (heart?.matches('.album-heart') && heart.contains(event.target as Node)) {
              removedWish.current = Array.from(event.currentTarget.querySelectorAll('.album-heart')).indexOf(heart);
            }
          } : undefined}>
            {cards.map(({ card, characterCn, packId: sourcePackId }) => {
              const key = cardKey(card);
              return (
                <AlbumCard
                  key={key}
                  card={card}
                  characterCn={characterCn}
                  sourcePackId={sourcePackId}
                  hasCard={owned.has(key)}
                  liked={favorites.has(key)}
                  favoritesMode={mode === 'favorites'}
                  onInspectCard={onInspectCard}
                  onOpenPackToUnpack={onOpenPackToUnpack}
                  toggleFavorite={toggleFavorite}
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
