import { useState, type ComponentProps } from 'react';
import type { CardFoilFinish } from '@/lib/parallax-cards/types';
import { getCardBackOverride, type CardBackId } from '@/lib/cardBacks';
import { InspectionStage } from './InspectionStage';
import { SurfaceDialog } from './SurfaceDialog';
import { getFinish } from '@/lib/foils';

type InspectionProps = Pick<ComponentProps<typeof InspectionStage>,
  'card' | 'deck' | 'renderMode' | 'studioTheme' | 'showTypography' | 'soundMuted' |
  'gyroEnabled' | 'onRenderModeChange' | 'onTypographyChange' | 'onSelectCard'
> & { onClose: () => void };

export function CardInspectionModal(props: InspectionProps) {
  const [encased, setEncased] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [loupe, setLoupe] = useState(false);
  const [foil, setFoil] = useState<CardFoilFinish | null>(() => getFinish(props.card));
  const [backId, setBackId] = useState<CardBackId | null>(() => getCardBackOverride(props.card));
  const [back, setBack] = useState<'collector-back' | 'closeup'>('collector-back');

  return (
    <SurfaceDialog className="inspection-dialog" label={'精赏 ' + props.card.title.split('·')[0]} onDismiss={props.onClose}>
      <InspectionStage
        {...props}
        presentation="modal"
        encased={encased}
        flipped={flipped}
        loupeEnabled={loupe}
        foilOverride={foil}
        backOverride={backId}
        backMode={back}
        onEncasedChange={setEncased}
        onFlippedChange={setFlipped}
        onLoupeChange={setLoupe}
        onFoilChange={setFoil}
        onBackOverrideChange={setBackId}
        onBackModeChange={setBack}
        onSelectCard={card => {
          setFlipped(false);
          setLoupe(false);
          setFoil(getFinish(card));
          setBackId(getCardBackOverride(card));
          props.onSelectCard(card);
        }}
      />
    </SurfaceDialog>
  );
}
