import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronLeft, ChevronRight, FlipHorizontal2, Heart, Minus, Plus, ScanSearch,
  ShieldCheck, SlidersHorizontal, X,
} from 'lucide-react';
import { cardKey, useCollection } from '@/lib/collection';
import { foilSamples } from '@/lib/foils';
import { defaultParallaxFoley } from '@/lib/parallax-cards/audio/packFoleySynth';
import { ParallaxCardViewer } from '@/lib/parallax-cards/components/ParallaxCardViewer';
import {
  FOIL_CRAFT_OPTIONS,
  type CardFoilFinish,
  type CardRenderMode,
  type ParallaxCardItem,
  type StudioThemeMode,
} from '@/lib/parallax-cards/types';
import { splitCardTitle } from '@/lib/typography';
import './SingleCardStage.css';

const MIN_ZOOM = 0.55;
const MAX_ZOOM = 2.6;
const FOILS = [
  { id: null, label: '原卡工艺' },
  ...FOIL_CRAFT_OPTIONS,
] as const;

export interface SingleCardStageProps {
  card: ParallaxCardItem;
  deck: ParallaxCardItem[];
  studioTheme: StudioThemeMode;
  renderMode: CardRenderMode;
  showTypography: boolean;
  soundMuted: boolean;
  gyroEnabled: boolean;
  encased: boolean;
  flipped: boolean;
  loupeEnabled: boolean;
  foilOverride: CardFoilFinish | null;
  backMode: 'collector-back' | 'closeup';
  presentation?: 'embedded' | 'modal';
  hideChrome?: boolean;
  onEncasedChange: (v: boolean) => void;
  onFlippedChange: (v: boolean) => void;
  onLoupeChange: (v: boolean) => void;
  onFoilChange: (v: CardFoilFinish | null) => void;
  onBackModeChange: (v: 'collector-back' | 'closeup') => void;
  onRenderModeChange: (v: CardRenderMode) => void;
  onTypographyChange: (v: boolean) => void;
  onSelectCard: (card: ParallaxCardItem) => void;
  onBackToGrid?: () => void;
  onClose?: () => void;
}

export function SingleCardStage({
  card, deck, studioTheme, renderMode, showTypography, soundMuted, gyroEnabled, encased,
  flipped, loupeEnabled, foilOverride, backMode, presentation = 'embedded', hideChrome = false,
  onEncasedChange, onFlippedChange, onLoupeChange, onFoilChange, onBackModeChange,
  onRenderModeChange, onTypographyChange, onSelectCard, onBackToGrid, onClose,
}: SingleCardStageProps) {
  const { favorites, toggleFavorite } = useCollection();
  const favorite = favorites.has(cardKey(card));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [flatPreview, setFlatPreview] = useState(false);
  const drawerId = useId();
  const root = useRef<HTMLElement>(null);
  const settingsTrigger = useRef<HTMLButtonElement>(null);
  const closeSettings = useRef<HTMLButtonElement>(null);
  const selectedThumb = useRef<HTMLButtonElement>(null);
  const scrub = useRef({ start: 0, zoom: 1, moved: false });
  const { primary, secondary } = splitCardTitle(card.title);
  const current = Math.max(0, deck.findIndex(item => item.id === card.id));
  const multi = deck.length > 1;
  const exit = presentation === 'modal' ? onClose : onBackToGrid;
  const showDrawer = drawerOpen && !hideChrome;
  const zoomPercent = Math.round(zoom * 100);
  const zoomed = zoom > 1.08;
  const face = flipped ? backMode : 'front';

  useLayoutEffect(() => { setZoom(1); }, [card.id]);
  useLayoutEffect(() => {
    const thumb = selectedThumb.current;
    const strip = thumb?.parentElement;
    if (!thumb || !strip || showDrawer) return;
    strip.scrollLeft = thumb.offsetLeft - (strip.clientWidth - thumb.clientWidth) / 2;
    if (strip.contains(document.activeElement)) thumb.focus({ preventScroll: true });
  }, [card.id, showDrawer, hideChrome]);

  const restoreFocus = useRef(false);
  useLayoutEffect(() => {
    if (showDrawer) {
      closeSettings.current?.focus({ preventScroll: true });
      restoreFocus.current = true;
    } else if (restoreFocus.current) {
      settingsTrigger.current?.focus({ preventScroll: true });
      restoreFocus.current = false;
    }
  }, [showDrawer]);

  function dismissSettings() {
    setDrawerOpen(false);
  }

  function select(index: number) {
    if (!multi) return;
    const next = deck[(index + deck.length) % deck.length];
    if (next.id === card.id) return;
    onSelectCard(next);
    if (!soundMuted) defaultParallaxFoley.playCardSwipe(0.45, index < current ? -0.35 : 0.35);
  }

  function applyZoom(value: number, silent = false) {
    const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(value * 100) / 100));
    setZoom(next);
    if (!silent && !soundMuted) defaultParallaxFoley.playZoomDetent(next);
  }

  function toggleFlip() {
    onFlippedChange(!flipped);
    if (!soundMuted) defaultParallaxFoley.playInspectPop();
  }

  function toggleLoupe() {
    onLoupeChange(!loupeEnabled);
    if (!soundMuted) defaultParallaxFoley.playInspectPop();
  }

  function toggleCase() {
    onEncasedChange(!encased);
    if (!soundMuted) defaultParallaxFoley.playSlabLock();
  }

  function onKey(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
      event.isComposing || (event.target as HTMLElement).matches('input, select, textarea, [contenteditable]')) return;
    const key = event.key.toLowerCase();
    if (showDrawer && (key.startsWith('arrow') || key === 'home' || key === 'end')) {
      const active = event.target as HTMLElement;
      const group = active.closest('.inspection-options [role="group"]');
      if (!group) return;
      const choices = Array.from(group.querySelectorAll('button'));
      const index = choices.findIndex(choice => choice === active);
      const row = group.classList.contains('inspection-foils') ? 2 : choices.length;
      if (row === choices.length && (key === 'arrowup' || key === 'arrowdown')) return;
      const next = key === 'home' ? 0 : key === 'end' ? choices.length - 1
        : index + (key === 'arrowup' ? -row : key === 'arrowdown' ? row : key === 'arrowleft' ? -1 : 1);
      choices[(next + choices.length) % choices.length]?.focus();
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (key === 'escape') {
      if (showDrawer) dismissSettings();
      else if (exit) exit();
      else return;
    } else if (key === 'arrowleft') select(current - 1);
    else if (key === 'arrowright') select(current + 1);
    else if (key === 'home') select(0);
    else if (key === 'end') select(deck.length - 1);
    else if (key === '+' || key === '=') applyZoom(zoom * 1.22);
    else if (key === '-' || key === '_') applyZoom(zoom / 1.22);
    else if (key === '0') applyZoom(1);
    else if (!event.repeat && key === 'f') toggleFlip();
    else if (!event.repeat && key === 'l') toggleLoupe();
    else if (!event.repeat && key === 'x') onTypographyChange(!showTypography);
    else if (key === 'g' && presentation === 'embedded' && onBackToGrid) onBackToGrid();
    else return;
    event.stopPropagation();
    event.preventDefault();
  }

  useLayoutEffect(() => {
    const target: HTMLElement | null = root.current?.closest('dialog') ?? root.current;
    if (!target) return;
    target.addEventListener('keydown', onKey);
    return () => target.removeEventListener('keydown', onKey);
  });

  const hint = loupeEnabled
    ? '移动放大镜查看细节'
    : zoomed ? '拖动平移，双击还原'
      : renderMode === '2d' ? '轻点翻面，双击放大'
        : '拖动旋转，轻点翻面，双击放大';

  return (
    <section
      className="inspection"
      aria-label="单卡精赏"
      ref={root}
      data-drawer={showDrawer}
      data-chrome={!hideChrome}
      data-mode={presentation}
      style={{ '--card-light': card.palette.accent } as React.CSSProperties}
    >
      {!hideChrome && (
        <header className="inspection-head">
          <div aria-live="polite" aria-atomic="true">
            <h2 title={secondary}>{primary}</h2>
            <p>
              <b>{card.rarity}</b>
              <span>{card.code}</span>
              {multi && <span>{current + 1} / {deck.length}</span>}
            </p>
          </div>
          {exit && (
            <button type="button" className="icon-disc inspection-exit" onClick={exit}
              aria-label={onClose ? '关闭单卡精赏' : '返回展墙总览'} title="关闭 (Esc)">
              <X size={21} />
            </button>
          )}
          <button type="button" className="icon-disc inspection-heart" aria-pressed={favorite}
            aria-label={favorite ? '移出心愿' : '加入心愿'} title={favorite ? '移出心愿' : '加入心愿'}
            onClick={() => toggleFavorite(card)}>
            <Heart size={20} fill={favorite ? 'currentColor' : 'none'} />
          </button>
        </header>
      )}
      <div className="inspection-stage">
        <ParallaxCardViewer
          card={card} deckSize={deck.length} studioTheme={studioTheme} encased={encased}
          flipped={flipped} onFlippedChange={onFlippedChange} backMode={backMode}
          renderMode={renderMode} showTypography={showTypography} foilOverride={foilOverride}
          loupeEnabled={loupeEnabled} framing="cinema" soundEnabled={!soundMuted}
          gyroEnabled={gyroEnabled} zoom={zoom} onZoomChange={setZoom}
          minZoom={MIN_ZOOM} maxZoom={MAX_ZOOM} onFlatPreviewChange={setFlatPreview}
        />
      </div>

      {!hideChrome && (
        <footer className="inspection-foot">
          <p className="inspection-hint">{hint}</p>
          {multi && (
            <div className="inspection-deck" role="group" aria-label="切换卡牌">
              <button className="icon-disc" type="button" aria-label="上一张" title="上一张 (←)" onClick={() => select(current - 1)}>
                <ChevronLeft size={23} />
              </button>
              <div className="inspection-strip">
                {deck.map((item, i) => {
                  const selected = i === current;
                  const name = splitCardTitle(item.title).primary;
                  return (
                    <button type="button" key={item.id} ref={selected ? selectedThumb : undefined}
                      aria-label={name} title={name} aria-current={selected ? 'true' : undefined}
                      tabIndex={selected ? 0 : -1} onClick={() => select(i)}>
                      <img src={item.coverImageSrc} draggable={false} loading="lazy" alt="" />
                    </button>
                  );
                })}
              </div>
              <button className="icon-disc" type="button" aria-label="下一张" title="下一张 (→)" onClick={() => select(current + 1)}>
                <ChevronRight size={23} />
              </button>
            </div>
          )}
          <div role="group" aria-label="精赏工具" className="inspection-tools">
            <div className="inspection-zoom" role="group" aria-label="光学缩放">
              <button type="button" aria-label="缩小" title="缩小 (−)" disabled={zoom <= MIN_ZOOM}
                onClick={() => applyZoom(zoom / 1.22)}><Minus size={17} /></button>
              <button type="button" className="inspection-dial" aria-label={`当前缩放 ${zoomPercent}%，点击${zoomPercent === 100 ? '放大' : '还原'}`}
                title="左右拖动缩放，按 0 还原"
                onPointerDown={event => {
                  if (!event.isPrimary || event.button !== 0) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  scrub.current = { start: event.clientX, zoom, moved: false };
                }}
                onPointerMove={event => {
                  if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
                  const dx = event.clientX - scrub.current.start;
                  if (Math.abs(dx) < 4 && !scrub.current.moved) return;
                  scrub.current.moved = true;
                  const next = scrub.current.zoom * Math.exp(dx * 0.01);
                  applyZoom(Math.abs(next - 1) < 0.03 ? 1 : next, true);
                }}
                onClick={event => {
                  if (!event.detail || !scrub.current.moved) applyZoom(zoomPercent === 100 ? 1.85 : 1);
                }}>
                {zoomPercent}%
                <span style={{ backgroundSize: `${(zoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM) * 100}% 100%` }} />
              </button>
              <button type="button" aria-label="放大" title="放大 (+)" disabled={zoom >= MAX_ZOOM}
                onClick={() => applyZoom(zoom * 1.22)}><Plus size={17} /></button>
            </div>
            <button type="button" onClick={toggleFlip} aria-pressed={flipped} title="翻面 (F)">
              <FlipHorizontal2 size={19} />翻面
            </button>
            <button type="button" onClick={toggleLoupe} aria-pressed={loupeEnabled} title="2.38× 放大镜 (L)">
              <ScanSearch size={19} />放大镜
            </button>
            <button type="button" onClick={toggleCase} aria-pressed={encased} title={encased ? '取出评级壳' : '装入评级壳'}>
              <ShieldCheck size={19} />评级壳
            </button>
            <button type="button" ref={settingsTrigger} aria-expanded={showDrawer}
              aria-controls={showDrawer ? drawerId : undefined} onClick={() => setDrawerOpen(true)}>
              <SlidersHorizontal size={18} />工艺
            </button>
          </div>
        </footer>
      )}

      {showDrawer && (
        <aside className="inspection-settings" id={drawerId} aria-label="工艺与观赏设置">
          <div className="inspection-settings-head">
            <h3>工艺与观赏</h3>
            <button type="button" aria-label="收起工艺面板" onClick={dismissSettings} ref={closeSettings}><X size={19} /></button>
          </div>
          <div className="inspection-options">
            <div role="group" aria-label="观赏面">
              {(['front', 'collector-back', 'closeup'] as const).map((option, idx) => (
                <button key={option} type="button" aria-pressed={option === face}
                  onClick={() => {
                    if (option !== 'front') onBackModeChange(option);
                    if ((option === 'front') === flipped) toggleFlip();
                  }}>
                  {['正面', '典藏背', '特写背'][idx]}
                </button>
              ))}
            </div>
            <h4>镀膜工艺</h4>
            <div role="group" aria-label="镀膜工艺" className="inspection-foils">
              {FOILS.map(option => (
                <button type="button" key={option.id ?? 'original'} aria-pressed={foilOverride === option.id}
                  onClick={() => {
                    onFoilChange(option.id);
                    if (renderMode !== '3d') onRenderModeChange('3d');
                    if (flipped && backMode === 'collector-back') toggleFlip();
                    if (!soundMuted) defaultParallaxFoley.playInspectPop();
                  }}>
                  <i aria-hidden="true" style={{ background: option.id ? foilSamples[option.id] : undefined }}>
                    {!option.id && <img src={card.coverImageSrc} alt="" />}
                  </i>
                  {option.label}
                </button>
              ))}
            </div>
            <h4>显示</h4>
            {flatPreview && <p role="status">当前使用平面预览，镀膜效果已简化。</p>}
            <div role="group" aria-label="渲染模式">
              <button type="button" aria-pressed={renderMode === '3d'} onClick={() => onRenderModeChange('3d')}>
                {flatPreview ? '镀膜预览' : '3D 景箱'}
              </button>
              <button type="button" aria-pressed={renderMode === '2d'} onClick={() => onRenderModeChange('2d')}>2D 原画</button>
            </div>
            <div role="group" aria-label="附加选项">
              <button type="button" onClick={toggleCase} aria-pressed={encased}>评级壳</button>
              <button type="button" onClick={toggleLoupe} aria-pressed={loupeEnabled}>放大镜</button>
              <button type="button" onClick={() => {
                onTypographyChange(!showTypography);
                if (flipped) toggleFlip();
              }} aria-pressed={showTypography} title="表层铭文 (X)">铭文</button>
            </div>
            <h4>光学缩放</h4>
            <div role="group" aria-label="缩放预设">
              {[0.7, 1, 1.7, 2.4].map(value => (
                <button type="button" key={value} onClick={() => applyZoom(value)}
                  aria-pressed={Math.abs(zoom - value) < 0.01}>{value}×</button>
              ))}
            </div>
          </div>
        </aside>
      )}
    </section>
  );
}
