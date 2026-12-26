/**
 * Sculpted Sealed Foil Booster Pack Visual (`BoosterPackObject`)
 * Renders an authentic 2:3 sealed collector foil booster pouch for `/?view=vault`:
 * - Top & bottom metallic sawtooth heat-seal crimps (echoing PACK_GEOMETRY)
 * - Upper tear-strip neck with twin side tear notches & micro-perforation seam
 * - Pillowed aluminum mylar shading, real cover artwork window, Hanko lacquer seal,
 *   series foil typography, and interactive diagonal holographic sheen sweep on hover
 */

import React from 'react';
import type { EnrichedPackEntry } from '@/lib/parallax-cards';
import { ProgressiveThumb } from './ProgressiveThumb';

interface BoosterPackObjectProps {
  pack: EnrichedPackEntry;
  cardCount?: number;
  /** Visual scale preset: 'tile' for Vault shelf cards, 'hero' for Spotlight display */
  size?: 'tile' | 'hero' | 'companion';
  /** Optional custom cover image override (for multi-edition pack previews) */
  coverSrcOverride?: string;
  className?: string;
}

/** Sawtooth polygon clip-path mimicking commercial heat-seal crimp teeth at top & bottom */
const SAWTOOTH_CLIP =
  'polygon(0% 1.4%, 3.125% 0%, 6.25% 1.4%, 9.375% 0%, 12.5% 1.4%, 15.625% 0%, 18.75% 1.4%, 21.875% 0%, 25% 1.4%, 28.125% 0%, 31.25% 1.4%, 34.375% 0%, 37.5% 1.4%, 40.625% 0%, 43.75% 1.4%, 46.875% 0%, 50% 1.4%, 53.125% 0%, 56.25% 1.4%, 59.375% 0%, 62.5% 1.4%, 65.625% 0%, 68.75% 1.4%, 71.875% 0%, 75% 1.4%, 78.125% 0%, 81.25% 1.4%, 84.375% 0%, 87.5% 1.4%, 90.625% 0%, 93.75% 1.4%, 96.875% 0%, 100% 1.4%, 100% 12.4%, 96.8% 13.8%, 100% 15.2%, 100% 98.6%, 96.875% 100%, 93.75% 98.6%, 90.625% 100%, 87.5% 98.6%, 84.375% 100%, 81.25% 98.6%, 78.125% 100%, 75% 98.6%, 71.875% 100%, 68.75% 98.6%, 65.625% 100%, 62.5% 98.6%, 59.375% 100%, 56.25% 98.6%, 53.125% 100%, 50% 98.6%, 46.875% 100%, 43.75% 98.6%, 40.625% 100%, 37.5% 98.6%, 34.375% 100%, 31.25% 98.6%, 28.125% 100%, 25% 98.6%, 21.875% 100%, 18.75% 98.6%, 15.625% 100%, 12.5% 98.6%, 9.375% 100%, 6.25% 98.6%, 3.125% 100%, 0% 98.6%, 0% 15.2%, 3.2% 13.8%, 0% 12.4%)';

export const BoosterPackObject: React.FC<BoosterPackObjectProps> = ({
  pack,
  cardCount = pack.cards.length,
  size = 'tile',
  coverSrcOverride,
  className = '',
}) => {
  const accent = pack.theme.accentRose ?? '#e6335f';
  const coverSrc = coverSrcOverride ?? pack.coverCard.coverImageSrc ?? '';
  const hanko = pack.theme.hankoChar ?? pack.meta.subjectCn.slice(0, 1);
  const seriesTop = pack.theme.seriesCode ?? 'SHADOWBOX EDITION';
  const seriesCn = pack.theme.cnSeriesLabel ?? pack.meta.subjectCn;

  const isHero = size === 'hero';
  const isCompanion = size === 'companion';

  return (
    <div
      className={`booster-pouch-wrap relative select-none ${className}`}
      style={{
        aspectRatio: '208 / 312',
      }}
    >
      {/* Grounded ambient contact shadow beneath the sealed foil pouch */}
      <div
        aria-hidden="true"
        className="booster-pouch-shadow pointer-events-none absolute -bottom-[6%] left-[10%] right-[10%] h-[10%] rounded-full"
        style={{
          background: 'radial-gradient(closest-side, rgba(0, 0, 0, 0.54) 0%, rgba(0, 0, 0, 0) 100%)',
          filter: 'blur(6px)',
          transition: 'transform 340ms var(--ease-out-strong), opacity 300ms var(--ease-out)',
        }}
      />

      {/* Sculpted Foil Booster Pouch Body (exact 208:312 geometry + sawtooth crimps + twin tear notches) */}
      <div
        className="booster-pouch relative h-full w-full overflow-hidden"
        style={{
          clipPath: SAWTOOTH_CLIP,
          background: '#0b0e18',
          boxShadow: '0 14px 34px rgba(0, 0, 0, 0.42)',
          transition: 'transform 360ms var(--ease-out-strong), filter 260ms var(--ease-out)',
        }}
      >
        {/* Top Heat-Seal Metallic Crimp Band (0% -> 10.5%) */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 z-20 h-[10.2%]"
          style={{
            background: `
              repeating-linear-gradient(
                90deg,
                rgba(255, 232, 178, 0.22) 0px,
                rgba(255, 232, 178, 0.22) 1.5px,
                rgba(10, 14, 24, 0.92) 1.5px,
                rgba(10, 14, 24, 0.92) 4px
              ),
              linear-gradient(180deg, rgba(255, 245, 220, 0.26) 0%, rgba(16, 22, 36, 0.96) 100%)
            `,
            borderBottom: '1px solid rgba(255, 236, 190, 0.26)',
          }}
        />

        {/* Upper Tear Strip Zone & Perforation Seam (10.2% -> 14.5%) */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-[10.2%] z-20 flex h-[4.4%] items-center justify-between px-[6%]"
          style={{
            background: `linear-gradient(90deg, rgba(11,14,24,0.94) 0%, color-mix(in srgb, ${accent} 24%, #111624) 50%, rgba(11,14,24,0.94) 100%)`,
          }}
        >
          <span
            className="h-[1px] flex-1"
            style={{
              backgroundImage: `repeating-linear-gradient(90deg, color-mix(in srgb, ${accent} 78%, #ffffff) 0 4px, transparent 4px 8px)`,
              opacity: 0.72,
            }}
          />
          <span
            className="font-mono-code mx-1.5 font-bold tracking-[0.2em] uppercase"
            style={{
              color: `color-mix(in srgb, ${accent} 72%, #fff5dc)`,
              fontSize: isHero ? '7.5px' : '6px',
            }}
          >
            SEALED
          </span>
          <span
            className="h-[1px] flex-1"
            style={{
              backgroundImage: `repeating-linear-gradient(90deg, color-mix(in srgb, ${accent} 78%, #ffffff) 0 4px, transparent 4px 8px)`,
              opacity: 0.72,
            }}
          />
        </div>

        {/* Main Foil Pouch Window (14.4% -> 89.8%) */}
        <div className="absolute inset-x-0 top-[14.4%] bottom-[10.2%] overflow-hidden bg-[#0c101b]">
          {/* Cover Artwork Printed onto Metallic Foil */}
          <ProgressiveThumb
            src={coverSrc}
            alt={pack.name}
            className="h-full w-full"
            imgClassName="scale-[1.03] object-cover object-top brightness-[0.94] contrast-[1.04]"
          />

          {/* Metallic Foil Edge Vignette + Top/Bottom Typography Legibility Scrim */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `
                linear-gradient(180deg, rgba(8, 11, 20, 0.78) 0%, rgba(8, 11, 20, 0.08) 22%, rgba(8, 11, 20, 0.04) 64%, rgba(7, 10, 18, 0.9) 100%),
                linear-gradient(90deg, rgba(6, 9, 16, 0.56) 0%, rgba(255, 255, 255, 0.14) 8%, rgba(255, 255, 255, 0) 20%, rgba(255, 255, 255, 0) 80%, rgba(255, 255, 255, 0.12) 92%, rgba(6, 9, 16, 0.58) 100%)
              `,
            }}
          />

          {/* Sculpted Inner 24K Foil Frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[4.5%] rounded-[4px]"
            style={{
              border: '1px solid rgba(250, 232, 188, 0.34)',
              boxShadow: `inset 0 0 0 1px rgba(0, 0, 0, 0.35), 0 0 12px color-mix(in srgb, ${accent} 24%, transparent)`,
            }}
          />

          {/* Top-Left Series Code & Top-Right Lacquer Hanko Stamp */}
          <div className="pointer-events-none absolute inset-x-[8%] top-[6.5%] z-10 flex items-start justify-between gap-2">
            <span
              className="font-mono-code max-w-[74%] truncate font-semibold tracking-[0.12em] uppercase text-[#f6ecd4]/88"
              style={{ fontSize: isHero ? '8.5px' : isCompanion ? '6.5px' : '7px' }}
            >
              {seriesTop}
            </span>

            {/* Urushi Lacquer Hanko Stamp */}
            <span
              className="flex shrink-0 items-center justify-center rounded-[3px] border font-editorial font-bold leading-none"
              style={{
                width: isHero ? '22px' : isCompanion ? '16px' : '18px',
                height: isHero ? '22px' : isCompanion ? '16px' : '18px',
                fontSize: isHero ? '12px' : isCompanion ? '9px' : '10px',
                borderColor: `color-mix(in srgb, ${accent} 78%, #fff0cc)`,
                background: 'rgba(10, 13, 22, 0.78)',
                color: `color-mix(in srgb, ${accent} 65%, #fff5dc)`,
                boxShadow: `0 0 8px color-mix(in srgb, ${accent} 34%, transparent)`,
              }}
            >
              {hanko}
            </span>
          </div>

          {/* Bottom Embossed Foil Title & Collector Count */}
          <div className="pointer-events-none absolute inset-x-[8%] bottom-[6.5%] z-10 text-center">
            <p
              className="font-editorial truncate font-semibold tracking-[0.14em] text-[#fff8e8]"
              style={{
                fontSize: isHero ? '16px' : isCompanion ? '11.5px' : '13px',
                textShadow: '0 2px 10px rgba(0, 0, 0, 0.85)',
              }}
            >
              {seriesCn}
            </p>
            <div className="mt-0.5 flex items-center justify-center gap-1.5">
              <span
                className="h-px w-3 opacity-60"
                style={{ background: `color-mix(in srgb, ${accent} 70%, #ffe6a8)` }}
              />
              <span
                className="font-mono-code font-semibold tracking-[0.16em] uppercase text-[#e8dec5]/80"
                style={{ fontSize: isHero ? '8px' : '6.5px' }}
              >
                {pack.meta.editionCode} · {cardCount} CARDS
              </span>
              <span
                className="h-px w-3 opacity-60"
                style={{ background: `color-mix(in srgb, ${accent} 70%, #ffe6a8)` }}
              />
            </div>
          </div>

          {/* Interactive Holographic Specular Sheen Band (glides diagonally on hover) */}
          <div
            aria-hidden="true"
            className="booster-foil-sheen pointer-events-none absolute -inset-y-[25%] -left-[95%] w-[68%] rotate-[22deg]"
            style={{
              background: `linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.06) 28%, rgba(255, 245, 214, 0.28) 48%, color-mix(in srgb, ${accent} 32%, rgba(255, 255, 255, 0.22)) 58%, transparent 100%)`,
              transition: 'transform 620ms var(--ease-out-strong), opacity 320ms var(--ease-out)',
            }}
          />
        </div>

        {/* Bottom Heat-Seal Metallic Crimp Band (89.8% -> 100%) */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 z-20 h-[10.2%]"
          style={{
            background: `
              repeating-linear-gradient(
                90deg,
                rgba(255, 232, 178, 0.22) 0px,
                rgba(255, 232, 178, 0.22) 1.5px,
                rgba(10, 14, 24, 0.92) 1.5px,
                rgba(10, 14, 24, 0.92) 4px
              ),
              linear-gradient(0deg, rgba(255, 245, 220, 0.24) 0%, rgba(16, 22, 36, 0.96) 100%)
            `,
            borderTop: '1px solid rgba(255, 236, 190, 0.26)',
          }}
        />
      </div>
    </div>
  );
};
