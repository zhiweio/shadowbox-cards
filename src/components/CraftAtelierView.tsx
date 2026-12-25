/**
 * Craft & Foley Atelier (Refined Optical, Physics & Web Audio Workbench)
 * Cleanly replaces raw developer cards with unified tokens, concentric corners,
 * proper choice controls, and categorized 22-cue procedural Foley synthesis.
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
import { IconLoupe, IconSlab, IconTypography } from './Icons';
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
  const [tiltReadout, setTiltReadout] = useState({ x: 0, y: 0 });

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
          <h1 className="font-editorial text-[clamp(1.9rem,3.4vw,2.5rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[var(--ink-primary)]">
            工艺与声学工坊
          </h1>
          <p className="mt-2 max-w-[60ch] text-[14px] text-[var(--ink-secondary)]">
            独立测试单卡镀膜着色器、2.38× 光学放大镜、120Hz 阻尼感应曲线与 22 组程序化拟物声效。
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
                <h2 className="truncate text-[16px] font-semibold tracking-[-0.015em] text-[var(--ink-primary)] num-tabular">
                  NO.{String(card.number).padStart(2, '0')} · {card.title.split('·')[0]?.trim()}
                </h2>
                <p className="text-[12px] text-[var(--ink-muted)]">
                  单卡独立着色器与评级壳视口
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
                className="btn-tactile pill-round h-7 rounded-full border px-3 text-[12px] font-medium cursor-pointer"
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
                    className="btn-tactile pill-round h-7 rounded-full border px-3 text-[12px] font-medium cursor-pointer"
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
                  }}
                  className="btn-tactile pill-round h-7 min-w-[34px] rounded-full border px-2 text-[12px] font-semibold num-tabular cursor-pointer"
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
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
                120Hz 指数阻尼感应
              </h2>
              <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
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
                  className="squircle flex h-12 w-40 items-center justify-center rounded-[var(--radius-md)] text-[12.5px] font-semibold num-tabular shadow-md"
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
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
                Web Audio 拟物声效板
              </h2>
              <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
                全部 22 组声效由浏览器实时合成，零外部音频文件依赖。
              </p>

              <div className="mt-4 space-y-4">
                {FOLEY_GROUPS.map((section) => (
                  <div key={section.group}>
                    <p className="mb-2 text-[12px] font-medium text-[var(--ink-muted)]">
                      {section.group}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {section.items.map((btn) => (
                        <button
                          key={btn.label}
                          type="button"
                          onClick={btn.trigger}
                          className="btn-tactile btn-tactile-ghost pill-round rounded-full border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-1.5 text-[12px] font-medium text-[var(--ink-primary)] num-tabular cursor-pointer"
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
      </div>
    </div>
  );
};
