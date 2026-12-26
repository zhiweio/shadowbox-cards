/**
 * Kinetic Sliced Serif Typography (`kinetic-typography`)
 *
 * Slices large editorial serif display type (`Shadowbox Display` + `Noto Serif SC`)
 * into horizontal sliding strata using GPU-composited `clip-path` + `translate3d`.
 * - Preserves an accessible semantic heading (`sr-only`) for screen readers & SEO.
 * - Entrance choreography: alternating horizontal strata glide into alignment with
 *   calibrated museum easing (`--ease-kinetic`) whenever text or card changes.
 * - Interactive shear: hovering or scrolling gently slides alternating serif bands
 *   along a smooth wave profile, snapping crisply back to razor alignment on settle.
 * - Fully honors `prefers-reduced-motion: reduce`.
 */

import React, { useMemo, useRef, useState } from 'react';

export interface KineticSerifTitleProps {
  text: string;
  as?: 'h1' | 'h2' | 'h3' | 'div' | 'span';
  /** Number of horizontal sliced serif bands (default 5) */
  slices?: number;
  /** Enable pointer-driven horizontal slice slide on hover (default true) */
  interactive?: boolean;
  /** External horizontal shear scalar in px (e.g., from scroll or slider) */
  externalShearPx?: number;
  /** Entrance slide bias direction (-1 = from left, 1 = from right) */
  direction?: -1 | 1;
  /** Initial entrance slice offset amplitude in px (default 22) */
  enterAmpPx?: number;
  /** Optional accent color for subtle edge glint during kinetic glide */
  accentColor?: string;
  className?: string;
  style?: React.CSSProperties;
}

interface SliceSpec {
  index: number;
  clipPath: string;
  dir: number;
  weight: number;
  enterX: string;
  delayMs: number;
}

function buildHorizontalSlices(count: number, direction: -1 | 1, enterAmpPx: number): SliceSpec[] {
  const safeCount = Math.max(2, Math.min(9, count));
  const step = 100 / safeCount;
  // Tiny vertical overlap prevents hairline anti-aliasing seams at rest
  const overlap = 0.45;
  const list: SliceSpec[] = [];

  for (let i = 0; i < safeCount; i++) {
    const top = Math.max(0, i * step - (i === 0 ? 0 : overlap));
    const bottom = Math.max(0, 100 - (i + 1) * step - (i === safeCount - 1 ? 0 : overlap));
    const norm = (i + 0.5) / safeCount; // 0..1
    const envelope = 0.55 + Math.sin(norm * Math.PI) * 0.65;
    const alt = i % 2 === 0 ? 1 : -1;
    const enterOffset = Math.round(alt * direction * enterAmpPx * envelope * 10) / 10;

    list.push({
      index: i,
      clipPath: `inset(${top.toFixed(2)}% -6% ${bottom.toFixed(2)}% -6%)`,
      dir: Number((alt * envelope).toFixed(3)),
      weight: envelope,
      enterX: `${enterOffset}px`,
      delayMs: i * 34,
    });
  }
  return list;
}

export const KineticSerifTitle: React.FC<KineticSerifTitleProps> = ({
  text,
  as = 'h1',
  slices = 5,
  interactive = true,
  externalShearPx = 0,
  direction = 1,
  enterAmpPx = 22,
  className = '',
  style,
}) => {
  const hostRef = useRef<HTMLElement | null>(null);
  const [hoverShearPx, setHoverShearPx] = useState(0);

  const sliceSpecs = useMemo(
    () => buildHorizontalSlices(slices, direction, enterAmpPx),
    [slices, direction, enterAmpPx],
  );

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!interactive || e.pointerType === 'touch') return;
    const el = hostRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    setHoverShearPx(nx * 9.5);
  };

  const handlePointerLeave = () => {
    if (hoverShearPx !== 0) setHoverShearPx(0);
  };

  const totalShearPx = externalShearPx + hoverShearPx;
  const Tag = as;

  return (
    <Tag
      ref={hostRef as React.RefObject<never>}
      onPointerMove={interactive ? handlePointerMove : undefined}
      onPointerLeave={interactive ? handlePointerLeave : undefined}
      className={`kinetic-serif ${interactive ? 'cursor-default' : ''} ${className}`}
      style={
        {
          ...style,
          '--kinetic-shear': `${totalShearPx.toFixed(2)}px`,
        } as React.CSSProperties
      }
    >
      {/* Semantic accessible text for screen readers & SEO */}
      <span className="sr-only">{text}</span>

      {/* Invisible layout ghost reserves exact intrinsic line-box height & width */}
      <span aria-hidden="true" className="kinetic-serif-ghost">
        {text}
      </span>

      {/* Precision-clipped horizontal kinetic serif bands */}
      {sliceSpecs.map((s) => (
        <span
          key={`${text}-${s.index}`}
          aria-hidden="true"
          className="kinetic-serif-slice"
          style={
            {
              clipPath: s.clipPath,
              '--slice-dir': s.dir,
              '--slice-enter-x': s.enterX,
              '--slice-delay': `${s.delayMs}ms`,
            } as React.CSSProperties
          }
        >
          {text}
        </span>
      ))}
    </Tag>
  );
};

/* ==========================================================================
   Monumental Sliced-Serif Stage Backdrop for Single-Card Vitrine
   Reacts optically to camera zoom (rack-focus) & card switch direction!
   ========================================================================== */

export interface KineticStageBackdropProps {
  title: string;
  subtitle?: string;
  cardKey: string;
  accentColor: string;
  zoom: number;
  isDark: boolean;
  direction?: -1 | 1;
  /** Subtle normalized pointer X (-1..1) for counter-parallax slice drift */
  parallaxX?: number;
}

export const KineticStageBackdrop: React.FC<KineticStageBackdropProps> = ({
  title,
  subtitle,
  cardKey,
  accentColor,
  zoom,
  isDark,
  direction = 1,
  parallaxX = 0,
}) => {
  const sliceSpecs = useMemo(
    () => buildHorizontalSlices(6, direction, 48),
    [direction],
  );

  // Optical depth-of-field coupling:
  // Zoomed out (< 1.0×): backdrop breathes open subtly around the floating card
  // Zoomed in  (> 1.0×): backdrop gently rack-focuses & recedes so foil details shine cleanly
  const zoomDelta = zoom - 1;
  const baseOpacity = isDark ? 0.085 : 0.055;
  const dynamicOpacity = Math.max(
    0.012,
    Math.min(0.135, baseOpacity - zoomDelta * (zoomDelta > 0 ? 0.055 : 0.07)),
  );
  const backdropScale = 1 + zoomDelta * 0.09;
  const shearPx = parallaxX * 14 + zoomDelta * 8;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center overflow-hidden select-none px-6"
    >
      <div
        className="flex w-full max-w-[1180px] flex-col items-center justify-center text-center"
        style={{
          opacity: dynamicOpacity,
          transform: `scale(${backdropScale.toFixed(3)})`,
          transition: 'opacity 260ms var(--ease-out), transform 340ms var(--ease-kinetic)',
        }}
      >
        <div
          className="kinetic-serif kinetic-stage-backdrop max-w-full whitespace-nowrap"
          style={
            {
              color: isDark ? '#f6f8fc' : '#0e141b',
              '--kinetic-shear': `${shearPx.toFixed(2)}px`,
            } as React.CSSProperties
          }
        >
          <span className="kinetic-serif-ghost">{title}</span>
          {sliceSpecs.map((s) => (
            <span
              key={`${cardKey}-${s.index}`}
              className="kinetic-serif-slice"
              style={
                {
                  clipPath: s.clipPath,
                  '--slice-dir': s.dir,
                  '--slice-enter-x': s.enterX,
                  '--slice-delay': `${s.delayMs}ms`,
                } as React.CSSProperties
              }
            >
              {title}
            </span>
          ))}
        </div>

        {subtitle && (
          <div
            key={`${cardKey}-sub`}
            className="font-mono-code mt-3 uppercase tracking-[0.28em]"
            style={{
              fontSize: 'var(--type--1)',
              color: accentColor,
              opacity: 0.9,
              transform: `translate3d(${(-parallaxX * 10).toFixed(1)}px, 0, 0)`,
              transition: 'transform 360ms var(--ease-kinetic)',
            }}
          >
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
};
