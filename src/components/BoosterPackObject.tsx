import { useId } from 'react';
import type { EnrichedPackEntry } from '@/lib/parallax-cards/presets/packRegistry';
import { PACK_GEOMETRY } from '@/lib/parallax-cards/tokens/motionTokens';
import { ProgressiveThumb } from './ProgressiveThumb';

interface BoosterPackObjectProps {
  pack: EnrichedPackEntry;
  cardCount?: number;
  size?: 'tile' | 'hero' | 'companion';
  coverSrcOverride?: string;
  className?: string;
}

const teeth = Array.from({ length: PACK_GEOMETRY.teethCount * 2 + 1 }, (_, i) =>
  i * 50 / PACK_GEOMETRY.teethCount);
const cutline = `polygon(
  ${teeth.map((x, i) => `${x}% ${i % 2 ? 0 : .84}%`).join(',')},
  100% 13%, 97% 14.2%, 100% 15.4%,
  ${teeth.map((x, i) => `${100 - x}% ${i % 2 ? 100 : 99.16}%`).join(',')},
  0% 15.4%, 3% 14.2%, 0% 13%
)`;

export function BoosterPackObject({
  pack, cardCount = pack.cards.length, size = 'tile', coverSrcOverride, className = '',
}: BoosterPackObjectProps) {
  const crimp = useId();
  const coverSrc = coverSrcOverride ?? pack.coverCard.coverImageSrc ?? '';
  return (
    <div className={`booster-pouch-wrap ${className}`} data-size={size} aria-hidden>
      <div className="booster-pouch" style={{ clipPath: cutline }}>
        <ProgressiveThumb key={coverSrc} src={coverSrc} alt="" className="booster-portrait" />
        <svg viewBox="0 0 440 660" fill="none" stroke="currentColor">
          <defs>
            <pattern id={crimp} width="10" height="60" patternUnits="userSpaceOnUse">
              <path d="M2 0v60" strokeWidth="3" opacity=".56" />
              <path d="M7 0v60" strokeWidth="2" opacity=".2" />
            </pattern>
          </defs>
          <path fill={`url(#${crimp})`} d="M0 0h440v58H0z M0 602h440v58H0z" />
          <path d="M0 64h440M0 596h440" />
          <path d="M15 93h410" strokeDasharray="7 5" />
          <path strokeWidth="2" d="M7 84l10 9-10 9m426-18-10 9 10 9" />
          <rect x="19" y="105" width="402" height="475" strokeWidth="2" />
          <rect x="25" y="111" width="390" height="463" />
          <path d="M25 113v30l32-32M415 113v30l-32-32M25 493h390M25 498h390" />
          <path fill="currentColor" d="M213 495l7-10 7 10-7 10z" />
        </svg>
        <span className="booster-series">{pack.theme.seriesCode ?? pack.meta.editionCode}</span>
        <span className="booster-stamp"><span>{pack.theme.hankoChar ?? pack.meta.subjectCn[0]}</span></span>
        <strong>{pack.theme.cnSeriesLabel ?? pack.meta.subjectCn}</strong>
        <small>{pack.meta.editionCode} · {cardCount} CARDS</small>
      </div>
    </div>
  );
}
