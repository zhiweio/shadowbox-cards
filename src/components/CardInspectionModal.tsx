import { lazy, Suspense, useState, type ComponentProps } from 'react';
import type { CardFoilFinish } from '@/lib/parallax-cards/types';
import { getCardBackOverride, type CardBackId } from '@/lib/cardBacks';
import { LoaderCircle } from './Icons';
import { SurfaceDialog } from './SurfaceDialog';
import { getFinish } from '@/lib/foils';

const SingleCardStage = lazy(() => import('./SingleCardStage').then(m => ({ default: m.SingleCardStage })));

type InspectionProps = Pick<ComponentProps<typeof SingleCardStage>,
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
      <Suspense fallback={<div className="sky-loading" role="status"><LoaderCircle size={28}/>正在展开卡牌</div>}>
        <SingleCardStage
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
      </Suspense>
    </SurfaceDialog>
  );
}
