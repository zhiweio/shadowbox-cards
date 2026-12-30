import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useMediaQuery } from '@/lib/useMediaQuery';
import {
  ChevronLeft, ChevronRight, Rotate3d, Heart, Layers, Minus, Plus, ScanSearch,
  ShieldCheck, Sliders, Sparkles, X,
} from './Icons';
import {
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassScrollArea,
  GlassTabs,
} from '@/components/liquid-glass';
import { Switch } from '@/components/liquid-glass/controls/Switch';
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider';
import {
  saveCardBackOverride,
  useCardBack,
  useCardBackOverride,
  type CardBackId,
} from '@/lib/cardBacks';
import { cardKey, useCollection } from '@/lib/collection';
import { characterFor } from '@/lib/editions';
import { foilOptions, foilSamples } from '@/lib/foils';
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
import { CardBackPicker } from './CardBackPicker';
import { CelestialSky } from './CelestialSky';
import './SingleCardStage.css';

const MIN_ZOOM = 0.55;
const MAX_ZOOM = 2.6;
const COMPACT_INSPECT_QUERY = '(max-width: 820px), (max-height: 520px) and (orientation: landscape)';
const RENDER_MODE_OPTIONS = [
  { value: '3d' as CardRenderMode, label: '3D 闪卡', icon: <Sparkles /> },
  { value: '2d' as CardRenderMode, label: '2D', icon: <Layers /> },
];
const PREVIEW_MODE_OPTIONS = [
  { ...RENDER_MODE_OPTIONS[0], label: '镀膜预览' },
  RENDER_MODE_OPTIONS[1],
];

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
  backOverride?: CardBackId | null;
  backMode: 'collector-back' | 'closeup';
  presentation?: 'embedded' | 'modal';
  hideChrome?: boolean;
  showLayersLink?: boolean;
  onEncasedChange: (v: boolean) => void;
  onFlippedChange: (v: boolean) => void;
  onLoupeChange: (v: boolean) => void;
  onFoilChange: (v: CardFoilFinish | null) => void;
  onBackOverrideChange?: (v: CardBackId | null) => void;
  onBackModeChange: (v: 'collector-back' | 'closeup') => void;
  onRenderModeChange: (v: CardRenderMode) => void;
  onTypographyChange: (v: boolean) => void;
  onSelectCard: (card: ParallaxCardItem) => void;
  onBackToGrid?: () => void;
  onClose?: () => void;
}

export function SingleCardStage({
  card, deck, studioTheme, renderMode, showTypography, soundMuted, gyroEnabled, encased,
  flipped, loupeEnabled, foilOverride, backOverride, backMode, presentation = 'embedded', hideChrome = false,
  showLayersLink = true,
  onEncasedChange, onFlippedChange, onLoupeChange, onFoilChange, onBackOverrideChange, onBackModeChange,
  onRenderModeChange, onTypographyChange, onSelectCard, onBackToGrid, onClose,
}: SingleCardStageProps) {
  const { favorites, toggleFavorite } = useCollection();
  const favorite = favorites.has(cardKey(card));
  const storedBackOverride = useCardBackOverride(card);
  const currentBackOverride = backOverride !== undefined ? backOverride : storedBackOverride;
  const activeBackEdition = useCardBack(card, currentBackOverride);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [flatPreview, setFlatPreview] = useState(false);
  const compact = useMediaQuery(COMPACT_INSPECT_QUERY);
  const drawerId = useId();
  const root = useRef<HTMLElement>(null);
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
  const dark = studioTheme === 'obsidian';
  const accentHex = dark ? '#ffcf58' : '#2462eb';
  const barSize = compact ? 'md' : 'lg';
  const toolSize = compact ? 'sm' : 'lg';
  const iconSquare = compact ? 'w-10 !px-0' : 'w-12 !px-0';
  const is3D = renderMode === '3d';
  const foilMode = flatPreview ? '平面镀膜预览' : '3D 闪卡';
  const activeFoilId = foilOverride ?? card.foilFinish ?? (card.isChase ? 'chase-engraved' : 'enamel');
  const activeFoilLabel = FOIL_CRAFT_OPTIONS.find(option => option.id === activeFoilId)?.label;
  const characterId = characterFor(card).id;
  const layersHref = showLayersLink && presentation === 'modal' && characterId
    ? `/?view=prints&pack=${characterId}&card=${card.code}&theme=${studioTheme}`
    : undefined;

  useLayoutEffect(() => { setZoom(1); }, [card.id]);
  useLayoutEffect(() => {
    const thumb = selectedThumb.current;
    const strip = thumb?.parentElement;
    if (!thumb || !strip || showDrawer) return;
    let width = strip.clientWidth;
    const center = () => { strip.scrollLeft = thumb.offsetLeft - (width - thumb.clientWidth) / 2; };
    center();
    if (strip.contains(document.activeElement)) thumb.focus({ preventScroll: true });

    const resize = new ResizeObserver(() => {
      if (width === strip.clientWidth) return;
      width = strip.clientWidth;
      if (thumb.offsetLeft < strip.scrollLeft || thumb.offsetLeft + thumb.offsetWidth > strip.scrollLeft + width) {
        center();
      }
    });
    resize.observe(strip);
    return () => resize.disconnect();
  }, [card.id, showDrawer, hideChrome]);

  const restoreFocus = useRef(false);
  useLayoutEffect(() => {
    if (showDrawer) {
      closeSettings.current?.focus({ preventScroll: true });
      restoreFocus.current = true;
    } else if (restoreFocus.current) {
      root.current?.querySelector<HTMLButtonElement>('[data-craft-trigger]')?.focus({ preventScroll: true });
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

  function changeRenderMode(next: CardRenderMode) {
    if (next === renderMode) return;
    onRenderModeChange(next);
    if (!soundMuted) {
      if (next === '3d') defaultParallaxFoley.playInspectPop();
      else defaultParallaxFoley.playDropBack();
    }
  }

  function onKey(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    const key = event.key.toLowerCase();
    const target = event.target as Element;
    const dismissSlider = showDrawer && key === 'escape' && target.matches('.inspection-zoom-slider input[type="range"]');
    if (!dismissSlider && target.matches('input, select, textarea, [contenteditable]')) return;
    if (['arrowleft', 'arrowright', 'home', 'end'].includes(key) &&
      target.closest('[role="radiogroup"], [role="toolbar"]')) return;
    if (key === 'escape') {
      if (!showDrawer && !exit) return;
      if (!event.repeat) (showDrawer ? dismissSettings : exit)?.();
    } else if (key === 'arrowleft') select(current - 1);
    else if (key === 'arrowright') select(current + 1);
    else if (key === 'home') select(0);
    else if (key === 'end') select(deck.length - 1);
    else if (key === '+' || key === '=') applyZoom(zoom * 1.22);
    else if (key === '-' || key === '_') applyZoom(zoom / 1.22);
    else if (key === '0') applyZoom(1);
    else if (!event.repeat && key === '2') changeRenderMode(is3D ? '2d' : '3d');
    else if (!event.repeat && key === '3') changeRenderMode('3d');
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

  const flatHint = flatPreview
    ? '当前为 2D 平面 · 切换到镀膜预览可微倾卡片'
    : '当前为 2D 平面 · 点击下方「3D 闪卡」开启全息视差';
  const hint = loupeEnabled
    ? '移动 2.38× 放大镜细赏金线与微蚀刻'
    : zoomed ? '拖动平移，双击还原'
      : !is3D ? flatHint
        : flatPreview ? '平面镀膜预览 · 拖动微倾，轻点翻面，双击放大'
          : '悬停全息视差 · 拖动 3D 旋转 · 轻点翻面 · 双击放大';

  return (
    <section
      className="inspection"
      aria-label="单卡精赏"
      ref={root}
      data-drawer={showDrawer}
      data-chrome={!hideChrome}
      data-mode={presentation}
    >
      <CelestialSky/>
      {!hideChrome && (
        <header className="inspection-head">
          <div aria-live="polite" aria-atomic="true">
            <h2 title={secondary}>{primary}</h2>
            <p>
              <b>{card.rarity}</b>
              <span>{card.code}</span>
              {!compact && is3D && flipped && backMode === 'collector-back' && (
                <span>
                  {activeBackEdition.rareBadge ? `${activeBackEdition.rareBadge} · ` : ''}
                  {activeBackEdition.labelCn}
                </span>
              )}
              {!compact && is3D && !(flipped && backMode === 'collector-back') && activeFoilLabel && (
                <span>{activeFoilLabel}</span>
              )}
              {multi && <span>{current + 1} / {deck.length}</span>}
            </p>
          </div>
          <div className="inspection-head-actions">
            {layersHref && (
              <GlassButton
                asChild
                size={barSize}
                className={compact ? iconSquare : undefined}
                aria-label="在人物图册查看分层"
                title="在人物图册查看 7 层印刷拆分"
              >
                <a href={layersHref}>
                  <Layers />
                  {!compact && <span>图层</span>}
                </a>
              </GlassButton>
            )}
            <GlassButton
              size={barSize}
              className={`${iconSquare} ${favorite ? 'glass-heart-active' : ''}`}
              aria-pressed={favorite}
              aria-label={favorite ? '移出心愿' : '加入心愿'}
              title={favorite ? '移出心愿' : '加入心愿'}
              onClick={() => toggleFavorite(card)}
            >
              <Heart variant="solid-tint" />
            </GlassButton>
            {exit && (
              <GlassButton
                size={barSize}
                className={iconSquare}
                onClick={exit}
                autoFocus={presentation === 'modal'}
                aria-label={onClose ? '关闭单卡精赏' : '返回展墙总览'}
                title="关闭 (Esc)"
              >
                <X />
              </GlassButton>
            )}
          </div>
        </header>
      )}
      <div className="inspection-stage">
        <ParallaxCardViewer
          card={card} deckSize={deck.length} studioTheme={studioTheme} encased={encased}
          flipped={flipped} onFlippedChange={onFlippedChange} backMode={backMode}
          renderMode={renderMode} showTypography={showTypography} foilOverride={foilOverride}
          backOverride={currentBackOverride}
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
              <GlassButton size="md" className="w-10 !px-0 shrink-0" aria-label="上一张" title="上一张 (←)" onClick={() => select(current - 1)}>
                <ChevronLeft />
              </GlassButton>
              <div className="inspection-strip-shell">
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
              </div>
              <GlassButton size="md" className="w-10 !px-0 shrink-0" aria-label="下一张" title="下一张 (→)" onClick={() => select(current + 1)}>
                <ChevronRight />
              </GlassButton>
            </div>
          )}

          {!compact && (
            <GlassTabs<CardRenderMode>
              aria-label={flatPreview ? '切换平面镀膜预览或 2D 平面' : '切换 3D 全息闪卡或 2D 平面'}
              size={barSize}
              value={renderMode}
              onValueChange={changeRenderMode}
              options={flatPreview ? PREVIEW_MODE_OPTIONS : RENDER_MODE_OPTIONS}
              className="inspection-mode-tabs"
              highlightClassName="bg-white/95 text-[#154fc8] shadow-xs dark:bg-white/16 dark:text-[#85ceff]"
            />
          )}

          <GlassButtonGroup aria-label="精赏工具" size={toolSize} className="inspection-tools-group">
            <GlassButtonGroup aria-label="光学缩放" size={toolSize}>
              <GlassButtonGroupItem
                aria-label="缩小"
                title="缩小 (−)"
                className="px-0"
                disabled={zoom <= MIN_ZOOM}
                onClick={() => applyZoom(zoom / 1.22)}
              >
                <Minus />
              </GlassButtonGroupItem>
              <GlassButtonGroupItem
                className={`inspection-dial ${compact ? '!px-1.5' : '!px-2.5'}`}
                aria-label={`当前缩放 ${zoomPercent}%，点击${zoomPercent === 100 ? '放大' : '还原'}`}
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
                }}
              >
                <span className="inspection-dial-inner">
                  <span>{zoomPercent}%</span>
                  <span className="inspection-dial-track" aria-hidden="true">
                    <i style={{ transform: `scaleX(${(zoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM)})` }} />
                  </span>
                </span>
              </GlassButtonGroupItem>
              <GlassButtonGroupItem
                aria-label="放大"
                title="放大 (+)"
                className="px-0"
                disabled={zoom >= MAX_ZOOM}
                onClick={() => applyZoom(zoom * 1.22)}
              >
                <Plus />
              </GlassButtonGroupItem>
            </GlassButtonGroup>

            <GlassButtonGroup aria-label="检视操作" size={toolSize}>
              {compact && (
                <GlassButtonGroupItem
                  onClick={() => changeRenderMode(is3D ? '2d' : '3d')}
                  aria-pressed={is3D}
                  aria-label={is3D ? `${foilMode}中，切换 2D 平面` : `2D 平面中，切换 ${foilMode}`}
                  title={is3D ? '切换 2D 平面 (2)' : `切换 ${foilMode} (2)`}
                  className={`${is3D && flatPreview ? '!px-1' : '!px-2'} !gap-1 ${is3D ? 'glass-pill-active' : ''}`}
                >
                  {is3D ? <Sparkles /> : <Layers />}
                  <span className="text-[11px] font-bold">{is3D ? flatPreview ? '镀膜' : '3D' : '2D'}</span>
                </GlassButtonGroupItem>
              )}
              <GlassButtonGroupItem
                onClick={toggleFlip}
                aria-pressed={flipped}
                aria-label="翻面"
                title="翻面 (F)"
                className={`${compact ? 'px-0' : ''} ${flipped ? 'glass-pill-active' : ''}`}
              >
                <Rotate3d />
                {!compact && <span>翻面</span>}
              </GlassButtonGroupItem>
              <GlassButtonGroupItem
                onClick={toggleLoupe}
                aria-pressed={loupeEnabled}
                aria-label="放大镜"
                title="2.38× 放大镜 (L)"
                className={`${compact ? 'px-0' : ''} ${loupeEnabled ? 'glass-pill-active' : ''}`}
              >
                <ScanSearch />
                {!compact && <span>放大镜</span>}
              </GlassButtonGroupItem>
              <GlassButtonGroupItem
                onClick={toggleCase}
                aria-pressed={encased}
                aria-label="评级壳"
                title={encased ? '取出评级壳' : '装入评级壳'}
                className={`${compact ? 'px-0' : ''} ${encased ? 'glass-pill-active' : ''}`}
              >
                <ShieldCheck />
                {!compact && <span>评级壳</span>}
              </GlassButtonGroupItem>
              <GlassButtonGroupSeparator />
              <GlassButtonGroupItem
                data-craft-trigger=""
                aria-expanded={showDrawer}
                aria-controls={showDrawer ? drawerId : undefined}
                aria-label="工艺与观赏"
                className={compact ? 'px-0' : ''}
                onClick={() => setDrawerOpen(true)}
              >
                <Sliders />
                {!compact && <span>工艺</span>}
              </GlassButtonGroupItem>
            </GlassButtonGroup>
          </GlassButtonGroup>
        </footer>
      )}

      {showDrawer && (
        <aside className="inspection-settings" id={drawerId} aria-label="工艺与观赏设置">
          <div className="inspection-settings-head">
            <h3>工艺与观赏</h3>
            <GlassButton size="sm" className="w-8 !px-0" aria-label="收起工艺面板" onClick={dismissSettings} ref={closeSettings}>
              <X />
            </GlassButton>
          </div>
          <GlassScrollArea className="inspection-options-area min-h-0 flex-1" viewportClassName="inspection-options" insetRight={4} insetBlock={8}>
            <GlassTabs<'front' | 'collector-back' | 'closeup'>
              aria-label="观赏面"
              size="sm"
              className="w-full"
              value={face}
              onValueChange={option => {
                if (option !== 'front') onBackModeChange(option);
                if ((option === 'front') === flipped) toggleFlip();
              }}
              options={[
                { value: 'front', label: '正面' },
                { value: 'collector-back', label: '典藏背' },
                { value: 'closeup', label: '特写背' },
              ]}
              highlightClassName="bg-white/95 text-[#154fc8] shadow-xs dark:bg-white/16 dark:text-[#85ceff]"
            />

            <h4>典藏卡背</h4>
            <CardBackPicker
              card={card}
              value={currentBackOverride}
              density="drawer"
              onChange={(nextId, edition) => {
                saveCardBackOverride(card, nextId);
                onBackOverrideChange?.(nextId);
                onBackModeChange('collector-back');
                if (!flipped) onFlippedChange(true);
                if (!soundMuted) defaultParallaxFoley.playShimmer(edition.tier === 'collector-rare');
              }}
            />

            <h4>镀膜工艺</h4>
            <div role="group" aria-label="镀膜工艺" className="inspection-foils">
              {foilOptions.map(option => (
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
                  <span>{option.label}</span>
                </button>
              ))}
            </div>

            <h4>显示</h4>
            {flatPreview && <p role="status">当前使用平面预览，镀膜效果已简化。</p>}
            <GlassTabs<CardRenderMode>
              aria-label="渲染模式"
              size="sm"
              className="w-full"
              value={renderMode}
              onValueChange={changeRenderMode}
              options={[
                { value: '3d', label: flatPreview ? '镀膜预览' : '3D 全息闪卡' },
                { value: '2d', label: '2D 平面' },
              ]}
              highlightClassName="bg-white/95 text-[#154fc8] shadow-xs dark:bg-white/16 dark:text-[#85ceff]"
            />

            <div className="inspection-switches">
              <div className="inspection-switch-row">
                <span>评级壳</span>
                <Switch label="" size="sm" checked={encased} onChange={toggleCase} color={accentHex} theme={dark ? 'dark' : 'light'} />
              </div>
              <div className="inspection-switch-row">
                <span>放大镜</span>
                <Switch label="" size="sm" checked={loupeEnabled} onChange={toggleLoupe} color={accentHex} theme={dark ? 'dark' : 'light'} />
              </div>
              <div className="inspection-switch-row">
                <span>表层铭文</span>
                <Switch
                  label=""
                  size="sm"
                  checked={showTypography}
                  onChange={next => {
                    onTypographyChange(next);
                    if (flipped) toggleFlip();
                  }}
                  color={accentHex}
                  theme={dark ? 'dark' : 'light'}
                />
              </div>
            </div>

            <h4>光学缩放</h4>
            <div className="inspection-zoom-slider">
              <RangeSlider
                label="倍率 (%)"
                value={zoomPercent}
                min={55}
                max={260}
                step={5}
                size="sm"
                color={accentHex}
                theme={dark ? 'dark' : 'light'}
                onChange={pct => applyZoom(pct / 100, true)}
              />
              <div className="inspection-zoom-presets" role="group" aria-label="缩放预设">
                {[0.7, 1, 1.7, 2.4].map(value => (
                  <button type="button" key={value} onClick={() => applyZoom(value)}
                    aria-pressed={Math.abs(zoom - value) < 0.04}>{value}×</button>
                ))}
              </div>
            </div>
          </GlassScrollArea>
        </aside>
      )}
    </section>
  );
}
