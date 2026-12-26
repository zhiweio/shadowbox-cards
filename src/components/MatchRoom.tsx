import { useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { BookOpen, CalendarDays, Check, ChevronRight, Compass, Copy, Flame, Gift, RotateCcw, Sparkles, Trophy } from './Icons';
import { GlassButton, GlassCard, GlassCounter, GlassTabs } from '@/components/liquid-glass';
import { toast } from '@/components/liquid-glass/glass-toast';
import { cardKey, collectCard, useCollection } from '@/lib/collection';
import { dealRound, flipCard, localDay, pairCounts, personalBest, prizeFor, recordWin, type MatchMode } from '@/lib/match';
import { defaultParallaxFoley as sound } from '@/lib/parallax-cards/audio/packFoleySynth';
import { UNIQUE_MASTER_CARDS } from '@/lib/parallax-cards/presets/packRegistry';
import { getCardBackSvgUrl } from '@/lib/parallax-cards/textures/cardBackArt';
import { resolveMatchBoardCardBack } from '@/lib/parallax-cards/textures/cardBackEditions';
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
type ModeKey = `${MatchMode}`;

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
      toast.success('已复制成绩', { description: `${shortDate(day)} · ${moves} 步完成 6 对配对` });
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
    <GlassButton
      size="sm"
      icon={state === 'copied' ? <Check hover /> : <Copy />}
      iconPosition="start"
      className="ml-auto"
      onClick={copy}
    >
      {state === 'copied' ? '已复制' : '复制成绩'}
    </GlassButton>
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
    <span className="match-picture" data-code={card.code} aria-hidden="true">
      <img draggable={false} src={card.coverImageSrc} alt="" decoding="async"
        onError={event => { event.currentTarget.hidden = true; }} />
    </span>
  );
}

export function MatchRoom({ onInspectCard, onOpenAlbum, paused, soundEnabled }: MatchRoomProps) {
  const inventory = useCollection();
  const hasMissing = cards.some(card => !inventory.owned.has(cardKey(card)));
  const [game, setGame] = useState(() =>
    dealRound(cards, new URLSearchParams(location.search).get('daily') === '1' ? 'daily' : 6, inventory));
  const [deal, setDeal] = useState(0);
  const [best, setBest] = useState(() => personalBest(game.pairs, game.day));
  const [prize, setPrize] = useState<ParallaxCardItem>();
  const [record, setRecord] = useState(false);
  const [today, setToday] = useState(() => localDay());
  const { board, open, matched, moves, pairs, streak, longest, day } = game;
  const mode: MatchMode = day ? 'daily' : pairs;
  const modeKey = String(mode) as ModeKey;
  const expired = !!day && day !== today;
  const done = matched.size === pairs;
  const untouched = !moves && !open.length;
  const boardBack = useMemo(
    () => resolveMatchBoardCardBack(day ? `daily-${day}` : `free-${pairs}-${deal}`),
    [day, pairs, deal],
  );
  const boardBackStyle = useMemo(
    () => ({
      '--match-back-bg': boardBack.palette.stock,
      '--match-back-foil': boardBack.palette.foil,
      '--match-back-art': `url("${getCardBackSvgUrl(boardBack.id)}")`,
    }) as CSSProperties,
    [boardBack],
  );

  const modeOptions = useMemo(
    () =>
      modes.map(size => ({
        value: String(size) as ModeKey,
        label: size === 'daily' ? '每日' : `${size} 对`,
        icon: size === 'daily' ? <CalendarDays /> : undefined,
      })),
    [],
  );

  useEffect(() => {
    if (!day) return;
    let timer: number;
    const refresh = () => {
      const now = new Date();
      const date = localDay(now);
      setToday(date);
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
    : day && hasMissing ? '首次通关获得 1 张新卡'
    : hasMissing ? '通关获得 1 张新卡' : '挑战卡已集齐，试试更少步数';
  const FeedbackIcon = streak > 1 ? Flame : untouched && (!day || !best) && hasMissing ? Gift : Compass;
  const instructions = day ? `${shortDate(day)} · 找齐 6 对，两张算一步。` : '找到相同的卡，每翻两张算一步。';
  const result = day ? `${shortDate(day)} · ${record ? '当日最佳成绩' : '每日挑战完成'}`
    : record ? '刷新个人最佳成绩' : '点开任意卡牌，欣赏本局卡面';

  return (
    <div className="match-room glass-scroll">
      <section className="match-table" aria-label="翻牌挑战" data-done={done}
        style={{ '--rows': pairs / 2 } as CSSProperties}>
        <div className="match-panel">
          <header className="match-heading">
            <h1>
              {done ? '全部配对！' : day ? '每日挑战' : '翻牌挑战'}
              <Sparkles key={String(done)} size=".92em" variant="solid-tint" trigger="parent" hover />
            </h1>
            <p>{done ? result : instructions}</p>
          </header>

          <div className="match-size-wrap">
            <GlassTabs<ModeKey>
              aria-label="选择挑战模式"
              size="lg"
              value={modeKey}
              onValueChange={next => {
                const parsed: MatchMode = next === 'daily' ? 'daily' : (Number(next) as 4 | 6 | 8);
                if (mode !== parsed || expired) again(parsed);
              }}
              options={modeOptions}
              className="w-full"
              highlightClassName="bg-white/95 text-[#154fc8] shadow-xs dark:bg-white/16 dark:text-[#85ceff]"
            />
          </div>

          <div className="match-score">
            <span>已配对 <strong><GlassCounter value={matched.size} /></strong> / {pairs}</span>
            <span>步数 <strong><GlassCounter value={moves} /></strong></span>
            <span title={day ? '本日最佳步数' : '本难度最佳步数'}>
              <Trophy size={16} variant="solid-tint" trigger="parent" />最佳 <strong>{best ?? '—'}</strong>
            </span>
          </div>

          <div className="match-feedback">
            <span role="status" aria-live="polite" aria-atomic="true">
              <span className="sr-only">{done ? '全部配对。' : ''}已配对 {matched.size} 对，用了 {moves} 步。</span>
              <FeedbackIcon size={18} trigger="parent" hover />
              {hint}
            </span>
            {day && done && <CopyResult day={day} moves={moves} longest={longest} />}
          </div>

          {prize && (
            <GlassCard className="match-prize-card rounded-[20px] p-0">
              <button
                type="button"
                className="match-prize"
                onClick={() => onInspectCard(prize, [...new Set([prize, ...matched])])}
              >
                <CardPicture card={prize} />
                <span><small>新卡已入册</small>{splitCardTitle(prize.title).primary}</span>
                <ChevronRight size={18} />
              </button>
            </GlassCard>
          )}

          <div className="match-actions">
            <GlassButton
              size="lg"
              material={done ? 'tinted' : 'clear'}
              className={done ? 'flex-1 bg-[#2462eb] text-white dark:bg-[#ffcf58] dark:text-[#132d5a]' : ''}
              icon={<RotateCcw />}
              iconPosition="start"
              onClick={() => again(mode)}
            >
              {expired ? '今日新题' : done ? '再来一局' : '重新开始'}
            </GlassButton>
            {done && (
              <GlassButton size="lg" icon={<BookOpen />} iconPosition="start" onClick={onOpenAlbum}>
                去卡册
              </GlassButton>
            )}
          </div>
        </div>

        <div key={deal} className="match-board" role="group" aria-label={`翻牌区，本局卡背：${boardBack.labelCn}`} style={boardBackStyle}>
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
                  <span className="match-back" />
                  <span className="match-face">
                    <CardPicture key={card.id} card={card} />
                    {paired && <span className="match-gem"><Check size={15} strokeWidth={3} hover /></span>}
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
