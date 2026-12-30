import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines, ChevronDown, ChevronLeft, ChevronRight, Rotate3d, Gem,
  Layers, Orbit, RotateCw, RotateCcw, ScanSearch, ShieldCheck, Type, Volume2,
} from './Icons';
import {
  GlassActionButton,
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassTabs,
} from '@/components/liquid-glass';
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider';
import { Switch } from '@/components/liquid-glass/controls/Switch';
import { toast } from '@/components/liquid-glass/glass-toast';
import {
  getCardBackOverride,
  resolveCardBack,
  saveCardBackOverride,
  type CardBackEdition,
  type CardBackId,
} from '@/lib/cardBacks';
import { characterFor, editionName } from '@/lib/editions';
import { foilOptions, getFinish, saveFinish, foilSamples } from '@/lib/foils';
import { defaultParallaxFoley } from '@/lib/parallax-cards/audio/packFoleySynth';
import { ParallaxCardViewer } from '@/lib/parallax-cards/components/ParallaxCardViewer';
import { useParallaxTilt } from '@/lib/parallax-cards/physics/useParallaxTilt';
import type { EnrichedPackEntry } from '@/lib/parallax-cards/presets/packRegistry';
import {
  type CardFoilFinish, type CardRenderMode, type StudioThemeMode,
} from '@/lib/parallax-cards/types';
import { splitCardTitle } from '@/lib/typography';
import { CardBackPicker } from './CardBackPicker';
import { KineticSerifTitle } from './KineticSerifTitle';
import '@/styles/atelier.css';

interface CraftAtelierViewProps {
  pack: EnrichedPackEntry;
  index: number;
  studioTheme: StudioThemeMode;
  renderMode: CardRenderMode;
  showTypography: boolean;
  onRenderModeChange: (mode: CardRenderMode) => void;
  onTypographyChange: (show: boolean) => void;
  soundEnabled: boolean;
  gyroEnabled: boolean;
  onChoosePack: () => void;
  onSelect: (index: number) => void;
  onSound: () => void;
}

const FOLEY_GROUPS: ReadonlyArray<{
  group: string;
  items: Array<{ label: string; trigger: () => void }>;
}> = [
  {
    group: '拆包触感',
    items: [
      { label: '气囊按压', trigger: () => defaultParallaxFoley.playBellyPress() },
      { label: '铝箔褶皱', trigger: () => defaultParallaxFoley.playCreak(0.8) },
      { label: '撕口咬合', trigger: () => defaultParallaxFoley.playNotchSnap() },
      { label: '撕裂行进', trigger: () => defaultParallaxFoley.playTear(0.6) },
      { label: '泄压排气', trigger: () => defaultParallaxFoley.playAirExhale() },
      { label: '封条脱离', trigger: () => defaultParallaxFoley.playStripOff() },
      { label: '卡堆滑出', trigger: () => defaultParallaxFoley.playSlide(0.5) },
    ],
  },
  {
    group: '特效演出',
    items: [
      { label: '居合斩裂', trigger: () => defaultParallaxFoley.playSlashCut() },
      { label: '雷击召唤', trigger: () => defaultParallaxFoley.playLightningStrikes(3) },
      { label: '体素重组', trigger: () => defaultParallaxFoley.playVoxelRebuild() },
      { label: '封印碎裂', trigger: () => defaultParallaxFoley.playCrystalShatter() },
      { label: '维度星门', trigger: () => defaultParallaxFoley.playVortexImplode() },
      { label: '升阶蓄力', trigger: () => defaultParallaxFoley.playFakeoutCharge() },
      { label: '隐藏破壳', trigger: () => defaultParallaxFoley.playFakeoutBreak() },
    ],
  },
  {
    group: '检视与评级',
    items: [
      { label: '切牌滑过', trigger: () => defaultParallaxFoley.playCardSwipe(0.8) },
      { label: '弹出检视', trigger: () => defaultParallaxFoley.playInspectPop() },
      { label: '落回卡堆', trigger: () => defaultParallaxFoley.playDropBack() },
      { label: '虹彩流光', trigger: () => defaultParallaxFoley.playShimmer(true) },
      { label: '评级锁盒', trigger: () => defaultParallaxFoley.playSlabLock() },
      { label: '重新封包', trigger: () => defaultParallaxFoley.playReseal() },
      { label: '激光扫描', trigger: () => defaultParallaxFoley.playGradeLaserScan() },
      { label: '变焦刻度', trigger: () => defaultParallaxFoley.playZoomDetent(1.0) },
    ],
  },
];

type AtelierPanel = 'foil' | 'back' | 'text' | 'motion' | 'sound';

function MotionPad({ gyro }: { gyro: boolean }) {
  const { tiltRef, setPointerTarget } = useParallaxTilt({ gyroEnabled: gyro });
  const tile = useRef<HTMLOutputElement>(null);
  useEffect(() => {
    const timer = window.setInterval(() => {
      const el = tile.current;
      if (!el) return;
      const { x, y } = tiltRef.current;
      el.style.transform = 'perspective(500px) rotateX(' + (-y * 25) + 'deg) rotateY(' + (x * 32) + 'deg)';
      el.textContent = 'X ' + x.toFixed(2) + '   Y ' + y.toFixed(2);
    }, 40);
    return () => window.clearInterval(timer);
  }, [tiltRef]);

  return (
    <div className="motion-pad" onPointerMove={e => {
      const rect = e.currentTarget.getBoundingClientRect();
      setPointerTarget((e.clientX - rect.left) / rect.width * 2 - 1, 1 - (e.clientY - rect.top) / rect.height * 2, true);
    }} onPointerLeave={() => setPointerTarget(0, 0, false)} onPointerCancel={() => setPointerTarget(0, 0, false)}>
      <output aria-live="off" ref={tile}/>
    </div>
  );
}

export function CraftAtelierView({
  pack, index, studioTheme, renderMode, showTypography, onRenderModeChange,
  onTypographyChange, soundEnabled, gyroEnabled, onChoosePack, onSelect, onSound,
}: CraftAtelierViewProps) {
  const { cards } = pack;
  const card = cards[index];
  const { primary, secondary } = splitCardTitle(card.title);
  const [panel, setPanel] = useState<AtelierPanel>('foil');
  const [foil, setFoil] = useState(() => getFinish(card));
  const [savedFoil, setSavedFoil] = useState(() => getFinish(card));
  const [backId, setBackId] = useState<CardBackId | null>(() => getCardBackOverride(card));
  const [savedBackId, setSavedBackId] = useState<CardBackId | null>(() => getCardBackOverride(card));
  const [message, setMessage] = useState('');
  const editor = useRef<HTMLDivElement>(null);
  const activeTile = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    editor.current?.scrollTo(0, 0);
  }, [panel]);
  useLayoutEffect(() => {
    const list = editor.current;
    const tile = activeTile.current;
    if (!list || !tile) return;
    const bounds = list.getBoundingClientRect();
    const item = tile.getBoundingClientRect();
    if (item.top < bounds.top) list.scrollTop += item.top - bounds.top;
    else if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom;
  }, [card, panel, foil]);

  const [flipped, setFlipped] = useState(false);
  const [detail, setDetail] = useState(false);
  const [slab, setSlab] = useState(false);
  const [lens, setLens] = useState(false);
  const [flat, setFlat] = useState(false);
  const [shear, setShear] = useState(0);
  const [replay, setReplay] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [soundName, setSoundName] = useState('');
  const stereo = renderMode === '3d';
  const dark = studioTheme === 'obsidian';
  const accentHex = dark ? '#ffcf58' : '#2462eb';
  const active = foil ?? card.foilFinish;
  const selected = foilOptions.find(option => option.id === active);
  const changed = foil !== savedFoil;
  const activeBack = resolveCardBack(card, backId);
  const backChanged = backId !== savedBackId;
  const faceMode = !flipped ? 'front' : detail ? 'closeup' : 'collector-back';

  const tabOptions = useMemo(
    () => [
      { value: 'foil' as AtelierPanel, label: '镀膜', icon: <Gem /> },
      { value: 'back' as AtelierPanel, label: '卡背', icon: <Layers /> },
      { value: 'text' as AtelierPanel, label: '铭文', icon: <Type /> },
      { value: 'motion' as AtelierPanel, label: '视差', icon: <Orbit /> },
      { value: 'sound' as AtelierPanel, label: '声效', icon: <AudioLines /> },
    ],
    [],
  );

  function step(delta: number) {
    const next = (index + delta + cards.length) % cards.length;
    const nextCard = cards[next];
    const nextFinish = getFinish(nextCard);
    const nextBack = getCardBackOverride(nextCard);
    setZoom(1);
    setFoil(nextFinish);
    setSavedFoil(nextFinish);
    setBackId(nextBack);
    setSavedBackId(nextBack);
    setFlipped(panel === 'back');
    setDetail(false);
    setLens(false);
    setMessage('');
    onSelect(next);
    if (soundEnabled) defaultParallaxFoley.playCardSwipe(.4, delta * .32);
  }

  function pick(value: CardFoilFinish | null) {
    setFoil(value);
    setMessage('');
    setFlipped(false);
    if (!stereo) onRenderModeChange('3d');
    if (soundEnabled) defaultParallaxFoley.playShimmer(card.isChase);
  }

  function pickBack(value: CardBackId | null, edition: CardBackEdition) {
    setBackId(value);
    setMessage('');
    setDetail(false);
    setFlipped(true);
    if (!stereo) onRenderModeChange('3d');
    if (soundEnabled) defaultParallaxFoley.playShimmer(edition.tier === 'collector-rare');
  }

  async function applyFinish() {
    await new Promise(resolve => window.setTimeout(resolve, 260));
    const persisted = saveFinish(card, foil);
    setSavedFoil(foil);
    const label = selected?.label ?? '原卡工艺';
    setMessage(persisted ? '已保存，可在展厅查看' : '仅本次浏览有效，当前浏览器无法保存');
    if (soundEnabled) defaultParallaxFoley.playSlabLock();
    toast.success('镀膜工艺已应用', {
      description: persisted ? `${characterFor(card).cn} · ${label}` : `${label}（仅本次浏览有效）`,
    });
  }

  async function applyCardBack() {
    await new Promise(resolve => window.setTimeout(resolve, 260));
    const persisted = saveCardBackOverride(card, backId);
    setSavedBackId(backId);
    const label = backId
      ? `${activeBack.rareBadge ? activeBack.rareBadge + ' · ' : ''}${activeBack.labelCn}`
      : `随卡原配（${activeBack.labelCn}）`;
    setMessage(persisted ? '已保存，可在展厅与拆包中查看' : '仅本次浏览有效，当前浏览器无法保存');
    if (soundEnabled) defaultParallaxFoley.playSlabLock();
    toast.success('卡背样式已应用', {
      description: persisted ? `${characterFor(card).cn} · ${label}` : `${label}（仅本次浏览有效）`,
    });
  }

  return (
    <section className="workshop" aria-label="工艺坊">
      <div className="atelier">
        <div className="atelier-head">
          <div>
            <h1>工艺坊</h1>
            <p className="atelier-card-name" aria-live="polite">{characterFor(card).cn} · {primary}</p>
          </div>
          <GlassButton size="md" icon={<ChevronDown />} iconPosition="end" onClick={onChoosePack} aria-haspopup="dialog">
            {editionName(pack.id)}
          </GlassButton>
        </div>

        <div className="atelier-stage">
          <div className="atelier-preview">
            <ParallaxCardViewer
              card={card} deckSize={cards.length} studioTheme={studioTheme}
              encased={slab} backMode={detail ? 'closeup' : 'collector-back'}
              flipped={flipped} onFlippedChange={setFlipped} foilOverride={foil} backOverride={backId} renderMode={renderMode}
              showTypography={showTypography} loupeEnabled={lens} framing="cinema"
              enableZoom zoom={zoom} onZoomChange={setZoom} onFlatPreviewChange={setFlat}
              soundEnabled={soundEnabled} gyroEnabled={gyroEnabled}
            />
            <div className="atelier-nav prev">
              <GlassButton size="md" className="w-10 !px-0" aria-label="上一张" onClick={() => step(-1)}>
                <ChevronLeft />
              </GlassButton>
            </div>
            <div className="atelier-nav next">
              <GlassButton size="md" className="w-10 !px-0" aria-label="下一张" onClick={() => step(1)}>
                <ChevronRight />
              </GlassButton>
            </div>
            {Math.abs(zoom - 1) > .02 && (
              <div className="restore-lens-slot">
                <GlassButton size="sm" icon={<RotateCcw />} iconPosition="start" onClick={() => setZoom(1)}>
                  还原 {Math.round(zoom * 100)}%
                </GlassButton>
              </div>
            )}
          </div>

          <GlassButtonGroup aria-label="快速检视控制" size="md" className="atelier-quick-group">
            <GlassButtonGroupItem
              aria-pressed={flipped}
              className={flipped ? 'glass-pill-active' : ''}
              onClick={() => { setLens(false); setFlipped(!flipped); }}
            >
              <Rotate3d />
              <span>翻面</span>
            </GlassButtonGroupItem>
            <GlassButtonGroupItem
              aria-pressed={lens}
              className={lens ? 'glass-pill-active' : ''}
              onClick={() => { setFlipped(false); setLens(!lens); }}
            >
              <ScanSearch />
              <span>放大镜</span>
            </GlassButtonGroupItem>
            <GlassButtonGroupItem
              aria-pressed={slab}
              className={slab ? 'glass-pill-active' : ''}
              onClick={() => { setSlab(!slab); if (soundEnabled) defaultParallaxFoley.playSlabLock(); }}
            >
              <ShieldCheck />
              <span>评级壳</span>
            </GlassButtonGroupItem>
          </GlassButtonGroup>
        </div>

        <div className="atelier-tabs-wrap">
          <GlassTabs<AtelierPanel>
            aria-label="工艺类别"
            size="md"
            value={panel}
            onValueChange={next => {
              setPanel(next);
              setMessage('');
              if (next === 'back') {
                setDetail(false);
                setFlipped(true);
              } else if (next === 'foil') {
                setFlipped(false);
              }
            }}
            options={tabOptions}
            className="w-full"
            highlightClassName="bg-white/95 text-[#154fc8] shadow-xs dark:bg-white/16 dark:text-[#85ceff]"
          />
        </div>

        <div ref={editor} className="atelier-editor vault-scroll">
          {panel === 'foil' && (
            <div className="foil-picker" role="group" aria-label="选择镀膜">
              {foilOptions.map(({ id, label }) => (
                <button key={id ?? 'original'} ref={foil === id ? activeTile : undefined} aria-pressed={foil === id} onClick={() => pick(id)}>
                  <i aria-hidden="true" style={{ background: id ? foilSamples[id] : undefined }}>
                    {!id && <img src={card.coverImageSrc} alt=""/>}
                  </i>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}

          {panel === 'back' && (
            <CardBackPicker card={card} value={backId} onChange={pickBack} density="studio" />
          )}

          {panel === 'text' && (
            <div className="atelier-panel-stack">
              <button className="letter-sample" onClick={() => setReplay(replay + 1)} aria-label="重播铭文动效">
                <KineticSerifTitle text={primary} slices={5} as="span" key={replay} externalShearPx={shear * 12}/>
                <span>{secondary}</span>
                <RotateCw size={16}/>
              </button>
              <div className="atelier-slider-card">
                <RangeSlider
                  label="字形错位"
                  value={Math.round(shear * 100)}
                  min={-100}
                  max={100}
                  step={5}
                  size="sm"
                  color={accentHex}
                  theme={dark ? 'dark' : 'light'}
                  onChange={v => setShear(v / 100)}
                />
              </div>
              <div className="atelier-toggle-row">
                <span className="inline-flex items-center gap-2 font-medium">
                  <Type size={18} />
                  显示卡面铭文
                </span>
                <Switch
                  label=""
                  size="sm"
                  checked={showTypography}
                  onChange={onTypographyChange}
                  color={accentHex}
                  theme={dark ? 'dark' : 'light'}
                />
              </div>
              <p className="atelier-note">轻点上方铭文重播切层入场动效</p>
            </div>
          )}

          {panel === 'motion' && (
            <div className="atelier-panel-stack">
              <MotionPad gyro={gyroEnabled}/>
              <p className="atelier-note">在感应区滑动，实时查看卡片倾角变化</p>
              <div className="atelier-toggle-row">
                <span className="font-medium">立体视差（3D 景箱）</span>
                <Switch
                  label=""
                  size="sm"
                  checked={stereo}
                  onChange={next => onRenderModeChange(next ? '3d' : '2d')}
                  color={accentHex}
                  theme={dark ? 'dark' : 'light'}
                />
              </div>
              <GlassTabs<'front' | 'collector-back' | 'closeup'>
                aria-label="卡面视角"
                size="md"
                className="w-full"
                value={faceMode}
                onValueChange={next => {
                  if (next === 'front') {
                    setFlipped(false);
                  } else {
                    setDetail(next === 'closeup');
                    setFlipped(true);
                  }
                }}
                options={[
                  { value: 'front', label: '正面原画' },
                  { value: 'collector-back', label: '典藏卡背' },
                  { value: 'closeup', label: '特写卡背' },
                ]}
                highlightClassName="bg-white/95 text-[#154fc8] shadow-xs dark:bg-white/16 dark:text-[#85ceff]"
              />
            </div>
          )}

          {panel === 'sound' && (
            <div className="atelier-panel-stack">
              {!soundEnabled && (
                <GlassButton size="md" material="tinted" className="w-full bg-[#2462eb] text-white dark:bg-[#ffcf58] dark:text-[#132d5a]" icon={<Volume2 />} iconPosition="start" onClick={onSound}>
                  开启音效后试听
                </GlassButton>
              )}
              {FOLEY_GROUPS.map(group => (
                <fieldset key={group.group} className="sound-bank" disabled={!soundEnabled}>
                  <legend>{group.group}</legend>
                  <div className="sound-chips">
                    {group.items.map(({ label, trigger }) => (
                      <button key={label} type="button" data-last={label === soundName} onClick={() => { setSoundName(label); trigger(); }}>
                        {label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          )}
        </div>

        {panel === 'foil' && (
          <div className="atelier-apply">
            <p className="atelier-note" role="status">
              {message || (!stereo ? '选择镀膜后将开启立体视差' : flat
                ? '平面预览 · 镀膜效果已简化'
                : (selected?.label ?? '原卡工艺') + ' · 拖动卡片查看反光')}
            </p>
            <div className="atelier-save">
              <GlassButton size="lg" icon={<RotateCcw />} iconPosition="start" onClick={() => pick(null)} disabled={!foil}>
                还原
              </GlassButton>
              <GlassActionButton
                size="lg"
                material="tinted"
                className="flex-1 bg-[#2462eb] text-white dark:bg-[#ffcf58] dark:text-[#132d5a]"
                resetKey={`${card.id}:${foil ?? 'original'}`}
                pendingLabel="正在应用"
                successLabel="已应用"
                disabled={!changed}
                onAction={applyFinish}
              >
                {changed ? '应用到这张卡' : '已应用'}
              </GlassActionButton>
            </div>
          </div>
        )}
        {panel === 'back' && (
          <div className="atelier-apply">
            <p className="atelier-note" role="status">
              {message || `${activeBack.rareBadge ? `${activeBack.rareBadge} · ` : ''}${activeBack.labelCn} · ${activeBack.taglineCn}`}
            </p>
            <div className="atelier-save">
              <GlassButton
                size="lg"
                icon={<RotateCcw />}
                iconPosition="start"
                onClick={() => pickBack(null, resolveCardBack(card, null))}
                disabled={!backId}
              >
                还原
              </GlassButton>
              <GlassActionButton
                size="lg"
                material="tinted"
                className="flex-1 bg-[#2462eb] text-white dark:bg-[#ffcf58] dark:text-[#132d5a]"
                resetKey={`${card.id}:back:${backId ?? 'auto'}`}
                pendingLabel="正在应用"
                successLabel="已应用"
                disabled={!backChanged}
                onAction={applyCardBack}
              >
                {backChanged ? '应用到这张卡' : '已应用'}
              </GlassActionButton>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
