/**
 * Craft, Typography & Foley Atelier
 * Unified optical, typography, physics & Web Audio workbench featuring:
 * - Standalone zoomable 3D optical card viewer (poised framing + wheel/pinch zoom)
 * - 120Hz exponential tilt telemetry & 23-cue procedural Foley soundboard
 * - Interactive 6-Pillar Typography Specimen (Kinetic Sliced Serif Lab, `make-font`
 *   Composite Font Anatomy, and Minor Third 1.200 Modular Type Scale Ladder)
 */

import React, { useEffect, useState } from 'react';
import {
  FOIL_CRAFT_OPTIONS,
  ParallaxCardViewer,
  defaultParallaxFoley,
  useParallaxTilt,
  type CardFoilFinish,
  type CardRenderMode,
  type ParallaxCardItem,
  type StudioThemeMode,
} from '@/lib/parallax-cards';
import {
  COMPOSITE_FONT_RECIPES,
  MODULAR_TYPE_SCALE,
  formatMicroCopy,
  splitCardTitle,
} from '@/lib/typography';
import { IconLoupe, IconRefresh, IconSlab, IconTypography } from './Icons';
import { KineticSerifTitle } from './KineticSerifTitle';
import { SegmentedControl } from './SegmentedControl';
import { ToggleSwitch } from './ToggleSwitch';

interface CraftAtelierViewProps {
  cards: ParallaxCardItem[];
  studioTheme: StudioThemeMode;
  renderMode: CardRenderMode;
  showTypography: boolean;
  onRenderModeChange: (mode: CardRenderMode) => void;
  onTypographyChange: (show: boolean) => void;
  soundEnabled: boolean;
  gyroEnabled: boolean;
}

const FOLEY_GROUPS: ReadonlyArray<{
  group: string;
  items: Array<{ label: string; trigger: () => void }>;
}> = [
  {
    group: '拆包触感',
    items: [
      { label: '01 气囊按压', trigger: () => defaultParallaxFoley.playBellyPress() },
      { label: '02 铝箔褶皱', trigger: () => defaultParallaxFoley.playCreak(0.8) },
      { label: '03 撕口咬合', trigger: () => defaultParallaxFoley.playNotchSnap() },
      { label: '04 撕裂行进', trigger: () => defaultParallaxFoley.playTear(0.6) },
      { label: '05 泄压排气', trigger: () => defaultParallaxFoley.playAirExhale() },
      { label: '06 封条脱离', trigger: () => defaultParallaxFoley.playStripOff() },
      { label: '07 卡堆滑出', trigger: () => defaultParallaxFoley.playSlide(0.5) },
    ],
  },
  {
    group: '特效演出',
    items: [
      { label: '15 居合斩裂', trigger: () => defaultParallaxFoley.playSlashCut() },
      { label: '16 雷击召唤', trigger: () => defaultParallaxFoley.playLightningStrikes(3) },
      { label: '17 体素重组', trigger: () => defaultParallaxFoley.playVoxelRebuild() },
      { label: '18 封印碎裂', trigger: () => defaultParallaxFoley.playCrystalShatter() },
      { label: '19 维度星门', trigger: () => defaultParallaxFoley.playVortexImplode() },
      { label: '20 升阶蓄力', trigger: () => defaultParallaxFoley.playFakeoutCharge() },
      { label: '21 隐藏破壳', trigger: () => defaultParallaxFoley.playFakeoutBreak() },
    ],
  },
  {
    group: '检视与评级',
    items: [
      { label: '08 切牌滑过', trigger: () => defaultParallaxFoley.playCardSwipe(0.8) },
      { label: '10 弹出检视', trigger: () => defaultParallaxFoley.playInspectPop() },
      { label: '11 落回卡堆', trigger: () => defaultParallaxFoley.playDropBack() },
      { label: '12 虹彩流光', trigger: () => defaultParallaxFoley.playShimmer(true) },
      { label: '13 评级锁盒', trigger: () => defaultParallaxFoley.playSlabLock() },
      { label: '14 重新封包', trigger: () => defaultParallaxFoley.playReseal() },
      { label: '22 激光扫描', trigger: () => defaultParallaxFoley.playGradeLaserScan() },
      { label: '23 镜头卡顿', trigger: () => defaultParallaxFoley.playZoomDetent(1.0) },
    ],
  },
];

export const CraftAtelierView: React.FC<CraftAtelierViewProps> = ({
  cards,
  studioTheme,
  renderMode,
  showTypography,
  onRenderModeChange,
  onTypographyChange,
  soundEnabled,
  gyroEnabled,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(() => Math.max(0, cards.length - 1));
  const [encased, setEncased] = useState(true);
  const [flipped, setFlipped] = useState(false);
  const [loupeEnabled, setLoupeEnabled] = useState(false);
  const [foilOverride, setFoilOverride] = useState<CardFoilFinish | null>(null);
  const [backMode, setBackMode] = useState<'collector-back' | 'closeup'>('collector-back');
  const [viewerZoom, setViewerZoom] = useState(1.0);
  const [tiltReadout, setTiltReadout] = useState({ x: 0, y: 0 });
  const [kineticShear, setKineticShear] = useState(0);
  const [kineticReplayKey, setKineticReplayKey] = useState(0);

  const { tiltRef, setPointerTarget } = useParallaxTilt({ enabled: true, gyroEnabled });

  useEffect(() => {
    const id = window.setInterval(() => {
      setTiltReadout({
        x: Number(tiltRef.current.x.toFixed(2)),
        y: Number(tiltRef.current.y.toFixed(2)),
      });
    }, 60);
    return () => window.clearInterval(id);
  }, [tiltRef]);

  const card = cards[selectedIdx] ?? cards[0];
  const { primary: cardTitle } = splitCardTitle(card.title);
  const faceVal: 'front' | 'collector-back' | 'closeup' = !flipped ? 'front' : backMode;

  return (
    <div
      className="vault-scroll h-full w-full overflow-y-auto"
      style={{
        paddingTop: 'calc(var(--header-height) + 12px)',
        paddingBottom: 'calc(var(--dock-clearance) + 28px)',
      }}
    >
      <div className="mx-auto w-full max-w-[1160px] px-4 sm:px-6 lg:px-8">
        <header className="border-b border-[var(--border-subtle)] pb-6">
          <p className="font-mono-code mb-1.5 text-[var(--type--2)] font-semibold uppercase tracking-[var(--tracking-caps)] text-[var(--ink-muted)]">
            OPTICAL · TYPOGRAPHY · FOLEY ATELIER
          </p>
          <KineticSerifTitle
            text="工艺与声学工坊"
            as="h1"
            slices={5}
            className="type-display-hero text-[var(--ink-primary)]"
          />
          <p className="type-prose mt-2 text-[var(--ink-secondary)]">
            {formatMicroCopy(
              '独立测试单卡镀膜着色器、光学无级缩放与 2.38× 放大镜、120 Hz 阻尼感应曲线、合成字型系统与 23 组程序化拟物声效。',
            )}
          </p>
        </header>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Standalone Optical Card Workbench */}
          <section
            className="squircle flex flex-col rounded-[var(--radius-2xl)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-5 lg:col-span-7"
            style={{ boxShadow: 'var(--card-shadow)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="type-heading truncate text-[var(--ink-primary)] num-tabular">
                  NO.{String(card.number).padStart(2, '0')} · {cardTitle}
                </h2>
                <p className="font-mono-code text-[var(--type--2)] text-[var(--ink-muted)]">
                  单卡独立着色器 · 滚轮/双击缩放 ({Math.round(viewerZoom * 100)}%)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <SegmentedControl<'front' | 'collector-back' | 'closeup'>
                  ariaLabel="切换卡面"
                  value={faceVal}
                  onChange={(v) => {
                    if (v === 'front') setFlipped(false);
                    else {
                      setBackMode(v);
                      setFlipped(true);
                    }
                  }}
                  options={[
                    { value: 'front', label: '正面' },
                    { value: 'collector-back', label: '典藏背' },
                    { value: 'closeup', label: '特写' },
                  ]}
                />

                <SegmentedControl<CardRenderMode>
                  ariaLabel="切换渲染模式"
                  value={renderMode}
                  onChange={onRenderModeChange}
                  options={[
                    { value: '3d', label: '3D' },
                    { value: '2d', label: '2D' },
                  ]}
                />
              </div>
            </div>

            <div className="my-3 h-[420px] w-full overflow-hidden rounded-[var(--radius-lg)] bg-[var(--bg-page)]">
              <ParallaxCardViewer
                card={card}
                encased={encased}
                deckSize={cards.length}
                backMode={backMode}
                flipped={flipped}
                onFlippedChange={setFlipped}
                foilOverride={foilOverride}
                renderMode={renderMode}
                showTypography={showTypography}
                loupeEnabled={loupeEnabled}
                framing="vitrine"
                enableZoom
                zoom={viewerZoom}
                onZoomChange={(z) => setViewerZoom(z)}
                studioTheme={studioTheme}
                soundEnabled={soundEnabled}
                gyroEnabled={gyroEnabled}
              />
            </div>

            {/* Instant Optical Switches */}
            <div className="grid grid-cols-1 gap-1 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-3">
              <ToggleSwitch
                checked={encased}
                onChange={setEncased}
                label="评级壳"
                icon={<IconSlab size={14} />}
              />
              <ToggleSwitch
                checked={loupeEnabled}
                onChange={setLoupeEnabled}
                label="放大镜"
                icon={<IconLoupe size={14} />}
              />
              <ToggleSwitch
                checked={showTypography}
                onChange={onTypographyChange}
                label="表层铭文"
                icon={<IconTypography size={14} />}
              />
            </div>

            {/* Foil Craft Selector */}
            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                onClick={() => setFoilOverride(null)}
                className="btn-tactile pill-round h-7 rounded-full border px-3 text-[var(--type--1)] font-medium cursor-pointer"
                style={{
                  background: foilOverride === null ? 'var(--pill-active-bg)' : 'transparent',
                  color: foilOverride === null ? 'var(--pill-active-ink)' : 'var(--ink-secondary)',
                  borderColor: foilOverride === null ? 'transparent' : 'var(--border-subtle)',
                }}
              >
                原卡工艺
              </button>
              {FOIL_CRAFT_OPTIONS.map((opt) => {
                const active = foilOverride === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.en}
                    onClick={() => {
                      setFoilOverride(opt.id);
                      if (soundEnabled) defaultParallaxFoley.playInspectPop();
                    }}
                    className="btn-tactile pill-round h-7 rounded-full border px-3 text-[var(--type--1)] font-medium cursor-pointer"
                    style={{
                      background: active ? 'var(--pill-active-bg)' : 'transparent',
                      color: active ? 'var(--pill-active-ink)' : 'var(--ink-secondary)',
                      borderColor: active ? 'transparent' : 'var(--border-subtle)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Card Number Stepper */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-3">
              {cards.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedIdx(idx);
                    setFlipped(false);
                    setViewerZoom(1.0);
                  }}
                  className="btn-tactile pill-round font-mono-code h-7 min-w-[34px] rounded-full border px-2 text-[var(--type--1)] font-semibold cursor-pointer"
                  style={{
                    background:
                      idx === selectedIdx
                        ? item.isChase
                          ? 'var(--rarity-chase)'
                          : 'var(--pill-active-bg)'
                        : 'transparent',
                    color:
                      idx === selectedIdx
                        ? item.isChase
                          ? '#ffffff'
                          : 'var(--pill-active-ink)'
                        : 'var(--ink-secondary)',
                    borderColor:
                      idx === selectedIdx
                        ? 'transparent'
                        : item.isChase
                          ? 'color-mix(in srgb, var(--rarity-chase) 45%, transparent)'
                          : 'var(--border-subtle)',
                  }}
                >
                  {String(item.number).padStart(2, '0')}
                </button>
              ))}
            </div>
          </section>

          {/* Right: 120Hz Physics Pad + Categorized Foley Soundboard */}
          <div className="flex flex-col gap-6 lg:col-span-5">
            <section
              className="squircle rounded-[var(--radius-2xl)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-5"
              style={{ boxShadow: 'var(--card-shadow)' }}
            >
              <h2 className="type-heading text-[var(--ink-primary)]">
                120&#160;Hz 指数阻尼感应
              </h2>
              <p className="mt-1 text-[var(--type--1)] text-[var(--ink-secondary)]">
                在感应区内移动指针，观察阻尼系数 9.6 的实时姿态输出。
              </p>

              <div
                onPointerMove={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  const nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
                  const ny = -(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1);
                  setPointerTarget(nx, ny, true);
                }}
                onPointerLeave={() => setPointerTarget(0, 0, false)}
                className="squircle mt-4 flex h-[128px] items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--surface-2)]"
              >
                <div
                  className="squircle font-mono-code flex h-12 w-44 items-center justify-center rounded-[var(--radius-md)] text-[var(--type--1)] font-semibold shadow-md"
                  style={{
                    background: 'var(--pill-active-bg)',
                    color: 'var(--pill-active-ink)',
                    transform: `perspective(600px) rotateX(${(-tiltReadout.y * 16).toFixed(1)}deg) rotateY(${(tiltReadout.x * 18).toFixed(1)}deg)`,
                  }}
                >
                  X {tiltReadout.x.toFixed(2)} · Y {tiltReadout.y.toFixed(2)}
                </div>
              </div>
            </section>

            <section
              className="squircle flex-1 rounded-[var(--radius-2xl)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-5"
              style={{ boxShadow: 'var(--card-shadow)' }}
            >
              <h2 className="type-heading text-[var(--ink-primary)]">
                Web Audio 拟物声效板
              </h2>
              <p className="mt-1 text-[var(--type--1)] text-[var(--ink-secondary)]">
                全部 23&#160;组声效由浏览器实时合成，零外部音频文件依赖。
              </p>

              <div className="mt-4 space-y-4">
                {FOLEY_GROUPS.map((section) => (
                  <div key={section.group}>
                    <p className="font-mono-code mb-2 text-[var(--type--2)] font-medium uppercase text-[var(--ink-muted)]">
                      {section.group}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {section.items.map((btn) => (
                        <button
                          key={btn.label}
                          type="button"
                          onClick={btn.trigger}
                          className="btn-tactile btn-tactile-ghost pill-round rounded-full border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-1.5 text-[var(--type--1)] font-medium text-[var(--ink-primary)] num-tabular cursor-pointer"
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>

        {/* 6-Pillar Typography Specimen: Kinetic Sliced Serif, make-font Synthesis & Modular Scale */}
        <section
          aria-label="字体排印与动态切片标本"
          className="squircle mt-6 rounded-[var(--radius-2xl)] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-6"
          style={{ boxShadow: 'var(--card-shadow)' }}
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <p className="font-mono-code text-[var(--type--2)] font-semibold uppercase tracking-[var(--tracking-caps)] text-[var(--ink-muted)]">
                TYPE SPECIMEN · MAKE-FONT · KINETIC SERIF · 1.200 SCALE
              </p>
              <h2 className="type-display-md mt-1 text-[var(--ink-primary)]">
                合成字型与动态衬线切片标本
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-[var(--type--1)] text-[var(--ink-secondary)]">
                <span>切片滑移</span>
                <input
                  type="range"
                  min={-28}
                  max={28}
                  step={1}
                  value={kineticShear}
                  onChange={(e) => setKineticShear(Number(e.target.value))}
                  aria-label="调整大号衬线切片水平滑动偏移"
                  className="h-1.5 w-28 accent-[var(--stage-accent)] cursor-pointer"
                />
                <span className="font-mono-code min-w-[44px] text-right text-[var(--type--2)] text-[var(--ink-muted)]">
                  {kineticShear > 0 ? `+${kineticShear}` : kineticShear}px
                </span>
              </label>

              <button
                type="button"
                onClick={() => {
                  setKineticShear(0);
                  setKineticReplayKey((k) => k + 1);
                }}
                className="btn-tactile btn-tactile-ghost pill-round inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-default)] px-3 text-[var(--type--1)] font-medium text-[var(--ink-primary)] cursor-pointer"
              >
                <IconRefresh size={13} />
                <span>重播切片入场</span>
              </button>
            </div>
          </div>

          {/* Interactive Kinetic Sliced Serif Stage */}
          <div className="squircle mt-5 flex flex-col items-center justify-center overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-page)] px-6 py-8 text-center">
            <KineticSerifTitle
              key={kineticReplayKey}
              text="Shadowbox · 典藏光栅 × 2026"
              as="div"
              slices={6}
              externalShearPx={kineticShear}
              className="type-display-hero text-[var(--ink-primary)]"
            />
            <p className="mt-3 text-[var(--type--1)] text-[var(--ink-muted)]">
              悬停标题或拖动滑块体验大号合成衬线（Bodoni Moda + Cormorant 符号 + 思源宋体）的 6 层切片滑动
            </p>
          </div>

          {/* Bottom Grid: make-font Composite Anatomy + Minor Third 1.200 Scale */}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* make-font Composite Recipes */}
            <div className="space-y-3 lg:col-span-6">
              <p className="font-mono-code text-[var(--type--2)] font-semibold uppercase text-[var(--ink-muted)]">
                MAKE-FONT · 自研合成字型配方 (unicode-range + size-adjust)
              </p>
              {COMPOSITE_FONT_RECIPES.map((recipe) => (
                <div
                  key={recipe.family}
                  className="squircle rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className="text-[var(--type-1)] font-semibold text-[var(--ink-primary)]"
                      style={{ fontFamily: recipe.cssVar }}
                    >
                      {recipe.family}
                    </span>
                    <span className="text-[var(--type--1)] text-[var(--ink-muted)]">
                      {recipe.cnName}
                    </span>
                  </div>
                  <div className="mt-2 space-y-1">
                    {recipe.layers.map((layer) => (
                      <div
                        key={layer.range}
                        className="flex flex-wrap items-center justify-between gap-2 text-[var(--type--2)]"
                      >
                        <span className="font-mono-code text-[var(--ink-secondary)]">
                          {layer.range}
                        </span>
                        <span className="text-[var(--ink-muted)]">
                          {layer.source} · {layer.adjust}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Modular Scale Ladder */}
            <div className="space-y-2.5 lg:col-span-6">
              <p className="font-mono-code text-[var(--type--2)] font-semibold uppercase text-[var(--ink-muted)]">
                MODULAR SCALE · 小三度 1.200 统一字阶梯
              </p>
              <div className="squircle divide-y divide-[var(--border-subtle)] rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-4">
                {MODULAR_TYPE_SCALE.map((row) => (
                  <div
                    key={row.token}
                    className="flex items-baseline justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <span
                        className={`block truncate text-[var(--ink-primary)] ${
                          row.token === '--type-4' || row.token === '--type-3' || row.token === '--type-2'
                            ? 'font-editorial font-semibold'
                            : row.token === '--type--2'
                              ? 'font-mono-code'
                              : 'font-medium'
                        }`}
                        style={{
                          fontSize: `var(${row.token})`,
                          lineHeight: 1.25,
                        }}
                      >
                        {row.label}
                      </span>
                      <span className="text-[var(--type--2)] text-[var(--ink-muted)]">
                        {row.role}
                      </span>
                    </div>
                    <div className="font-mono-code shrink-0 text-right text-[var(--type--2)] text-[var(--ink-secondary)]">
                      <div>{row.size}</div>
                      <div className="text-[var(--ink-muted)]">{row.ratioStep}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
