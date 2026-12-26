import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Heart, Layers, PackageOpen, Search, X } from 'lucide-react';
import { cardKey, useCollection } from '@/lib/collection';
import { editionName, matchEditions, searchPacks } from '@/lib/editions';
import type { AlbumFilter } from '@/lib/navigation';
import {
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

function AlbumSeal({ count }: { count: number }) {
  return (
    <svg className="album-seal" viewBox="0 0 84 84" aria-hidden="true">
      <circle cx="42" cy="42" r="38" fill="var(--surface-1)" stroke="var(--border-strong)" strokeWidth="4" />
      <circle cx="42" cy="42" r="38" fill="none" stroke="currentColor" strokeWidth="4"
        transform="rotate(-90 42 42)" pathLength={total} strokeDasharray={total}
        strokeDashoffset={total - count} strokeLinecap="round" />
      <circle cx="42" cy="42" r="33" fill="var(--print-sea)" />
      <path d="M13 57Q20 45 30 52Q32 47 41 48T53 57Q61 48 71 57A33 33 0 0 1 13 57Z" fill="var(--print-paper)" />
      <path d="M17 55Q29 54 49 42T70 21" fill="none" stroke="var(--print-wax)" strokeWidth="4" strokeLinecap="round" />
      <path d="M42 13 47 30 63 36 47 42 42 60 36 42 20 36 36 30Z" fill="var(--print-brass)" />
      <path d="M42 13V36H63L47 42 42 60V36H20L36 30Z" fill="var(--print-paper)" />
      <path d="M26 17 28 22 33 24 28 26 26 31 24 26 19 24 24 22Z" fill="var(--print-brass)" />
      <circle cx="61" cy="46" r="2" fill="var(--print-paper)" />
    </svg>
  );
}

function FilterSelect<T extends string>({ label, value, change, children }: {
  label: string;
  value: T;
  change: (value: T) => void;
  children: ReactNode;
}) {
  return (
    <label className="album-select">
      <select aria-label={label} value={value} onChange={event => change(event.target.value as T)}>
        {children}
      </select>
      <ChevronDown size={15} aria-hidden="true" />
    </label>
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
  return (
    <article className="album-pack">
      <button type="button" className="album-preview" onClick={preview} aria-label={`查看套组 ${name}`}>
        <span className="album-fan" aria-hidden="true">
          {pack.previewCovers.map((src, i) => (
            <ProgressiveThumb className="album-print" key={i} src={src} alt="" />
          ))}
        </span>
        <span className="album-pack-title">
          {name}
          {current && <span>当前</span>}
        </span>
        <span className="album-pack-progress">
          <span aria-hidden="true"><span style={{ width: `${count / pack.cards.length * 100}%` }} /></span>
          {complete ? '已集齐' : `${count} / ${pack.cards.length} 张`}
        </span>
      </button>
      <button type="button" className="sky-glass album-open" onClick={open} aria-label={`拆包 ${name}`}>
        <PackageOpen size={16} aria-hidden="true" />拆包
      </button>
    </article>
  );
}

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
  const search = useRef<HTMLInputElement>(null);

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
  const suggested = selected?.id ?? wishPack ?? incomplete.find(pack => pack.id === activePackId)?.id
    ?? incomplete[0]?.id ?? activePackId;

  const filters: [AlbumFilter, string, number][] = [
    ['all', '全部卡牌', total],
    ['owned', '已获得', obtained.length],
    ['favorites', '心愿', recentWishes.length],
    ['packs', '套组', ENRICHED_PACKS.length],
  ];
  const packs = viewingPacks ? searchPacks(query, group, order) : [];
  const firstPack = selected ?? getEnrichedPack(activePackId);
  const keys = mode === 'owned' ? obtained
    : mode === 'favorites' ? recentWishes
    : new Set([...firstPack.cards.map(cardKey), ...masters.keys()]);
  const cards = viewingPacks ? [] : searchCards(query, rarity, keys, selected);
  const empty = viewingPacks ? !packs.length : !cards.length;
  const filtered = !!query.trim() || (viewingPacks ? group !== 'all' : !!selected || rarity !== 'ALL');
  const noWishes = mode === 'favorites' && !recentWishes.length;
  const noCards = mode === 'owned' && !obtained.length;

  useLayoutEffect(() => {
    const view = scroll.current;
    if (!view) return;
    const top = header.current?.offsetHeight ?? 0;
    const typing = document.activeElement === search.current && matchMedia('(hover: none)').matches;
    view.scrollTop = (typing || view.scrollTop >= top) && !noWishes && !noCards ? top : 0;
  }, [mode, query, rarity, packId, group, order, noWishes, noCards]);

  function resetFilters(resetMode = true) {
    setQuery('');
    setGroup('all');
    setPackId('all');
    setRarity('ALL');
    if (resetMode && (noWishes || noCards)) setMode('all');
  }

  return (
    <div className="album-scroll" ref={scroll}>
      <section className="album" aria-label="我的卡册">
        <header className="album-header" ref={header}>
          <AlbumSeal count={obtained.length} />
          <div className="album-heading">
            <h1>我的卡册</h1>
            <p>
              已获得 <b>{obtained.length}</b> / {total} 张
              <span>集齐 <b>{completed}</b> 套</span>
            </p>
          </div>
          <p className="album-hint">
            {obtained.length === total ? '全卡收集达成' :
              mode === 'favorites' && wishPack ? '未获得的心愿卡更容易抽中' :
              opened ? `已拆 ${opened} 包` : '点亮爱心，让心愿卡更容易抽中'}
          </p>
          <button type="button" className="sky-primary album-cta" onClick={() => onOpenPackToUnpack(suggested)}
            title={`拆包 ${editionName(suggested)}`}>
            <PackageOpen size={18} aria-hidden="true" />去拆包
          </button>
        </header>
        {!persistent && <p role="status">浏览器无法保存进度，关闭页面后本次收集记录会丢失。</p>}

        <div className="album-toolbar">
          <div className="album-tabs" role="group" aria-label="浏览卡册">
            {filters.map(([id, label, count]) => (
              <button key={id} type="button" aria-pressed={mode === id}
                onClick={() => {
                  if (viewingPacks !== (id === 'packs')) resetFilters(false);
                  setMode(id);
                }}>
                {label}<span>{count}</span>
              </button>
            ))}
          </div>
          <div className="album-filters">
            <form className="album-search" role="search" onSubmit={event => {
              event.preventDefault();
              search.current?.blur();
            }}>
              <Search size={17} aria-hidden="true" />
              <input ref={search} type="search" value={query} onChange={event => setQuery(event.target.value)}
                placeholder={viewingPacks ? '搜索套组' : '搜索卡牌'} enterKeyHint="search"
                title={viewingPacks ? '按套组、角色或编号搜索' : '按卡名、角色或编号搜索'}
                aria-label={viewingPacks ? '搜索套组' : '搜索卡牌'} />
              {query && (
                <button type="button" aria-label="清空搜索" onClick={() => {
                  setQuery('');
                  search.current?.focus();
                }}><X size={16} aria-hidden="true" /></button>
              )}
            </form>
            {viewingPacks ? (
              <>
                <FilterSelect label="套组类型" value={group} change={setGroup}>
                  <option value="all">全部类型</option>
                  <option value="character">角色套组</option>
                  <option value="theme">主题合集</option>
                </FilterSelect>
                <FilterSelect label="套组排序" value={order} change={setOrder}>
                  <option value="latest">最新上架</option>
                  <option value="name">按名称</option>
                  <option value="cards">按卡数</option>
                </FilterSelect>
              </>
            ) : (
              <>
                <FilterSelect label="筛选套组" value={packId} change={setPackId}>
                  <option value="all">全部套组</option>
                  {ENRICHED_PACKS.map(pack => (
                    <option value={pack.id} key={pack.id}>{editionName(pack.id)}</option>
                  ))}
                </FilterSelect>
                <FilterSelect label="筛选稀有度" value={rarity} change={setRarity}>
                  <option value="ALL">稀有度</option>
                  {rarities.map(value => <option key={value}>{value}</option>)}
                </FilterSelect>
              </>
            )}
          </div>
        </div>

        <div className={filtered && !empty ? 'album-results' : 'sr-only'}>
          <span role="status">{viewingPacks ? `${packs.length} 个套组` : `${cards.length} 张卡牌`}</span>
          {filtered && !empty && (
            <button type="button" onClick={() => resetFilters()}><X size={14} aria-hidden="true" />清除筛选</button>
          )}
        </div>
        {empty ? (
          <section className="album-empty">
            {noWishes ? <Heart /> : noCards ? <Layers /> : <Search />}
            <h2>{noWishes ? '还没有心愿卡' : noCards ? '还没获得卡牌' : '没有匹配的结果'}</h2>
            <p>{noWishes ? '点亮卡旁的爱心，拆包时更容易抽到它。' :
              noCards ? '拆包或完成翻牌挑战，新卡会自动入册。' : '换个关键词，或清除筛选再试试。'}</p>
            <button type="button" className="sky-glass" onClick={noCards ? () => onOpenPackToUnpack(suggested) : () => resetFilters()}>
              {noCards ? '拆第一包' : noWishes ? '挑选心愿卡' : '清除筛选'}
            </button>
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
          <div className="album-grid">
            {cards.map(({ card, characterCn, packId }) => {
              const key = cardKey(card);
              const hasCard = owned.has(key);
              const liked = favorites.has(key);
              const title = splitCardTitle(card.title).primary;
              return (
                <article key={key} className="album-card">
                  <button type="button" className="album-inspect" onClick={() => onInspectCard(card, packId)}
                    aria-label={`查看 ${title}，${characterCn}，${card.rarity}，${card.code}，${hasCard ? '已获得' : '未获得'}`}>
                    <span className="album-art">
                      <ProgressiveThumb src={card.coverImageSrc ?? ''} className="album-print" alt="" />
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
                    <Heart size={19} fill={liked ? 'currentColor' : 'none'} aria-hidden="true" />
                  </button>
                  {mode === 'favorites' && !hasCard && (
                    <button type="button" className="sky-glass album-open" onClick={() => onOpenPackToUnpack(packId)}
                      aria-label={`去拆 ${editionName(packId)}，抽取 ${title}`}>
                      <PackageOpen size={16} aria-hidden="true" />去拆包
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
