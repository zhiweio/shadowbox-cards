import { lazy, Suspense, useEffect, useState, type ComponentProps } from 'react';
import type { CardFoilFinish } from '@/lib/parallax-cards/types';
import { BookOpen, Check, ChevronLeft, ChevronRight, LoaderCircle, X } from './Icons';
import { cardKey, collectCard, useCollection } from '@/lib/collection';
import { characterFor } from '@/lib/editions';
import { GlassButton } from './liquid-glass';
import { SurfaceDialog } from './SurfaceDialog';
import { getFinish } from '@/lib/foils';

const SingleCardStage = lazy(() => import('./SingleCardStage').then(m => ({ default: m.SingleCardStage })));

type InspectionProps = Pick<ComponentProps<typeof SingleCardStage>,
  'card' | 'deck' | 'renderMode' | 'studioTheme' | 'showTypography' | 'soundMuted' |
  'gyroEnabled' | 'onRenderModeChange' | 'onTypographyChange' | 'onSelectCard'
> & { onClose: () => void };

function PrintInspection({ card, deck, onClose, onSelectCard, showTypography, onTypographyChange }: InspectionProps) {
  const { owned } = useCollection();
  const saved = owned.has(cardKey(card));
  const index = deck.indexOf(card);
  const character = characterFor(card);
  const label = character.cn + ' · ' + card.title.split(' · ')[0];
  const step = (by: number) => onSelectCard(deck[(index + by + deck.length) % deck.length]);

  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        step(e.key === 'ArrowLeft' ? -1 : 1);
      }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  });
  return (
    <SurfaceDialog className="inspection-dialog print-inspect" label={'精赏 ' + label} onDismiss={onClose}>
      <div className="print-inspect-tools">
        <GlassButton size="md" aria-label="关闭精赏" className="w-10 !px-0" onClick={onClose}><X /></GlassButton>
        <a className="print-link" href={'/?view=prints&pack=' + character.id + '&card=' + card.code}>
          查看图层 <ChevronRight size={15}/>
        </a>
        <GlassButton size="md" icon={saved ? <Check /> : <BookOpen />} disabled={saved}
          onClick={() => collectCard(card)}>{saved ? '已入册' : '收入卡册'}</GlassButton>
      </div>
      <button type="button" key={card.id} className="print-inspect-art"
        aria-label={showTypography ? '查看原画' : '显示闪卡'} onClick={() => onTypographyChange(!showTypography)}>
        <img src={card.coverImageSrc} alt={label} width="840" height="1176" />
        {showTypography && <>
          <i aria-hidden style={{ maskImage: 'url("' + card.lineartImageSrc + '")' }} />
          <img src={card.typographyImageSrc} alt="" width="840" height="1176" />
        </>}
      </button>
      <div className="print-inspect-tools">
        <GlassButton size="md" className="w-10 !px-0" aria-label="上一张" onClick={() => step(-1)}><ChevronLeft /></GlassButton>
        <span aria-live="polite">{label}<small>{card.code}　·　{index + 1} / {deck.length}</small></span>
        <GlassButton size="md" className="w-10 !px-0" aria-label="下一张" onClick={() => step(1)}><ChevronRight /></GlassButton>
      </div>
    </SurfaceDialog>
  );
}

export function CardInspectionModal(props: InspectionProps) {
  const [encased, setEncased] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [loupe, setLoupe] = useState(false);
  const [foil, setFoil] = useState<CardFoilFinish | null>(() => getFinish(props.card));
  const [back, setBack] = useState<'collector-back' | 'closeup'>('collector-back');
  if (props.card.printOnly) return <PrintInspection {...props} />;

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
          backMode={back}
          onEncasedChange={setEncased}
          onFlippedChange={setFlipped}
          onLoupeChange={setLoupe}
          onFoilChange={setFoil}
          onBackModeChange={setBack}
          onSelectCard={card => {
            setFlipped(false);
            setLoupe(false);
            setFoil(getFinish(card));
            props.onSelectCard(card);
          }}
        />
      </Suspense>
    </SurfaceDialog>
  );
}
