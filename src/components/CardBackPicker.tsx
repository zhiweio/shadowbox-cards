import { useMemo } from 'react';
import { Sparkle } from './Icons';
import {
  ATELIER_CARD_BACKS,
  COLLECTOR_RARE_CARD_BACKS,
  resolveDefaultCardBack,
  type CardBackEdition,
  type CardBackId,
} from '@/lib/cardBacks';
import { getCardBackSvgUrl } from '@/lib/parallax-cards/textures/cardBackArt';
import type { ParallaxCardItem } from '@/lib/parallax-cards/types';
import '@/styles/card-back-picker.css';

interface CardBackPickerProps {
  card: ParallaxCardItem;
  /** Currently selected override (`null` = card's native curated default) */
  value: CardBackId | null;
  onChange: (next: CardBackId | null, edition: CardBackEdition) => void;
  density?: 'studio' | 'drawer' | 'compact';
}

export function CardBackPicker({
  card,
  value,
  onChange,
  density = 'studio',
}: CardBackPickerProps) {
  const nativeBack = useMemo(() => resolveDefaultCardBack(card), [card]);
  const nativeArt = getCardBackSvgUrl(nativeBack.id);

  return (
    <div className="back-picker" data-density={density} role="group" aria-label="选择卡背样式">
      <button
        type="button"
        className="back-auto-btn"
        aria-pressed={value === null}
        onClick={() => onChange(null, nativeBack)}
      >
        <span
          className="back-mini-card"
          data-rare={nativeBack.tier === 'collector-rare' || undefined}
          style={{
            backgroundColor: nativeBack.palette.stock,
            borderColor: nativeBack.palette.foil,
          }}
        >
          <img src={nativeArt} alt="" draggable={false} />
        </span>
        <span className="back-auto-meta">
          <strong>随卡原配</strong>
          <small>
            {nativeBack.rareBadge ? `${nativeBack.rareBadge} · ` : ''}
            {nativeBack.labelCn}
          </small>
        </span>
        <span className="back-auto-tag">默认</span>
      </button>

      <div className="back-section">
        <header className="back-section-head" data-rare="true">
          <Sparkle size={13} variant="fill" />
          <span>珍藏稀有版</span>
          <small>4 款典藏光效</small>
        </header>
        <div className="back-grid back-grid-rare">
          {COLLECTOR_RARE_CARD_BACKS.map((edition) => {
            const active = value === edition.id;
            const artUrl = getCardBackSvgUrl(edition.id);
            return (
              <button
                key={edition.id}
                type="button"
                className="back-tile back-tile-rare"
                aria-pressed={active}
                title={`${edition.rareBadge} · ${edition.labelCn} — ${edition.taglineCn}`}
                onClick={() => onChange(edition.id, edition)}
              >
                <span
                  className="back-swatch"
                  data-rare="true"
                  style={{
                    backgroundColor: edition.palette.stock,
                    borderColor: edition.palette.foil,
                  }}
                >
                  <img src={artUrl} alt="" draggable={false} />
                </span>
                <span className="back-tile-meta">
                  <span className="back-tile-head">
                    <strong>{edition.labelCn}</strong>
                    {edition.rareBadge && (
                      <em className="back-rare-pill">{edition.rareBadge}</em>
                    )}
                  </span>
                  {density === 'studio' && <small>{edition.taglineCn}</small>}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="back-section">
        <header className="back-section-head">
          <span>典藏常驻款</span>
          <small>8 款工艺印制</small>
        </header>
        <div className="back-grid back-grid-atelier">
          {ATELIER_CARD_BACKS.map((edition) => {
            const active = value === edition.id;
            const artUrl = getCardBackSvgUrl(edition.id);
            return (
              <button
                key={edition.id}
                type="button"
                className="back-tile"
                aria-pressed={active}
                title={`${edition.labelCn} — ${edition.taglineCn}`}
                onClick={() => onChange(edition.id, edition)}
              >
                <span
                  className="back-swatch"
                  style={{
                    backgroundColor: edition.palette.stock,
                    borderColor: edition.palette.foil,
                  }}
                >
                  <img src={artUrl} alt="" draggable={false} />
                </span>
                <span className="back-tile-meta">
                  <strong>{edition.labelCn}</strong>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
