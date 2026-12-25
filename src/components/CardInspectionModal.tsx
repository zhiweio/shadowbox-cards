/**
 * Full-Viewport 3D Card Inspection Modal (used when opening a card from Vault Archive)
 * Shares the exact same monumental cinema-framed `SingleCardStage` as Showcase Spotlight mode.
 */

import React from 'react';
import {
  type CardFoilFinish,
  type CardRenderMode,
  type ParallaxCardItem,
  type StudioThemeMode,
} from '@/lib/parallax-cards';
import { SingleCardStage } from './SingleCardStage';

interface CardInspectionModalProps {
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
  onEncasedChange: (v: boolean) => void;
  onFlippedChange: (v: boolean) => void;
  onLoupeChange: (v: boolean) => void;
  onFoilChange: (v: CardFoilFinish | null) => void;
  onBackModeChange: (v: 'collector-back' | 'closeup') => void;
  onRenderModeChange: (v: CardRenderMode) => void;
  onTypographyChange: (v: boolean) => void;
  onSelectCard: (card: ParallaxCardItem) => void;
  onClose: () => void;
}

export const CardInspectionModal: React.FC<CardInspectionModalProps> = (props) => {
  const primaryTitle = props.card.title.split('·')[0]?.trim() || props.card.title;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`精赏 ${primaryTitle}`}
      className="anim-scrim-in fixed inset-0 z-50 h-dvh w-full overflow-hidden"
    >
      <SingleCardStage
        {...props}
        presentation="modal"
        onClose={props.onClose}
      />
    </div>
  );
};
