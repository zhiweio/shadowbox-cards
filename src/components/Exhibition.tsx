import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import {
  ArrowLeftRight, ChevronDown, ChevronLeft, ChevronRight, Dot, Expand, GalleryHorizontalEnd,
  Heart, LayoutGrid, Package, Scan, Shuffle, Sparkle, ToggleIcon,
} from "./Icons";
import { cardKey, useCollection } from "@/lib/collection";
import { characterFor, editionEnglish, editionName } from "@/lib/editions";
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

type DragState = { start: number; y: number; id: number; time: number; moved: boolean };

export function Exhibition({
  pack, index, layout, hidden, paused, stereo, printed, gyro,
  onLayout, onSelect, onInspect, onUnpack, onChoosePack, onHide,
}: ExhibitionProps) {
  const cards = pack.cards;
  const n = cards.length;
  const grid = layout === 'grid';
  const card = cards[index];
  const [back, setBack] = useState(false);
  const [gridBack, setGridBack] = useState<number | null>(null);
  const { favorites, owned, toggleFavorite, persistent } = useCollection();
  const wished = favorites.has(cardKey(card));
  const count = cards.filter(item => owned.has(cardKey(item))).length;
  const row = useRef<HTMLDivElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  const drag = useRef<DragState | null>(null);
  const [notice, setNotice] = useState('');
  const focusPending = useRef(false);
  const turn = useRef(0);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2100);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    setBack(false);
    setGridBack(null);
    if (focusPending.current) {
      if (grid) wall.current?.querySelectorAll('button')[index]?.focus();
      else row.current?.querySelector<HTMLButtonElement>('[aria-current]')?.focus({preventScroll:true});
      focusPending.current = false;
    }
    setNotice('');
  }, [index, layout]);

  function step(by: number) {
    if (by === 0) return;
    focusPending.current = !!row.current?.contains(document.activeElement);
    turn.current += Math.floor((index + by) / n);
    onSelect(wrap(index + by, n));
    foley.playCardSwipe(.45, Math.sign(by) * .32);
    setNotice('');
  }

  function flip() {
    setNotice('');
    setBack(!back);
    foley.playInspectPop();
  }

  function wish() {
    toggleFavorite(card);
    if (!wished) foley.playShimmer(false);
    else foley.playDropBack();
    setNotice(wished ? '已移出心愿' : owned.has(cardKey(card)) ? '已加入心愿' : '已许愿 · 这张卡的抽取权重变为 3 倍');
  }

  useEffect(() => {
    if (paused) return;
    function keydown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || event.isComposing) return;
      const key = event.key.toLowerCase();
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
      switch (event.key.toLowerCase()) {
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
    if (e.type !== 'pointerup' || !d.moved) return;
    const dx = e.clientX - d.start;
    const limit = Math.min(62, window.innerWidth * .11);
    if (Math.abs(dx) > limit || Math.abs(dx) > 17 && performance.now() - d.time < 230) step(-Math.sign(dx));
  }

  const radius = Math.min(3, Math.floor((n - 1) / 2));
  const slots = Array.from({ length: 2 * radius + 1 }, (_, i) => i - radius);
  const pagerStart = Math.max(0, Math.min(index - 4, n - 9));
  const modeHint = grid ? '切换轮播' : '切换展墙';
  const flipLabel = back ? '翻回正面' : '翻看卡背';
  const wishLabel = wished ? '移出心愿' : '加入心愿';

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
        <p lang="en">{editionEnglish(pack.id)}</p>
      </div>}
      {grid ? (
        <div className="exhibition-scroll vault-scroll">
          <div className="print-grid" ref={wall}>
            {cards.map((value, i) => (
              <button key={value.id} className="print-slot" onClick={() => onInspect(i)}
                aria-label={'放大查看 ' + characterFor(value).cn + ' ' + value.title}>
                <FoilPrint card={value} printed={printed} center lazy stereo={stereo && !paused} flipped={gridBack === i} gyro={false}/>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="carousel-stage">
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
              const style = { '--side': Math.sign(offset), '--print-image': 'url("' + item.coverImageSrc + '")' } as CSSProperties;
              return (
                <button className={className} data-right={offset > 0} key={turn.current * n + index + offset}
                  aria-current={center || undefined} aria-hidden={outside} tabIndex={center ? 0 : -1}
                  aria-label={center ? '放大查看 ' + name + ' ' + item.title : '切换到 ' + name + ' ' + item.title}
                  style={style} onClick={() => center ? onInspect(i) : step(offset)}>
                  <FoilPrint card={item} center={center} printed={printed} stereo={stereo && !paused}
                    gyro={gyro} flipped={center && back}/>
                  {center && !paused && <><Spark className="star-tip"/><Spark className="star-tail"/></>}
                </button>
              );
            })}
          </div>
          {!hidden && <>
            <button className="icon-disc stage-arrow prev" aria-label="上一张" onClick={() => step(-1)}><ChevronLeft strokeWidth={1.6}/></button>
            <button className="icon-disc stage-arrow next" aria-label="下一张" onClick={() => step(1)}><ChevronRight strokeWidth={1.6}/></button>
          </>}
        </div>
      )}
      <div className="sr-only" aria-live="polite" aria-atomic>{characterFor(card).cn}，{card.title}，第 {index + 1} 张，共 {n} 张</div>
      {!hidden && <div className="stage-foot">
        {!grid && <div className="stage-status">
          <div className="stage-notice" role="status">
            {notice && <span className="anim-item-rise">{notice}{!persistent && '（仅本次有效）'}</span>}
          </div>
          <div className="star-pages" role="group" aria-label="选择卡牌">
            <span>{formatIndex(index + 1)}</span>
            <div className="page-points">
              {cards.map((item, i) => (
                <button key={item.id} aria-label={'第 ' + (i+1) + ' 张，' + characterFor(item).cn} aria-current={i === index || undefined}
                  data-outside={i < pagerStart || i >= pagerStart + 9}
                  data-more={(i === pagerStart && i > 0) || (i === pagerStart + 8 && i < n - 1)}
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
          {!grid && <Tooltip label={wishLabel} side="top">
            <button className="icon-disc wish-action" aria-label={wishLabel} aria-pressed={wished} onClick={wish}>
              <Heart size={22} variant="solid-tint"/>
            </button>
          </Tooltip>}
          <button className="sky-primary launch-pack" onClick={onUnpack}>
            <Package size={23}/>拆开卡包<Spark className="cta-star"/>
          </button>
          {!grid && <Tooltip label={flipLabel} shortcut="F" side="top">
            <button className="icon-disc" aria-label={flipLabel} aria-pressed={back} onClick={flip}>
              <ArrowLeftRight size={21}/>
            </button>
          </Tooltip>}
        </div>
        <div className="stage-controls">
          <button className="choose-edition sky-glass" aria-label={'切换卡包，已收集 ' + count + ' / ' + n} onClick={onChoosePack} aria-haspopup="dialog">
            <span className="mini-set" aria-hidden>
              {pack.previewCovers.map((src,i) => <img key={i} alt="" src={src}/>)}
            </span>
            <span><strong>切换卡包</strong><span>已收集 {count} / {n}</span></span><ChevronDown size={16}/>
          </button>
          <div className="view-tools">
            {!grid && <Tooltip label="随机一张" side="top">
              <button aria-label="随机一张" onClick={() => step(1 + Math.floor(Math.random() * (n - 1)))}><Shuffle/></button>
            </Tooltip>}
            <Tooltip label={modeHint} shortcut="G" side="top">
              <button className="layout-switch" aria-label={modeHint} onClick={() => onLayout(grid ? 'carousel' : 'grid')}>
                <ToggleIcon active={grid} on={GalleryHorizontalEnd} off={LayoutGrid}/>
              </button>
            </Tooltip>
            {!grid && <Tooltip label="放大查看" side="top">
              <button aria-label="放大查看" onClick={() => onInspect(index)}><Scan/></button>
            </Tooltip>}
            <Tooltip label="隐藏界面" shortcut="H" side="top">
              <button aria-label="隐藏界面" onClick={onHide}><Expand/></button>
            </Tooltip>
          </div>
        </div>
      </div>}
    </section>
  );
}
