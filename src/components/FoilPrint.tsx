import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Sparkle } from './Icons';
import { useCardBack } from '@/lib/cardBacks';
import { characterFor } from '@/lib/editions';
import { foilSamples, getFinish } from '@/lib/foils';
import { getCardBackSvgUrl } from '@/lib/parallax-cards/textures/cardBackArt';
import type { ParallaxCardItem } from '@/lib/parallax-cards/types';
import { splitCardTitle } from '@/lib/typography';
import '@/styles/foil.css';

export function Spark({ className = '' }: { className?: string }) {
  return <Sparkle className={className} variant="fill" />;
}

function Filigree() {
  return (
    <svg className="filigree" viewBox="0 0 300 420" stroke="currentColor" fill="none" aria-hidden>
      <path strokeWidth=".85" d="M16 40V25Q25 25 25 16H113M187 16H275Q275 25 284 25V40M284 45V365M16 45V365M16 370V395Q25 395 25 404H113M187 404H275Q275 395 284 395V370"/>
      <path strokeWidth="1.4" d="M11 64V24Q11 11 24 11H65M235 11H276Q289 11 289 24V64M289 356V396Q289 409 276 409H235M65 409H24Q11 409 11 396V356"/>
      <path strokeWidth=".65" d="M65 11H235M65 409H235M11 64V356M289 64V356M121 16H140L150 20L160 16H179M121 404H140L150 400L160 404H179"/>
      <g fill="currentColor" stroke="none">
        <path d="M150 9L153 14L150 19L147 14Z M150 411L153 406L150 401L147 406Z"/>
        <path d="M16 363L18.5 368L16 373L13.5 368ZM284 363L286.5 368L284 373L281.5 368ZM16 39L18.5 43L16 47L13.5 43ZM284 39L286.5 43L284 47L281.5 43Z"/>
        <circle cx="117" cy="16" r="1.25"/><circle cx="183" cy="16" r="1.25"/>
        <circle cx="117" cy="404" r="1.25"/><circle cx="183" cy="404" r="1.25"/>
      </g>
    </svg>
  );
}

function DepthPlanes({ card }: { card: ParallaxCardItem }) {
  const [loaded, setLoaded] = useState(0);
  const planes = [card.backgroundImageSrc, card.midgroundImageSrc, card.foregroundImageSrc, card.extremeForegroundImageSrc];
  return (
    <span className="foil-planes" data-ready={loaded === planes.length}>
      {planes.map((src, i) => (
        <img key={i} src={src} alt="" decoding="async" fetchPriority="low" draggable={false}
          onLoad={() => setLoaded(value => value + 1)} />
      ))}
    </span>
  );
}

interface PrintProps {
  card: ParallaxCardItem;
  center: boolean;
  printed: boolean;
  stereo: boolean;
  gyro: boolean;
  flipped: boolean;
  lazy?: boolean;
}

export function FoilPrint({ card, center, printed, stereo, gyro, flipped, lazy }: PrintProps) {
  const finish = getFinish(card);
  const backEdition = useCardBack(card);
  const plate = useRef<HTMLSpanElement>(null);
  const [failed, setFailed] = useState(false);
  const [tilting, setTilting] = useState(false);
  const [ready, setReady] = useState(false);
  const interactive = stereo && center;

  useEffect(() => {
    if (!interactive) return;
    const node = plate.current!;
    const target = node.parentElement!;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let origin: { beta: number; gamma: number } | undefined;
    let frame = 0;
    function tilt(x: number, y: number) {
      if (motion.matches) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        node.style.setProperty('--tilt-x', String(Math.max(-1, Math.min(1, x))));
        node.style.setProperty('--tilt-y', String(Math.max(-1, Math.min(1, y))));
      });
    }
    function point(e: PointerEvent) {
      if (motion.matches || e.pointerType === 'touch' || e.buttons) return;
      const rect = target.getBoundingClientRect();
      setTilting(true);
      tilt((e.clientX - rect.left) / rect.width * 2 - 1, (e.clientY - rect.top) / rect.height * 2 - 1);
    }
    function rest() {
      setTilting(false);
      tilt(0, 0);
    }
    function orient(e: DeviceOrientationEvent) {
      if (motion.matches || e.beta == null || e.gamma == null) return;
      origin ??= { beta: e.beta, gamma: e.gamma };
      const angle = (screen.orientation?.angle ?? 0) * Math.PI / 180;
      const x = (e.gamma - origin.gamma) / 30;
      const y = (e.beta - origin.beta) / 30;
      setTilting(true);
      tilt(x * Math.cos(angle) + y * Math.sin(angle), y * Math.cos(angle) - x * Math.sin(angle));
    }
    target.addEventListener('pointermove', point);
    target.addEventListener('pointerleave', rest);
    target.addEventListener('pointercancel', rest);
    target.addEventListener('pointerdown', rest);
    function recenter() {
      origin = undefined;
      rest();
    }
    if (gyro) {
      window.addEventListener('deviceorientation', orient);
      screen.orientation?.addEventListener('change', recenter);
    }
    return () => {
      cancelAnimationFrame(frame);
      target.removeEventListener('pointermove', point);
      target.removeEventListener('pointerleave', rest);
      target.removeEventListener('pointercancel', rest);
      target.removeEventListener('pointerdown', rest);
      window.removeEventListener('deviceorientation', orient);
      screen.orientation?.removeEventListener('change', recenter);
      node.style.removeProperty('--tilt-x');
      node.style.removeProperty('--tilt-y');
      setTilting(false);
    };
  }, [interactive, gyro]);

  const showPlanes = interactive && tilting;
  return useMemo(() => {
    const { cn, en } = characterFor(card);
    const backArtUrl = center ? getCardBackSvgUrl(backEdition.id) : '';
    const backIsRare = backEdition.tier === 'collector-rare';
    const backVars = {
      '--reverse-bg': backEdition.palette.stock,
      '--reverse-plate': backEdition.palette.plateBg,
      '--reverse-ink': backEdition.palette.plateInk,
      '--reverse-sub': backEdition.palette.plateSub,
      '--reverse-foil': backEdition.palette.foil,
      '--reverse-bright': backEdition.palette.foilBright,
      '--reverse-gem': backEdition.palette.gem,
      '--reverse-art': backArtUrl ? `url("${backArtUrl}")` : undefined,
    } as CSSProperties;

    return (
      <span className="foil-object" ref={plate} data-tilting={tilting} data-reverse={flipped}
        data-rarity={card.rarity} aria-hidden>
        <span className="foil-body">
          <span className="foil-side foil-front">
            <span className="foil-picture">
              {!ready && <span className="foil-placeholder"><Spark/>{failed ? '图片暂不可用' : cn}</span>}
              <img className="foil-cover" src={card.coverImageSrc} alt="" draggable={false}
                loading={lazy ? 'lazy' : 'eager'} fetchPriority={center && !lazy ? 'high' : 'auto'}
                decoding="async" onLoad={() => setReady(true)} onError={() => setFailed(true)}/>
              {showPlanes && <DepthPlanes key={card.id} card={card}/>}
              <span className="foil-sheen" style={finish ? { background: foilSamples[finish] } : undefined}/>
            </span>
            {printed && <>
              <Filigree/>
              <span className="foil-stamp" lang="en">{card.rarity}</span>
              <span className="foil-name">
                <span><Spark/>{cn}<Spark/></span>
                <small lang="en">{en}</small>
              </span>
            </>}
          </span>
          {center && (
            <span
              className="foil-side foil-reverse"
              data-back-tier={backEdition.tier}
              data-back-id={backEdition.id}
              style={backVars}
            >
              <span className="reverse-sheen" aria-hidden="true" />
              {backIsRare && backEdition.rareBadge ? (
                <span className="reverse-rare-crest">
                  <Spark />
                  <span>{backEdition.rareBadge}</span>
                  <small>{backEdition.labelCn}</small>
                </span>
              ) : (
                <span className="reverse-brand">
                  <span lang="en">Shadowbox</span>
                  <small>{backEdition.labelCn}</small>
                </span>
              )}
              <span className="reverse-imprint">
                <span className="reverse-title">{splitCardTitle(card.title).primary}</span>
                <span className="reverse-code">{card.code}　{card.rarity}</span>
              </span>
            </span>
          )}
        </span>
      </span>
    );
  }, [card, center, printed, flipped, lazy, showPlanes, tilting, ready, failed, finish, backEdition]);
}
