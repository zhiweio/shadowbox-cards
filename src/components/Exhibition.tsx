import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useMediaQuery } from '@/lib/useMediaQuery';
import {
  ArrowLeftRight, ChevronDown, ChevronLeft, ChevronRight, Dot, Expand, GalleryHorizontalEnd,
  Heart, LayoutGrid, Package, Scan, Shuffle, Sparkle, ToggleIcon,
} from "./Icons";
import {
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
} from "@/components/liquid-glass";
import { cardKey, useCollection } from "@/lib/collection";
import { useCardBack } from "@/lib/cardBacks";
import { characterFor, editionEnglish, editionName } from "@/lib/editions";
import { CHARACTER_PACKS, UNIQUE_MASTER_CARDS } from "@/lib/parallax-cards/presets/packRegistry";
import { defaultParallaxFoley as foley } from "@/lib/parallax-cards/audio/packFoleySynth";
import { FoilPrint, Spark } from "./FoilPrint";
import { Tooltip } from "./Tooltip";
import "@/styles/exhibition.css";
import type { EnrichedPackEntry } from '@/lib/parallax-cards/presets/packRegistry';
import type { Layout } from '@/lib/navigation';

interface ExhibitionProps {
  pack: EnrichedPackEntry;
  index: number;
  layout: Layout;
  hidden: boolean;
  paused: boolean;
  stereo: boolean;
  printed: boolean;
  gyro: boolean;
  onLayout: (layout: Layout) => void;
  onSelect: (index: number) => void;
  onInspect: (index: number) => void;
  onUnpack: () => void;
  onChoosePack: () => void;
  onHide: () => void;
}

const formatIndex = (n: number) => String(n).padStart(2, '0');
const wrap = (n: number, total: number) => ((n % total) + total) % total;
const COMPACT_STAGE_QUERY = '(max-width: 800px), (max-height: 530px) and (orientation: landscape)';

type DragState = { start: number; y: number; id: number; time: number; moved: boolean };

export function Exhibition({
  pack, index, layout, hidden, paused, stereo, printed, gyro,
  onLayout, onSelect, onInspect, onUnpack, onChoosePack, onHide,
}: ExhibitionProps) {
  const cards = pack.cards;
  const n = cards.length;
  const grid = layout === 'grid';
  const card = cards[index];
  const activeBack = useCardBack(card);
  const characterId = characterFor(card).id;
  const packId: string = pack.id;
  const seriesQuery = packId === 'swim' || packId === 'poster' ? '&series=' + packId : '';
  const album = '/?view=prints&pack=' + characterId + '&card=' + card.code + seriesQuery;
  const [back, setBack] = useState(false);
  const [gridBack, setGridBack] = useState<number | null>(null);
  const { favorites, owned, toggleFavorite } = useCollection();
  const wished = favorites.has(cardKey(card));
  const count = cards.filter(item => owned.has(cardKey(item))).length;
  const compact = useMediaQuery(COMPACT_STAGE_QUERY);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const enableTilt = stereo && !paused && !reducedMotion;
  const row = useRef<HTMLDivElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  const drag = useRef<DragState | null>(null);
  const suppressClick = useRef(false);
  const [srNotice, setSrNotice] = useState('');
  const focusPending = useRef(false);
  const turn = useRef(0);

  useEffect(() => {
    setBack(false);
    setGridBack(null);
    if (focusPending.current) {
      if (grid) wall.current?.querySelectorAll('button')[index]?.focus();
      else row.current?.querySelector<HTMLButtonElement>('[aria-current]')?.focus({ preventScroll: true });
      focusPending.current = false;
    }
    setSrNotice('');
  }, [index, layout]);

  function step(by: number) {
    if (by === 0) return;
    focusPending.current = !!row.current?.contains(document.activeElement);
    turn.current += Math.floor((index + by) / n);
    onSelect(wrap(index + by, n));
    foley.playCardSwipe(.45, Math.sign(by) * .32);
    setSrNotice('');
  }

  function flip() {
    setSrNotice('');
    setBack(!back);
    foley.playInspectPop();
  }

  useEffect(() => {
    if (!srNotice) return;
    const timeout = window.setTimeout(() => setSrNotice(''), 2800);
    return () => window.clearTimeout(timeout);
  }, [srNotice]);

  function wish() {
    const alreadyOwned = owned.has(cardKey(card));
    const saved = toggleFavorite(card);
    if (!wished) foley.playShimmer(false);
    else foley.playDropBack();
    const action = wished ? '已移出心愿' : alreadyOwned ? '已加入心愿' : '已加入心愿 · 抽取权重 3 倍';
    setSrNotice(saved ? action : action + ' · 仅本次有效');
  }

  useEffect(() => {
    if (paused) return;
    function keydown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || event.isComposing) return;
      const key = event.key.toLowerCase();
      if (event.repeat && !key.startsWith('arrow')) return;
      if (key === 'g') {
        focusPending.current = true;
        onLayout(grid ? 'carousel' : 'grid');
        event.preventDefault();
        return;
      }
      if (grid) {
        if (!wall.current?.contains(document.activeElement)) return;
        const buttons = Array.from(wall.current.querySelectorAll('button'));
        const current = buttons.findIndex(button => button === document.activeElement);
        if (current < 0) return;
        if (key === 'f') {
          setGridBack(gridBack === current ? null : current);
          foley.playInspectPop();
        } else if (key.startsWith('arrow')) {
          const nextRow = buttons.findIndex(button => button.offsetTop !== buttons[0].offsetTop);
          const columns = nextRow === -1 ? n : nextRow;
          const offset = key === 'arrowleft' ? -1 : key === 'arrowright' ? 1 : key === 'arrowup' ? -columns : columns;
          buttons[current + offset]?.focus();
        } else return;
        event.preventDefault();
        return;
      }
      switch (key) {
        case 'arrowleft': step(-1); break;
        case 'arrowright': step(1); break;
        case 'f': flip(); break;
        case 'enter':
          if (event.target instanceof Element && event.target.closest('button,a')) return;
          onInspect(index);
          break;
        default: return;
      }
      event.preventDefault();
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  });

  const wheel = useRef({ time: 0, amount: 0, lockedUntil: 0 });
  function scroll(event: React.WheelEvent) {
    if (event.ctrlKey || event.metaKey) return;
    const value = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const now = performance.now();
    const w = wheel.current;
    if (now - w.time > 150 || value * w.amount < 0) w.amount = 0;
    w.time = now;
    if (now < w.lockedUntil) return;
    w.amount += event.deltaMode === 1 ? value * 30 : value;
    if (Math.abs(w.amount) < 48) return;
    step(Math.sign(w.amount));
    w.amount = 0;
    w.lockedUntil = now + 420;
  }

  function start(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    drag.current = { start: e.clientX, y: e.clientY, time: performance.now(), id: e.pointerId, moved: false };
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.start;
    if (!d.moved && Math.abs(dx) < Math.max(7, Math.abs(e.clientY - d.y))) return;
    if (!d.moved) {
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.dataset.drag = 'true';
    }
    const cardWidth = e.currentTarget.querySelector<HTMLElement>('[aria-current]')!.offsetWidth;
    const fraction = Math.min(1, Math.max(-1, dx / (cardWidth * .75)));
    e.currentTarget.style.setProperty('--drag', String(fraction));
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    e.currentTarget.style.removeProperty('--drag');
    delete e.currentTarget.dataset.drag;
    if (e.type !== 'pointerup') return;
    const dx = e.clientX - d.start;
    if (!d.moved && Math.abs(dx) < Math.max(7, Math.abs(e.clientY - d.y))) return;
    suppressClick.current = true;
    const limit = Math.min(62, window.innerWidth * .11);
    if (Math.abs(dx) > limit || Math.abs(dx) > 17 && performance.now() - d.time < 230) step(-Math.sign(dx));
  }

  const radius = Math.min(3, Math.floor((n - 1) / 2));
  const slots = Array.from({ length: 2 * radius + 1 }, (_, i) => i - radius);
  const pagerWindow = compact ? 9 : 15;
  const pagerWindowed = n > pagerWindow;
  const pagerHalf = Math.floor(pagerWindow / 2);
  const pagerStart = Math.max(0, Math.min(index - pagerHalf, n - pagerWindow));
  const modeHint = grid ? '切换轮播' : '切换展墙';
  const flipLabel = back ? '翻回正面' : '翻看卡背';
  const wishLabel = wished ? '移出心愿' : '加入心愿';
  const controlSize = compact ? 'md' : 'lg';
  const iconSquare = compact ? 'w-10 !px-0' : 'w-12 !px-0';

  return (
    <section className="exhibition" data-layout={layout} aria-label="卡牌展厅">
      {!hidden && <div className="edition-heading">
        <h1>
          <button data-kubai-trigger onClick={onChoosePack} aria-haspopup="dialog" aria-label={'切换卡包，当前为' + editionName(pack.id)}>
            <span className="heading-rule"><Spark/></span>
            <span className="edition-title">{editionName(pack.id)}<ChevronDown size={19} strokeWidth={2}/></span>
            <span className="heading-rule"><Spark/></span>
          </button>
        </h1>
        <p className="edition-subtitle">
          <span lang="en">{editionEnglish(pack.id)}</span>
          {srNotice && <span className="wish-note" key={srNotice} aria-hidden="true">{srNotice}</span>}
        </p>
        <nav className="exhibition-links" aria-label="浏览所有卡牌">
          <a className="print-link" href="/?view=vault">全部 {UNIQUE_MASTER_CARDS.length} 张 <ChevronRight size={14}/></a>
          <a className="print-link" href={album}>人物图册 · {CHARACTER_PACKS.length} 人 <ChevronRight size={14}/></a>
        </nav>
      </div>}
      {grid ? (
        <div className="exhibition-scroll vault-scroll">
          <div className="print-grid" ref={wall}>
            {cards.map((value, i) => (
              <button key={value.id} className="print-slot" onClick={() => onInspect(i)}
                aria-label={'放大查看 ' + characterFor(value).cn + ' ' + value.title}>
                <FoilPrint card={value} printed={printed} center lazy stereo={enableTilt} flipped={gridBack === i} gyro={false}/>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="carousel-stage"
          onPointerDownCapture={event => {
            if (event.isPrimary && event.button === 0) suppressClick.current = false;
          }}
          onClickCapture={event => {
            // Touch release can synthesize a click on a different card or a stage arrow.
            if (!suppressClick.current || event.detail === 0) return;
            suppressClick.current = false;
            event.preventDefault();
            event.stopPropagation();
          }}>
          <div className="star-water" aria-hidden><i/><i/><i/><Spark/><Spark/></div>
          <div ref={row} className="fan" role="group" aria-roledescription="轮播" aria-label="当前卡包"
            onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish}
            onWheel={scroll}>
            {slots.map(offset => {
              const i = wrap(index + offset, n);
              const item = cards[i];
              const center = offset === 0;
              const outside = Math.abs(offset) > 2;
              const name = characterFor(item).cn;
              const className = 'print-slot pos-' + Math.abs(offset);
              const style = {
                '--side': Math.sign(offset),
                '--print-image': 'url("' + item.coverImageSrc + '")',
                '--reverse-bg': center ? activeBack.palette.stock : undefined,
              } as CSSProperties;
              return (
                <button className={className} data-right={offset > 0} key={turn.current * n + index + offset}
                  aria-current={center || undefined} aria-hidden={outside} tabIndex={center ? 0 : -1}
                  aria-label={center ? '放大查看 ' + name + ' ' + item.title : '切换到 ' + name + ' ' + item.title}
                  style={style} onClick={() => center ? onInspect(i) : step(offset)}>
                  <FoilPrint card={item} center={center} printed={printed} stereo={enableTilt}
                    gyro={gyro} flipped={center && back}/>
                  {center && !paused && <><Spark className="star-tip"/><Spark className="star-tail"/></>}
                </button>
              );
            })}
          </div>
          {!hidden && <>
            <div className="stage-arrow-slot prev">
              <GlassButton size={controlSize} aria-label="上一张" className={iconSquare} onClick={() => step(-1)}>
                <ChevronLeft strokeWidth={1.7}/>
              </GlassButton>
            </div>
            <div className="stage-arrow-slot next">
              <GlassButton size={controlSize} aria-label="下一张" className={iconSquare} onClick={() => step(1)}>
                <ChevronRight strokeWidth={1.7}/>
              </GlassButton>
            </div>
          </>}
        </div>
      )}
      <div className="sr-only" aria-live="polite" aria-atomic>
        {`${characterFor(card).cn}，${card.title}，第 ${index + 1} 张，共 ${n} 张`}
      </div>
      <div className="sr-only" role="status">{srNotice}</div>
      {!hidden && <div className="stage-foot">
        {!grid && <div className="stage-status">
          <div className="star-pages" role="group" aria-label="选择卡牌">
            <span>{formatIndex(index + 1)}</span>
            <div className="page-points" data-windowed={pagerWindowed || undefined}>
              {cards.map((item, i) => (
                <button key={item.id} aria-label={'第 ' + (i+1) + ' 张，' + characterFor(item).cn} aria-current={i === index || undefined}
                  data-outside={pagerWindowed && (i < pagerStart || i >= pagerStart + pagerWindow)}
                  data-more={pagerWindowed && ((i === pagerStart && i > 0) || (i === pagerStart + pagerWindow - 1 && i < n - 1))}
                  onClick={() => {
                    const diff = i - index;
                    step(Math.abs(diff) > n / 2 ? diff - Math.sign(diff) * n : diff);
                  }}>
                  {i === index ? <Sparkle size={16} variant="fill" hover/> : <Dot/>}
                </button>
              ))}
            </div>
            <span>{formatIndex(n)}</span>
          </div>
        </div>}

        <div className="stage-commands">
          {!grid && (
            <Tooltip label={wishLabel} side="top">
              <GlassButton
                size={controlSize}
                aria-label={wishLabel}
                aria-pressed={wished}
                className={`wish-action ${iconSquare} ${wished ? 'glass-heart-active' : ''}`}
                onClick={wish}
              >
                <Heart variant="solid-tint"/>
              </GlassButton>
            </Tooltip>
          )}
          <GlassButton
            size={controlSize}
            material="tinted"
            className="launch-pack bg-[#2462eb] text-white dark:bg-[#ffcf58] dark:text-[#132d5a]"
            icon={<Package />}
            iconPosition="start"
            onClick={onUnpack}
          >
            拆开卡包
          </GlassButton>
          {!grid && (
            <Tooltip label={flipLabel} shortcut="F" side="top">
              <GlassButton
                size={controlSize}
                aria-label={flipLabel}
                aria-pressed={back}
                className={`${iconSquare} ${back ? 'glass-pill-active' : ''}`}
                onClick={flip}
              >
                <ArrowLeftRight />
              </GlassButton>
            </Tooltip>
          )}
        </div>

        <div className="stage-controls">
          {compact ? (
            <GlassButton
              size="md"
              className="choose-edition-compact w-10 !px-0"
              aria-label={'切换卡包，已收集 ' + count + ' / ' + n}
              aria-haspopup="dialog"
              onClick={onChoosePack}
            >
              <span className="mini-set" aria-hidden>
                {pack.previewCovers.map((src, i) => <img key={i} alt="" src={src}/>)}
              </span>
            </GlassButton>
          ) : (
            <GlassButton
              size="lg"
              className="choose-edition !pl-2 !pr-3.5"
              aria-label={'切换卡包，已收集 ' + count + ' / ' + n}
              aria-haspopup="dialog"
              onClick={onChoosePack}
            >
              <span className="mini-set" aria-hidden>
                {pack.previewCovers.map((src, i) => <img key={i} alt="" src={src}/>)}
              </span>
              <span className="choose-edition-meta">
                <strong>切换卡包</strong>
                <span>已收集 {count} / {n}</span>
              </span>
              <ChevronDown className="opacity-65"/>
            </GlassButton>
          )}

          {compact ? (
            <GlassButton
              size="md"
              className="w-10 !px-0"
              aria-label={modeHint}
              onClick={() => onLayout(grid ? 'carousel' : 'grid')}
            >
              <ToggleIcon active={grid} on={GalleryHorizontalEnd} off={LayoutGrid}/>
            </GlassButton>
          ) : (
            <GlassButtonGroup aria-label="展厅视图工具" size="lg">
              {!grid && (
                <GlassButtonGroupItem
                  reveal="随机"
                  onClick={() => step(1 + Math.floor(Math.random() * (n - 1)))}
                >
                  <Shuffle />
                </GlassButtonGroupItem>
              )}
              <GlassButtonGroupItem
                reveal={grid ? '轮播' : '展墙'}
                onClick={() => onLayout(grid ? 'carousel' : 'grid')}
              >
                <ToggleIcon active={grid} on={GalleryHorizontalEnd} off={LayoutGrid}/>
              </GlassButtonGroupItem>
              {!grid && (
                <GlassButtonGroupItem
                  reveal="放大"
                  onClick={() => onInspect(index)}
                >
                  <Scan />
                </GlassButtonGroupItem>
              )}
              <GlassButtonGroupItem
                reveal="纯净"
                onClick={onHide}
              >
                <Expand />
              </GlassButtonGroupItem>
            </GlassButtonGroup>
          )}
        </div>
      </div>}
    </section>
  );
}
