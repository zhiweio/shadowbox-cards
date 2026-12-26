import { useEffect, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { BookHeart, CalendarDays, Check, ChevronRight, Copy, Flame, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { collectCard, useCollection } from '@/lib/collection';
import { dealRound, flipCard, localDay, pairCounts, personalBest, prizeFor, recordWin, type MatchMode } from '@/lib/match';
import { defaultParallaxFoley as sound } from '@/lib/parallax-cards/audio/packFoleySynth';
import { UNIQUE_MASTER_CARDS } from '@/lib/parallax-cards/presets/packRegistry';
import type { ParallaxCardItem } from '@/lib/parallax-cards/types';
import { splitCardTitle } from '@/lib/typography';
import '@/styles/match.css';

interface MatchRoomProps {
  onInspectCard: (card: ParallaxCardItem, deck: ParallaxCardItem[]) => void;
  onOpenAlbum: () => void;
  paused: boolean;
  soundEnabled: boolean;
}

const cards = UNIQUE_MASTER_CARDS.map(record => record.card);
const modes = [...pairCounts, 'daily'] as const;

function shortDate(day: string) {
  const [, month, date] = day.split('-').map(Number);
  return `${month}月${date}日`;
}

function CopyResult({ day, moves, longest }: { day: string; moves: number; longest: number }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const link = new URL('?view=match&daily=1', location.href);
  const text = `星海闪卡馆 · ${shortDate(day)}翻牌挑战\n${moves} 步配齐 6 对，最长连击 ${longest} 对。\n${link.href}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('manual');
    }
  }
  if (state === 'manual') {
    return (
      <label className="match-copy-manual">
        手动复制
        <textarea value={text} readOnly autoFocus rows={1} onFocus={event => event.target.select()} />
      </label>
    );
  }
  return (
    <button type="button" className="match-copy" onClick={copy}>
      {state === 'copied' ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
      {state === 'copied' ? '已复制' : '复制成绩'}
    </button>
  );
}

function StarChart() {
  return (
    <svg width="0" height="0" className="match-symbol" aria-hidden="true">
      <defs>
        <linearGradient id="match-gold" x1="0%" x2="90%" y1="0%" y2="100%">
          <stop stopColor="#d6a466" /><stop offset=".28" stopColor="#fffbd0" />
          <stop offset=".57" stopColor="#f6c684" /><stop offset=".81" stopColor="#fffbed" />
          <stop offset="1" stopColor="#eda961" />
        </linearGradient>
        <path id="match-star" d="M0-10 Q1-1 8 0 Q1 1 0 10 Q-1 1-8 0 Q-1-1 0-10Z" />
        <g id="match-north" stroke="url(#match-gold)" fill="none" strokeWidth=".95">
          <path d="M9 58V21Q21 21 21 9H52L60 14L68 9H99Q99 21 111 21V58" />
          <path d="M9 45Q27 15 60 15T111 45M29 6H12Q6 6 6 12V30M91 6H108Q114 6 114 12V30" opacity=".6"/>
          <path d="M18 65L30 44L44 47L60 27L76 47L90 44L102 65" opacity=".42" />
          <g fill="#ffe1a7" stroke="none">
            <use href="#match-star" transform="translate(60 27) scale(.72)" />
            <use href="#match-star" transform="translate(18 65) scale(.46)" />
            <use href="#match-star" transform="translate(102 65) scale(.46)" />
            <circle cx="30" cy="44" r="1.7" /><circle cx="90" cy="44" r="1.7"/>
            <circle cx="44" cy="47" r="1.4" /><circle cx="76" cy="47" r="1.4"/>
            <circle cx="29" cy="30" r="1" /><circle cx="89" cy="32" r="1"/>
          </g>
        </g>
        <symbol id="match-sky" viewBox="0 0 120 168">
          <use href="#match-north" />
          <use href="#match-north" transform="rotate(180 60 84)" />
          <g fill="none" stroke="url(#match-gold)" transform="translate(60 84)">
            <circle r="35" opacity=".64" strokeWidth=".7" />
            <circle r="31" strokeWidth="1.4" strokeDasharray="1 3" opacity=".6"/>
            <circle r="23" strokeWidth=".8" opacity=".84" />
            <ellipse rx="52" ry="12" transform="rotate(-29)" strokeWidth="1.1"/>
            <path d="M-17-17L17 17M17-17L-17 17M0-40V40M-38 0H38" opacity=".65"/>
            <circle cx="-45" cy="21" r="2.6" fill="#ffd67c" />
            <circle cx="39" cy="-25" r="1.9" fill="#fff0af" />
            <path fill="url(#match-gold)" stroke="none" d="M0-32L5-9L15-15L9-5L29 0L9 5L15 15L5 9L0 32L-5 9L-15 15L-9 5L-29 0L-9-5L-15-15L-5-9Z"/>
            <path d="M0-14L4 0L0 14L-4 0Z" fill="#5740ac" stroke="none"/>
          </g>
        </symbol>
      </defs>
    </svg>
  );
}

function arrowFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
  const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 };
  if (!offsets[event.key] || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  const peers = event.currentTarget.parentElement!.children;
  const next = (index + offsets[event.key] + peers.length) % peers.length;
  (peers[next] as HTMLButtonElement).focus();
}

function CardPicture({ card }: { card: ParallaxCardItem }) {
  return (
    <span className="match-picture" data-code={card.code} style={{ backgroundColor: card.palette.bgMid }} aria-hidden="true">
      <img draggable={false} src={card.coverImageSrc} alt="" decoding="async"
        onError={event => { event.currentTarget.hidden = true; }} />
    </span>
  );
}

export function MatchRoom({ onInspectCard, onOpenAlbum, paused, soundEnabled }: MatchRoomProps) {
  const inventory = useCollection();
  const [game, setGame] = useState(() =>
    dealRound(cards, new URLSearchParams(location.search).get('daily') === '1' ? 'daily' : 6, inventory));
  const [deal, setDeal] = useState(0);
  const [best, setBest] = useState(() => personalBest(game.pairs, game.day));
  const [prize, setPrize] = useState<ParallaxCardItem>();
  const [record, setRecord] = useState(false);
  const [today, setToday] = useState(() => localDay());
  const { board, open, matched, moves, pairs, streak, longest, day } = game;
  const mode = day ? 'daily' : pairs;
  const expired = !!day && day !== today;
  const done = matched.size === pairs;
  const untouched = !moves && !open.length;

  useEffect(() => {
    if (!day) return;
    let timer: number;
    const refresh = () => {
      const now = new Date();
      const date = localDay(now);
      setToday(date);
      // Refresh an untouched puzzle at midnight, but keep ongoing games under their original date.
      if (date !== day && untouched) {
        setGame(dealRound(cards, 'daily', inventory, now));
        setDeal(previous => previous + 1);
      }
      setBest(personalBest(pairs, untouched ? date : day));
      window.clearTimeout(timer);
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = window.setTimeout(refresh, midnight.getTime() - now.getTime());
    };
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [day, pairs, untouched, inventory.owned, inventory.favorites]);

  const again = (size: MatchMode) => {
    if (paused) return;
    const next = dealRound(cards, size, inventory);
    const url = new URL(location.href);
    if (next.day) url.searchParams.set('daily', '1');
    else url.searchParams.delete('daily');
    if (url.href !== location.href) history.replaceState(history.state, '', url);
    setDeal(previous => previous + 1);
    setGame(next);
    setPrize(undefined);
    setRecord(false);
    setBest(personalBest(next.pairs, next.day));
    if (soundEnabled) sound.playReseal();
  };

  function turn(index: number) {
    if (paused) return;
    if (done) return onInspectCard(board[index], [...matched]);
    const next = flipCard(game, index);
    if (next === game) return;
    setGame(next);
    const won = next.matched.size === next.pairs;
    if (soundEnabled) {
      if (next.matched.size > matched.size) sound.playShimmer(won);
      else if (next.open.length === 2) sound.playDropBack();
      else sound.playCardSwipe(.42);
    }
    if (won) {
      const card = prizeFor(next, inventory, cards);
      setRecord(recordWin(next));
      if (card && collectCard(card)) setPrize(card);
      setBest(personalBest(pairs, day));
    }
  }

  const hint = done ? `最长连击 ${longest} 对`
    : open.length === 2 ? '记住位置，再翻一张继续'
    : streak > 1 ? `连续配对 ${streak} 次`
    : open.length === 1 ? '再找一张相同的卡'
    : streak ? '配对成功，继续找下一对'
    : day && best ? '已通关，再试试更少步数'
    : day && inventory.owned.size < cards.length ? '首次通关获得 1 张新卡'
    : inventory.owned.size < cards.length ? '通关获得 1 张新卡' : '全卡已集齐，挑战最少步数';
  const instructions = day ? `${shortDate(day)} · 找齐 6 对，每翻两张算一步。` : '找出相同的两张卡，每翻两张算一步。';
  const result = day ? `${shortDate(day)} · ${record ? '当日最佳成绩' : '每日挑战完成'}`
    : record ? '刷新个人最佳成绩' : '点开任意卡牌，欣赏本局卡面';

  return (
    <div className="match-room">
      <StarChart />
      <section className="match-table" aria-label="翻牌挑战" data-done={done}
        style={{ '--rows': pairs / 2 } as CSSProperties}>
        <div className="match-panel">
          <header className="match-heading">
            <h1>{done ? '全部配对！' : day ? '每日挑战' : '翻牌挑战'}</h1>
            <p>{done ? result : instructions}</p>
          </header>
          <div className="match-size" role="group" aria-label="选择挑战模式">
            {modes.map(size => (
              <button type="button" key={size} aria-pressed={mode === size}
                onClick={() => { if (mode !== size || expired) again(size); }}>
                {size === 'daily' ? <><CalendarDays size={15} aria-hidden />每日</> : `${size} 对`}
              </button>
            ))}
          </div>
          <div className="match-score">
            <span>已配对 <strong>{matched.size}</strong> / {pairs}</span>
            <span>步数 <strong>{moves}</strong></span>
            <span title={day ? '本日最佳步数' : '本难度最佳步数'}><Trophy size={16} aria-hidden="true" />最佳 <strong>{best ?? '—'}</strong></span>
          </div>
          <div className="match-feedback">
            <span role="status" aria-live="polite" aria-atomic="true">
              <span className="sr-only">{done ? '全部配对。' : ''}已配对 {matched.size} 对，用了 {moves} 步。</span>
              {streak > 1 ? <Flame size={18} aria-hidden="true" /> : <Sparkles size={17} aria-hidden="true" />}
              {hint}
            </span>
            {day && done && <CopyResult day={day} moves={moves} longest={longest} />}
          </div>
          {prize && (
            <button type="button" className="match-prize" onClick={() => onInspectCard(prize, [...new Set([prize, ...matched])])}>
              <CardPicture card={prize} />
              <span><small>新卡已入册</small>{splitCardTitle(prize.title).primary}</span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          )}
          <div className="match-actions">
            <button type="button" className={done ? 'sky-primary' : 'sky-glass'} onClick={() => again(mode)}>
              <RotateCcw size={17} aria-hidden="true" />{expired ? '今日新题' : done ? '再来一局' : '重新开始'}
            </button>
            {done && <button type="button" className="sky-glass" onClick={onOpenAlbum}>
              <BookHeart size={17} aria-hidden="true" />去卡册
            </button>}
          </div>
        </div>
        <div key={deal} className="match-board" role="group" aria-label="翻牌区">
          {board.map((card, index) => {
            const paired = matched.has(card);
            const revealed = paired || open.includes(index);
            const label = revealed ? splitCardTitle(card.title).primary : '未翻开';
            return (
              <button key={index} type="button" className="match-tile"
                data-up={revealed} data-paired={paired} data-missed={open.length === 2 && open.includes(index)}
                aria-label={`第 ${index + 1} 张，${label}${paired ? done ? '，查看卡牌' : '，已配对' : ''}`}
                aria-disabled={!done && (paired || (revealed && open.length === 1))}
                onKeyDown={event => arrowFocus(event, index)} onClick={() => turn(index)}>
                <span className="match-flip" aria-hidden="true">
                  <span className="match-back"><svg viewBox="0 0 120 168"><use href="#match-sky" /></svg></span>
                  <span className="match-face">
                    <CardPicture key={card.id} card={card} />
                    {paired && <span className="match-gem"><Check size={15} strokeWidth={3} /></span>}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
