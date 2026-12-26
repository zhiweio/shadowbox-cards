import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AudioLines, Check, ChevronDown, ChevronLeft, ChevronRight, FlipHorizontal2, Gem,
  Orbit, RefreshCw, RotateCcw, ScanSearch, ShieldCheck, Type, Volume2,
} from 'lucide-react';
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

const panels = [
  ['foil', '镀膜', Gem], ['text', '铭文', Type], ['motion', '视差', Orbit], ['sound', '声效', AudioLines],
] as const;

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
  const [panel, setPanel] = useState<typeof panels[number][0]>('foil');
  const [foil, setFoil] = useState(() => getFinish(card));
  const [message, setMessage] = useState('');
  const editor = useRef<HTMLDivElement>(null);
  const activeTile = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    editor.current?.scrollTo(0, 0);
  }, [panel]);
  useLayoutEffect(() => {
    activeTile.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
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
  const active = foil ?? card.foilFinish;
  const selected = foilOptions.find(option => option.id === active);
  const changed = foil !== getFinish(card);

  function step(delta: number) {
    const next = (index + delta + cards.length) % cards.length;
    setZoom(1);
    setFoil(getFinish(cards[next]));
    setFlipped(false);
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

  return (
    <section className="workshop" aria-label="工艺坊">
      <div className="atelier">
        <div className="atelier-head">
          <div>
            <h1>工艺坊</h1>
            <p className="atelier-card-name" aria-live="polite">{characterFor(card).cn} · {primary}</p>
          </div>
          <button onClick={onChoosePack} aria-haspopup="dialog">
            {editionName(pack.id)}<ChevronDown size={16}/>
          </button>
        </div>
        <div className="atelier-stage">
          <div className="atelier-preview">
            <ParallaxCardViewer
              card={card} deckSize={cards.length} studioTheme={studioTheme}
              encased={slab} backMode={detail ? 'closeup' : 'collector-back'}
              flipped={flipped} onFlippedChange={setFlipped} foilOverride={foil} renderMode={renderMode}
              showTypography={showTypography} loupeEnabled={lens} framing="cinema"
              enableZoom zoom={zoom} onZoomChange={setZoom} onFlatPreviewChange={setFlat}
              soundEnabled={soundEnabled} gyroEnabled={gyroEnabled}
            />
            <button aria-label="上一张" className="icon-disc" onClick={() => step(-1)}><ChevronLeft/></button>
            <button aria-label="下一张" className="icon-disc" onClick={() => step(1)}><ChevronRight/></button>
            {Math.abs(zoom - 1) > .02 && <button className="restore-lens sky-glass" onClick={() => setZoom(1)}>
              <RotateCcw size={15}/>还原 {Math.round(zoom*100)}%
            </button>}
          </div>
          <div className="atelier-quick">
            <button aria-pressed={flipped} onClick={() => { setLens(false); setFlipped(!flipped); }}><FlipHorizontal2/>翻面</button>
            <button aria-pressed={lens} onClick={() => { setFlipped(false); setLens(!lens); }}><ScanSearch/>放大镜</button>
            <button aria-pressed={slab} onClick={() => { setSlab(!slab); if (soundEnabled) defaultParallaxFoley.playSlabLock(); }}><ShieldCheck/>评级壳</button>
          </div>
        </div>

        <div className="atelier-tabs" role="group" aria-label="工艺类别">
          {panels.map(([id, name, Icon]) => (
            <button key={id} aria-pressed={id === panel} onClick={() => setPanel(id)}><Icon/>{name}</button>
          ))}
        </div>
        <div ref={editor} className="atelier-editor">
          {panel === 'foil' && (
            <div className="foil-picker" role="group" aria-label="选择镀膜">
              {foilOptions.map(({ id, label }) => (
                <button key={id ?? 'original'} ref={foil === id ? activeTile : undefined} aria-pressed={foil === id} onClick={() => pick(id)}>
                  <i aria-hidden="true" style={{ background: id ? foilSamples[id] : undefined }}>
                    {!id && <img src={card.coverImageSrc} alt=""/>}
                  </i>
                  {label}
                </button>
              ))}
            </div>
          )}
          {panel === 'text' && <>
            <button className="letter-sample" onClick={() => setReplay(replay + 1)} aria-label="重播铭文动效">
              <KineticSerifTitle text={primary} slices={5} as="span" key={replay} externalShearPx={shear * 12}/>
              <span>{secondary}</span>
              <RefreshCw size={16}/>
            </button>
            <label className="shear-control">字形错位
              <input type="range" value={shear} min="-1" max="1" step=".01" onChange={event => setShear(Number(event.target.value))}/>
            </label>
            <p className="atelier-note">轻点铭文重播动效</p>
            <button className="sky-glass" aria-pressed={showTypography} onClick={() => onTypographyChange(!showTypography)}>
              <Type size={18}/>{showTypography ? '隐藏' : '显示'}卡面铭文
            </button>
          </>}
          {panel === 'motion' && <>
            <MotionPad gyro={gyroEnabled}/>
            <p className="atelier-note">在感应区滑动，查看倾角变化</p>
            <div className="atelier-quick">
              <button aria-pressed={stereo} onClick={() => onRenderModeChange(stereo ? '2d' : '3d')}>立体视差</button>
              <button aria-pressed={flipped && !detail} onClick={() => { setDetail(false); setFlipped(true); }}>典藏背</button>
              <button aria-pressed={flipped && detail} onClick={() => { setDetail(true); setFlipped(true); }}>特写背</button>
            </div>
          </>}
          {panel === 'sound' && <>
            {!soundEnabled && <button className="sky-glass sound-enable" onClick={onSound}><Volume2 size={18}/>开启音效后试听</button>}
            {FOLEY_GROUPS.map(group => (
              <fieldset key={group.group} className="sound-bank" disabled={!soundEnabled}>
                <legend>{group.group}</legend>
                {group.items.map(({ label, trigger }) => (
                  <button key={label} data-last={label === soundName} onClick={() => { setSoundName(label); trigger(); }}>
                    {label}
                  </button>
                ))}
              </fieldset>
            ))}
          </>}
        </div>
        {panel === 'foil' && (
          <div className="atelier-apply">
            <p className="atelier-note" role="status">
              {message || (!stereo ? '选择镀膜后将开启立体视差' : flat
                ? '平面预览 · 镀膜效果已简化'
                : (selected?.label ?? '原卡工艺') + ' · 拖动卡片查看反光')}
            </p>
            <div className="atelier-save">
              <button className="sky-glass" onClick={() => pick(null)} disabled={!foil}><RotateCcw size={17}/>还原</button>
              <button className="sky-primary" disabled={!changed} onClick={() => {
                const saved = saveFinish(card, foil);
                setMessage(saved ? '已保存，可在展厅查看' : '仅本次浏览有效，当前浏览器无法保存');
                if (soundEnabled) defaultParallaxFoley.playSlabLock();
              }}><Check size={18}/>{changed ? '应用到这张卡' : '已应用'}</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
