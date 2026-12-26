import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowLeftRight, ArrowUpRight, Boxes, ChevronLeft, ChevronRight, Gem, Heart, Orbit,
  PackageOpen, Play, Scissors, Slice, Sparkle, Square, Zap,
} from 'lucide-react';
import { cardKey, collectPack, drawPack, useCollection } from '@/lib/collection';
import { editionName } from '@/lib/editions';
import { defaultParallaxFoley } from '@/lib/parallax-cards/audio/packFoleySynth';
import { ParallaxPackExperience } from '@/lib/parallax-cards/components/ParallaxPackExperience';
import { getEnrichedPack } from '@/lib/parallax-cards/presets/packRegistry';
import type { ParallaxPackId } from '@/lib/parallax-cards/presets/sevenPacksCatalog';
import {
  RIP_VFX_OPTIONS, type PackBeat, type ParallaxCardItem,
  type ParallaxPackExperienceProps, type RipVfxArchetype,
} from '@/lib/parallax-cards/types';
import { BoosterPackObject } from './BoosterPackObject';
import { PackDraw, packShortcutBlocked, type DrawResult } from './PackDraw';
import '@/styles/pack.css';

interface PackRoomProps extends ParallaxPackExperienceProps {
  packId: ParallaxPackId;
  onChoosePack: () => void;
  onOpenAlbum: () => void;
  onInspectCard: (card: ParallaxCardItem, deck: ParallaxCardItem[]) => void;
}

const effects = {
  slash: { icon: Slice, name: '刀光', ms: 590 },
  lightning: { icon: Zap, name: '雷霆', ms: 730 },
  voxel: { icon: Boxes, name: '像素', ms: 1040 },
  crystal: { icon: Gem, name: '晶碎', ms: 790 },
  vortex: { icon: Orbit, name: '星门', ms: 830 },
  classic: { icon: Scissors, name: '撕条', ms: 540 },
};

const demoStages: Record<PackBeat, string> = {
  sealed: '撕开封口',
  'silver-mouth': '抽出卡牌',
  stack: '逐张切换',
  inspect: '立体检视',
  slab: '封装典藏',
};

function PackOrbit() {
  return (
    <svg className="pack-orbit" viewBox="0 0 580 550" aria-hidden="true" fill="none" stroke="currentColor">
      <g transform="translate(290 275)">
        <g opacity=".28">
          <circle r="226" />
          <circle r="236" strokeWidth=".65" />
          <circle r="210" strokeDasharray="1 5" />
          <path d="M-255 0H255M0-254V254" />
          <ellipse rx="282" ry="94" transform="rotate(-26)" />
          <ellipse rx="281" ry="105" transform="rotate(-26)" strokeDasharray="3 8" />
          <circle r="232" strokeDasharray="1 9.123" strokeWidth="6" />
        </g>
        <g stroke="var(--print-paper)" strokeWidth="1.5" fill="var(--print-brass)">
          <path d="M-208-130l4 18 16 4-16 4-4 18-4-18-16-4 16-4zM199 88l3 14 13 3-13 3-3 14-3-14-13-3 13-3z" />
          <path d="M-178-149l2 9 8 2-8 2-2 9-2-9-8-2 8-2z M224 77l2 10 9 2-9 2-2 10-2-10-9-2 9-2z" />
          <circle cx="231" cy="-52" r="6" fill="var(--print-wax)" />
          <circle cx="-252" cy="119" r="5" fill="var(--print-wax)" />
        </g>
      </g>
    </svg>
  );
}

export function PackRoom({
  cards, packId, packTheme, ripVfx, onRipVfxChange, onChoosePack, onOpenAlbum, onInspectCard,
  demoRunning: autoplay = false, initialBeat = 'sealed', onDemoRunningChange, soundEnabled = true, hideChrome = false,
  studioTheme, gyroEnabled, showTypography, renderMode, enableFakeoutUpgrade,
}: PackRoomProps) {
  const { owned, favorites } = useCollection();
  const pack = getEnrichedPack(packId);
  const title = editionName(packId);
  const theme = packTheme ?? pack.theme;
  const editions = theme.coverEditions?.length ? theme.coverEditions : [theme.coverCardIndex ?? 0];
  const [coverSlot, setCoverSlot] = useState(0);
  const coverIndex = Math.min(editions[coverSlot], cards.length - 1);
  const cover = cards[coverIndex];
  const [effectId, setEffectId] = useState<RipVfxArchetype>(theme.defaultRipVfx ?? 'slash');
  const effect = ripVfx ?? effectId;
  const [fallback, setFallback] = useState(false);
  const [draw, setDraw] = useState<DrawResult | null>(null);
  const [dealt, setDealt] = useState(false);
  const [replay, setReplay] = useState(false);
  const [startingBeat, setStartingBeat] = useState<PackBeat>(initialBeat);
  const [demoBeat, setDemoBeat] = useState<PackBeat>(initialBeat);
  const demoRunning = autoplay || startingBeat !== 'sealed';
  const controls = useRef<{ open: () => void; reset: () => void } | null>(null);
  const fallbackDrag = useRef<number | null>(null);
  const sealed = !draw && !replay;
  const collected = cards.filter(card => owned.has(cardKey(card))).length;
  const beforeDraw = collected - (draw?.newCards.length ?? 0);
  const wishing = cards.some(card => favorites.has(cardKey(card)) && !owned.has(cardKey(card)));
  const complete = beforeDraw === cards.length;

  const demo = useMemo(() => {
    const chase = cover.isChase ? cover : cards.find(card => card.isChase) ?? cards[cards.length - 1];
    const sample = [...new Set([cover, ...cards])].filter(card => card !== chase).slice(0, 2);
    sample.push(chase);
    const index = Math.max(0, sample.indexOf(cover));
    return { cards: sample, theme: { ...theme, coverCardIndex: index, coverEditions: [index] } };
  }, [cards, cover, theme]);

  function beginDraw() {
    if (draw || demoRunning) return;
    const drawn = drawPack(cards);
    const result = collectPack(drawn);
    for (const card of drawn) {
      if (card.coverImageSrc) new Image().src = card.coverImageSrc;
    }
    setReplay(false);
    setDraw({ ...result, cards: drawn, wishes: favorites });
  }

  function open() {
    if (draw || demoRunning) return;
    if (fallback || !controls.current) {
      if (soundEnabled) defaultParallaxFoley.playStripOff();
      beginDraw();
    } else {
      controls.current.open();
    }
  }

  function reset(reopen: boolean) {
    controls.current?.reset();
    setDraw(null);
    setDealt(false);
    setReplay(reopen);
  }

  function cycleCover(dir: 1 | -1) {
    if (!sealed || demoRunning || editions.length < 2) return;
    setCoverSlot(slot => (slot + dir + editions.length) % editions.length);
    if (soundEnabled) defaultParallaxFoley.playCardSwipe(0.45, dir * 0.35);
  }

  function changeDemo(running: boolean) {
    setStartingBeat('sealed');
    setDemoBeat('sealed');
    onDemoRunningChange?.(running);
  }

  function toggleDemo() {
    if (sealed && !fallback) changeDemo(!demoRunning);
  }

  useEffect(() => {
    if (!replay) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(open, reduce ? 0 : 300);
    return () => window.clearTimeout(timer);
  }, [replay, fallback]);

  useEffect(() => {
    if (!draw || dealt) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => setDealt(true), reduce ? 0 : effects[effect].ms);
    return () => window.clearTimeout(timer);
  }, [draw, dealt, effect, fallback]);

  useEffect(() => {
    if (!sealed) return;
    function onKey(event: KeyboardEvent) {
      if (packShortcutBlocked(event)) return;
      if (event.key.toLowerCase() === 'p' || (demoRunning && event.key === 'Escape')) {
        toggleDemo();
      } else if (demoRunning) return;
      else if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        open();
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        cycleCover(event.key === 'ArrowLeft' ? -1 : 1);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <section className="pack-room" aria-label="拆包" data-clean={hideChrome}>
      <div className="pack-table" data-demo={demoRunning} data-opening={!!draw} inert={dealt} hidden={dealt}>
        <div className="pack-theater">
          <div className="pack-window">
            <PackOrbit />
            {fallback ? (
              <button type="button" className="pack-flat" aria-label="点按或横划拆包" disabled={!sealed}
                data-effect={effect} style={{ '--duration': effects[effect].ms + 'ms' } as CSSProperties}
                onClick={open}
                onPointerDown={event => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  fallbackDrag.current = event.clientX;
                }}
                onPointerCancel={() => { fallbackDrag.current = null; }}
                onPointerUp={event => {
                  if (fallbackDrag.current !== null && Math.abs(event.clientX - fallbackDrag.current) > 48) open();
                  fallbackDrag.current = null;
                }}>
                <BoosterPackObject pack={pack} size="hero" cardCount={Math.min(cards.length, 3)}
                  coverSrcOverride={cover.coverImageSrc} />
                {draw && <span className="flat-effect" aria-hidden="true">
                  {Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}
                </span>}
              </button>
            ) : (
              <ParallaxPackExperience key={demoRunning ? 'demo' : 'game'}
                cards={demoRunning ? demo.cards : cards} packTheme={demoRunning ? demo.theme : theme}
                studioTheme={studioTheme} renderMode={renderMode} gyroEnabled={gyroEnabled}
                showTypography={showTypography} soundEnabled={soundEnabled} hideChrome showPhaseHud={false}
                ripVfx={effect} initialBeat={startingBeat} demoRunning={demoRunning} onDemoRunningChange={changeDemo}
                onBeatChange={setDemoBeat} enableFakeoutUpgrade={enableFakeoutUpgrade}
                onWebGLUnavailable={() => { setFallback(true); changeDemo(false); }}
                wrapper={demoRunning ? undefined : { controlsRef: controls, onRip: beginDraw, coverIndex, paused: dealt }}
              />
            )}
          </div>
          {!hideChrome && !demoRunning && (
            <div className="pack-covers">
              <button type="button" className="icon-disc" aria-label="上一款封面" disabled={!sealed || editions.length < 2}
                onClick={() => cycleCover(-1)}><ChevronLeft size={18} /></button>
              <span aria-live="polite">封面 {coverSlot + 1} / {editions.length}</span>
              <button type="button" className="icon-disc" aria-label="下一款封面" disabled={!sealed || editions.length < 2}
                onClick={() => cycleCover(1)}><ChevronRight size={18} /></button>
            </div>
          )}
        </div>
        {!hideChrome && (demoRunning ? (
          <footer className="pack-demo">
            <p><strong>{demoStages[demoBeat]}</strong>演示卡不计入卡册</p>
            <button type="button" className="sky-glass" onClick={toggleDemo}><Square size={14} fill="currentColor" />结束演示</button>
          </footer>
        ) : (
          <div className="pack-menu">
            <header className="pack-details">
              <div className="pack-label">
                <h1>{title}</h1>
                <button type="button" className="pack-text" disabled={!sealed} onClick={onChoosePack}>
                  <ArrowLeftRight size={16} />换卡包
                </button>
              </div>
              <p>每包 {Math.min(cards.length, 3)} 张不重复{complete ? '，本套已集齐' : '，至少 1 张新卡'}</p>
              <button type="button" className="pack-progress" onClick={onOpenAlbum} disabled={!sealed}
                aria-label={`查看卡册，${title}已收集 ${beforeDraw} / ${cards.length} 张`}>
                <span>{complete ? <Sparkle fill="currentColor" size={16} /> : null} 已收集
                  <b>{beforeDraw}</b> / {cards.length}<ArrowUpRight size={15} /></span>
                <span className="pack-meter" aria-hidden="true">
                  {cards.map((card, index) => <i key={card.id} data-lit={index < beforeDraw} />)}
                </span>
              </button>
            </header>
            <div className="pack-tools">
              <div className="pack-effects" role="group" aria-label="拆包特效">
                {RIP_VFX_OPTIONS.map(option => {
                  const { icon: Icon, name } = effects[option.id];
                  return (
                    <button type="button" key={option.id} aria-pressed={effect === option.id}
                      title={option.label} disabled={!sealed} onClick={() => {
                        setEffectId(option.id);
                        onRipVfxChange?.(option.id);
                        if (soundEnabled && option.id !== effect) defaultParallaxFoley.playInspectPop();
                      }}>
                      <Icon size={21} strokeWidth={1.8} />{name}
                    </button>
                  );
                })}
              </div>
              <div className="pack-actions">
                <button type="button" className="sky-primary" disabled={!sealed} onClick={open}>
                  <PackageOpen size={21} />{sealed ? '立即拆包' : '正在拆包'}
                </button>
                {!fallback && <button type="button" className="sky-glass" disabled={!sealed} onClick={toggleDemo}
                  title="观看拆包演示，不计入卡册"><Play size={16} />演示</button>}
              </div>
              <p className="pack-hint">
                {wishing && sealed ? <><Heart size={15} fill="currentColor" />横划封口拆包，心愿卡更容易抽中</>
                  : fallback ? '横划或点按卡包拆开' : '横划封口拆包，拖动包身旋转'}
              </p>
            </div>
          </div>
        ))}
      </div>
      {dealt && draw && (
        <PackDraw draw={draw} title={title} collected={collected} total={cards.length}
          onReset={reset} onChoosePack={onChoosePack} onOpenAlbum={onOpenAlbum}
          onInspectCard={onInspectCard} soundEnabled={soundEnabled} hideChrome={hideChrome}
          printed={showTypography !== false} stereo={renderMode !== '2d'} />
      )}
    </section>
  );
}
