import { useEffect, useState, type CSSProperties, type PointerEvent } from 'react';
import { ArrowLeftRight, BookOpen, ChevronLeft, ChevronRight, Heart, Package, Sparkles } from './Icons';
import { GlassButton, GlassCounter } from '@/components/liquid-glass';
import { resolveCardBack } from '@/lib/cardBacks';
import { cardKey } from '@/lib/collection';
import { defaultParallaxFoley } from '@/lib/parallax-cards/audio/packFoleySynth';
import { getCardBackSvgUrl } from '@/lib/parallax-cards/textures/cardBackArt';
import type { ParallaxCardItem } from '@/lib/parallax-cards/types';
import { splitCardTitle } from '@/lib/typography';
import { FoilPrint, Spark } from './FoilPrint';

export interface DrawResult {
  cards: ParallaxCardItem[];
  newCards: ParallaxCardItem[];
  wishes: ReadonlySet<string>;
  opened: number;
}

interface PackDrawProps {
  draw: DrawResult;
  title: string;
  collected: number;
  total: number;
  soundEnabled: boolean;
  hideChrome: boolean;
  printed: boolean;
  stereo: boolean;
  onReset: (reopen: boolean) => void;
  onChoosePack: () => void;
  onOpenAlbum: () => void;
  onInspectCard: (card: ParallaxCardItem, deck: ParallaxCardItem[]) => void;
}

export function packShortcutBlocked(event: KeyboardEvent) {
  if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return true;
  if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"], .stage-shell[inert]')) return true;
  if (!(event.target instanceof Element)) return false;
  if (event.target.closest('input, textarea, select, [contenteditable="true"]')) return true;
  return ['Enter', ' '].includes(event.key) && !!event.target.closest('button, a, [role="button"]');
}

function tilt(event: PointerEvent<HTMLButtonElement>) {
  if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const rect = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width - 0.5;
  const y = (event.clientY - rect.top) / rect.height - 0.5;
  const style = event.currentTarget.style;
  style.setProperty('--rx', `${y * -16}deg`);
  style.setProperty('--ry', `${x * 23}deg`);
}

function clearTilt(event: PointerEvent<HTMLButtonElement>) {
  const style = event.currentTarget.style;
  style.removeProperty('--rx');
  style.removeProperty('--ry');
}

export function PackDraw({
  draw: { cards, newCards, wishes, opened },
  title,
  collected,
  total,
  soundEnabled,
  hideChrome,
  printed,
  stereo,
  onReset,
  onChoosePack,
  onOpenAlbum,
  onInspectCard,
}: PackDrawProps) {
  const [revealed, setRevealed] = useState<ParallaxCardItem[]>([]);
  const [autoFlip, setAutoFlip] = useState(false);
  const next = cards.find(card => !revealed.includes(card));
  const complete = !next;
  const visibleCount = collected - newCards.filter(card => !revealed.includes(card)).length;
  const finishedSet = collected === total && newCards.length > 0;
  const last = revealed.at(-1);
  const lastTitle = last && splitCardTitle(last.title).primary;
  const status = !last ? '任选一张翻开' : !complete ? `已翻开 ${revealed.length} / ${cards.length} 张`
    : finishedSet ? '整套集齐' : newCards.length ? `${newCards.length} 张新卡入册` : '这包都已拥有';
  const hint = complete ? '点按卡牌，查看细节' : last ? '继续翻开剩余卡牌' : '抽到的卡牌已自动入册';

  function flip(card: ParallaxCardItem) {
    if (soundEnabled) {
      defaultParallaxFoley.playCardSwipe(0.44, (cards.indexOf(card) - 1) * 0.25);
      if (newCards.includes(card)) defaultParallaxFoley.playShimmer(card.rarity === 'CHASE', 0.14);
    }
    setRevealed(current => current.includes(card) ? current : [...current, card]);
  }

  useEffect(() => {
    if (!autoFlip || !next) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => flip(next), reduce ? 0 : 155);
    return () => window.clearTimeout(timer);
  }, [autoFlip, next]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (packShortcutBlocked(event)) return;
      if ([' ', 'Enter', 'ArrowRight'].includes(event.key) && next) {
        event.preventDefault();
        flip(next);
      } else if (event.key.toLowerCase() === 'r' && complete) {
        event.preventDefault();
        onReset(true);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="pack-draw">
      {!hideChrome && (
        <header className="pack-heading">
          <div className="pack-heading-meta">
            <GlassButton
              size="sm"
              icon={<ChevronLeft />}
              iconPosition="start"
              onClick={() => onReset(false)}
              aria-label={`返回${title}卡包`}
            >
              {title}
            </GlassButton>
            <span className="pack-heading-count">
              已收集 <GlassCounter value={visibleCount} /> / {total}
            </span>
          </div>
          <h1 aria-live="polite" data-kubai-trigger>
            <Spark />{status}<Spark />
          </h1>
          <p>{hint}</p>
        </header>
      )}
      <p role="status" className="sr-only">{lastTitle && last ? `${lastTitle}，${newCards.includes(last) ? '新卡' : '已拥有'}` : status}</p>
      <div className="pack-hand" role="group" aria-label={`第 ${opened} 包`}>
        {cards.map((card, index) => {
          const key = cardKey(card);
          const shown = revealed.includes(card);
          const fresh = newCards.includes(card);
          const wished = fresh && wishes.has(key);
          const name = splitCardTitle(card.title).primary;
          const result = wished ? '心愿达成' : fresh ? '新卡' : '已拥有';
          const backEdition = resolveCardBack(card);
          const backIsRare = backEdition.tier === 'collector-rare';
          const backStyle = {
            '--pack-back-bg': backEdition.palette.stock,
            '--pack-back-foil': backEdition.palette.foil,
            '--pack-back-bright': backEdition.palette.foilBright,
            '--pack-back-plate': backEdition.palette.plateBg,
            '--pack-back-ink': backEdition.palette.plateInk,
            '--pack-back-art': `url("${getCardBackSvgUrl(backEdition.id)}")`,
          } as CSSProperties;
          return (
            <button key={key} type="button" className="pack-card" data-shown={shown} data-rare-back={backIsRare || undefined}
              aria-label={shown
                ? `检视 ${name}，${card.rarity}，${result}`
                : `翻开第 ${index + 1} 张卡${backIsRare && backEdition.rareBadge ? `，${backEdition.rareBadge}卡背` : ''}`}
              onPointerMove={stereo ? tilt : undefined} onPointerLeave={clearTilt} onPointerCancel={clearTilt}
              onClick={() => {
                if (!shown) flip(card);
                else {
                  setAutoFlip(false);
                  onInspectCard(card, cards.filter(item => revealed.includes(item)));
                }
              }}>
              <span className="pack-print" aria-hidden="true">
                <span className="pack-flip">
                  <span className="pack-face pack-back" data-back-tier={backEdition.tier} style={backStyle}>
                    <span className="pack-back-sheen" />
                    {backIsRare && backEdition.rareBadge && (
                      <span className="pack-back-rare-pill">
                        <Spark />
                        <span>{backEdition.rareBadge}</span>
                      </span>
                    )}
                  </span>
                  {shown && (
                    <span className="pack-face pack-front">
                      <FoilPrint card={card} printed={printed} center={false} gyro={false} flipped={false} stereo={false} />
                    </span>
                  )}
                </span>
                {shown && fresh && <span className="pack-sparks"><i /><i /><i /><i /></span>}
              </span>
              {!hideChrome && <span className="pack-caption" aria-hidden="true">
                {shown ? (
                  <>
                    <strong>{name}</strong>
                    <span data-fresh={fresh}>{wished && <Heart size={13} variant="fill" />}{result}</span>
                  </>
                ) : backIsRare && backEdition.rareBadge ? (
                  <span className="pack-invitation pack-invitation-rare">
                    <Sparkles size={15} />{backEdition.rareBadge} · 翻开
                  </span>
                ) : (
                  <span className="pack-invitation">
                    <Sparkles size={15} />{backEdition.labelCn} · 翻开
                  </span>
                )}
              </span>}
            </button>
          );
        })}
      </div>
      {!hideChrome && (
        <footer className="pack-actions">
          {complete ? (
            <>
              <GlassButton size="lg" icon={<BookOpen />} iconPosition="start" onClick={onOpenAlbum}>
                查看卡册
              </GlassButton>
              <GlassButton
                size="lg"
                material="tinted"
                className="bg-[#2462eb] text-white dark:bg-[#ffcf58] dark:text-[#132d5a]"
                icon={<Package />}
                iconPosition="start"
                onClick={() => onReset(true)}
              >
                再拆一包
              </GlassButton>
              <GlassButton size="lg" icon={<ArrowLeftRight />} iconPosition="start" onClick={onChoosePack}>
                换卡包
              </GlassButton>
            </>
          ) : (
            <>
              <GlassButton
                size="lg"
                material="tinted"
                className="bg-[#2462eb] text-white dark:bg-[#ffcf58] dark:text-[#132d5a]"
                icon={<ChevronRight />}
                iconPosition="end"
                onClick={() => flip(next)}
              >
                {last ? '翻开下一张' : '翻开第一张'}
              </GlassButton>
              {cards.length - revealed.length > 1 && (
                <GlassButton
                  size="lg"
                  disabled={autoFlip}
                  onClick={() => {
                    flip(next);
                    setAutoFlip(true);
                  }}
                >
                  全部翻开
                </GlassButton>
              )}
            </>
          )}
        </footer>
      )}
    </div>
  );
}
