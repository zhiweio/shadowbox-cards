import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import type { EnrichedPackEntry } from '@/lib/parallax-cards/presets/packRegistry';
import { resolvePackFoilEdition } from '@/lib/parallax-cards/textures/packEditions';
import { PACK_GEOMETRY } from '@/lib/parallax-cards/tokens/motionTokens';
import type { RipVfxArchetype } from '@/lib/parallax-cards/types';
import { ProgressiveThumb } from './ProgressiveThumb';
import '@/styles/booster-pack.css';

interface BoosterPackObjectProps {
  pack: EnrichedPackEntry;
  cardCount?: number;
  size?: 'tile' | 'hero' | 'companion';
  coverSrcOverride?: string;
  /** Upgrade visual to a real single-context 3D PBR WebGL foil booster pack render when in view */
  render3d?: boolean;
  /** Show dynamic pointer-coupled foil sheen & tear-seam anticipation glint */
  interactiveSheen?: boolean;
  tilting?: boolean;
  className?: string;
}

const teeth = Array.from({ length: PACK_GEOMETRY.teethCount * 2 + 1 }, (_, i) =>
  (i * 50) / PACK_GEOMETRY.teethCount,
);
const cutline = `polygon(
  ${teeth.map((x, i) => `${x}% ${i % 2 ? 0 : 0.84}%`).join(',')},
  100% 13%, 97% 14.2%, 100% 15.4%,
  ${teeth.map((x, i) => `${100 - x}% ${i % 2 ? 100 : 99.16}%`).join(',')},
  0% 15.4%, 3% 14.2%, 0% 13%
)`;

type StudioModule = typeof import('@/lib/parallax-cards/textures/packThumbnailStudio');
let studioModPromise: Promise<StudioModule> | null = null;
let loadedStudioMod: StudioModule | null = null;

function loadStudioModule(): Promise<StudioModule> {
  if (!studioModPromise) {
    studioModPromise = import('@/lib/parallax-cards/textures/packThumbnailStudio').then((mod) => {
      loadedStudioMod = mod;
      return mod;
    });
  }
  return studioModPromise;
}

export function BoosterPackObject({
  pack,
  cardCount = pack.cards.length,
  size = 'tile',
  coverSrcOverride,
  render3d = false,
  interactiveSheen = false,
  tilting = false,
  className = '',
}: BoosterPackObjectProps) {
  const crimp = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const skin: RipVfxArchetype = pack.theme.defaultRipVfx ?? 'slash';
  const coverSrc = coverSrcOverride
    ?? (skin === 'classic'
      ? pack.coverCard.coverImageSrc ?? ''
      : pack.coverCard.foregroundImageSrc ?? pack.coverCard.coverImageSrc ?? '');

  const [renderUrl, setRenderUrl] = useState<string | null>(() => {
    if (!render3d || coverSrcOverride || !loadedStudioMod) return null;
    return loadedStudioMod.getCachedPackThumbnail(pack, cardCount);
  });
  const [imgReady, setImgReady] = useState<boolean>(() => Boolean(renderUrl));

  useEffect(() => {
    if (!render3d || coverSrcOverride) {
      setRenderUrl(null);
      setImgReady(false);
      return;
    }

    const syncHit = loadedStudioMod?.getCachedPackThumbnail(pack, cardCount) ?? null;
    if (syncHit) {
      setRenderUrl(syncHit);
      return;
    }

    setRenderUrl(null);
    setImgReady(false);

    let active = true;
    let requested = false;

    const triggerBake = () => {
      if (requested || !active) return;
      requested = true;
      void loadStudioModule()
        .then((mod) => mod.requestPackThumbnail(pack, cardCount))
        .then((url) => {
          if (active && url) setRenderUrl(url);
        });
    };

    const node = wrapRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      triggerBake();
      return () => {
        active = false;
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          triggerBake();
        }
      },
      { rootMargin: '260px 0px' },
    );
    observer.observe(node);

    return () => {
      active = false;
      observer.disconnect();
    };
  }, [pack, cardCount, render3d, coverSrcOverride]);

  const titleLine = pack.theme.cnSeriesLabel ?? pack.meta.subjectCn;
  const subLine = `${pack.theme.seriesCode ?? pack.meta.editionCode} · ${cardCount} CARDS`;
  const edition = resolvePackFoilEdition(pack.id, pack.theme);
  const editionVars = {
    '--pack-stock': edition.stock,
    '--pack-deep': edition.stockDeep,
    '--pack-trim': edition.trim,
    '--pack-paper': edition.paper,
    '--pack-accent': edition.accent,
    '--pack-pattern': edition.patternInk,
    '--pack-plate-fill': edition.plateFill,
    '--pack-plate-ink': edition.plateInk,
    '--pack-plate-sub': edition.plateSubInk,
    '--pack-crimp-ridge': edition.crimpRidge,
    '--pack-crimp-valley': edition.crimpValley,
  } as CSSProperties;

  return (
    <div
      ref={wrapRef}
      className={`booster-pouch-wrap ${className}`}
      style={editionVars}
      data-size={size}
      data-edition={edition.id}
      data-ready-3d={Boolean(renderUrl && imgReady)}
      data-tilting={tilting}
      aria-hidden
    >
      <div className="booster-pouch" data-skin={skin} style={{ clipPath: cutline }}>
        {skin !== 'classic' && skin !== 'voxel' && (
          <svg className="booster-astro" viewBox="0 0 440 660" fill="none">
            {edition.motif === 'astrolabe' && (
              <>
                <g transform="translate(220 298)" stroke="var(--pack-pattern)" opacity=".46">
                  <circle r="156" strokeWidth="1.2" />
                  <circle r="172" strokeWidth="1" />
                  <circle r="183" strokeWidth="1.2" />
                  <ellipse rx="198" ry="69" transform="rotate(-25)" strokeWidth="1" />
                  <circle r="177" strokeDasharray="1.5 7.5" strokeWidth="5.5" opacity=".75" />
                </g>
                <g fill="var(--pack-trim)">
                  <path d="M88 192l3 10 10 3-10 3-3 10-3-10-10-3 10-3z" />
                  <path d="M361 202l2.2 7.5 7.5 2.2-7.5 2.2-2.2 7.5-2.2-7.5-7.5-2.2 7.5-2.2z" />
                </g>
              </>
            )}
            {edition.motif === 'urushi-wave' && (
              <g stroke="var(--pack-trim)" opacity=".42">
                <circle cx="220" cy="288" r="148" strokeWidth="1.6" />
                <circle cx="220" cy="288" r="160" strokeWidth="1" opacity=".55" />
                <path d="M40 440a54 54 0 0 1 108 0m0 0a54 54 0 0 1 108 0m0 0a54 54 0 0 1 108 0" opacity=".4" />
                <path d="M94 472a54 54 0 0 1 108 0m0 0a54 54 0 0 1 108 0" opacity=".32" />
              </g>
            )}
            {edition.motif === 'palace-arch' && (
              <g stroke="var(--pack-trim)" opacity=".5">
                <path d="M62 114h316l30 30v318l-30 30H62l-30-30V144z" strokeWidth="1.5" />
                <circle cx="220" cy="292" r="142" stroke="var(--pack-pattern)" strokeWidth="1" opacity=".6" />
              </g>
            )}
            {edition.motif === 'atelier-mat' && (
              <>
                <rect x="30" y="108" width="380" height="394" fill="var(--pack-deep)" />
                <rect x="42" y="120" width="356" height="370" fill="var(--pack-stock)" stroke="var(--pack-pattern)" strokeWidth="1" opacity=".5" />
                <circle cx="220" cy="292" r="130" stroke="var(--pack-pattern)" strokeWidth="1.1" opacity=".35" />
              </>
            )}
            {edition.motif === 'botanical-trellis' && (
              <g stroke="var(--pack-trim)" opacity=".55">
                <path d="M36 492V248Q36 144 220 112Q404 144 404 248V492Z" strokeWidth="1.5" />
                <path d="M48 484V252Q48 156 220 126Q392 156 392 252V484Z" stroke="var(--pack-pattern)" strokeWidth="1" opacity=".6" />
              </g>
            )}
            {edition.motif === 'prism-cathedral' && (
              <g stroke="var(--pack-pattern)" opacity=".42">
                <path d="M220 116l158 184-158 184L62 300z" strokeWidth="1.3" />
                <path d="M220 156l124 144-124 144L96 300z" stroke="var(--pack-trim)" strokeWidth="1" />
                <path d="M44 108v388M396 108v388" stroke="var(--pack-trim)" strokeWidth="1" opacity=".55" />
              </g>
            )}
            {edition.motif === 'solaris-rays' && (
              <g stroke="var(--pack-trim)" opacity=".48">
                <circle cx="220" cy="286" r="136" strokeWidth="1.5" />
                <circle cx="220" cy="286" r="150" strokeWidth="1" opacity=".55" />
                <path d="M220 114v36M220 422v36M56 286h36M348 286h36M104 170l26 26M310 376l26 26M336 170l-26 26M130 376l-26 26" strokeWidth="1.1" />
              </g>
            )}
            {edition.motif === 'sakura-arch' && (
              <g stroke="var(--pack-trim)" opacity=".54">
                <path d="M40 492V286a180 180 0 0 1 360 0v206Z" strokeWidth="1.4" />
                <circle cx="220" cy="284" r="132" stroke="var(--pack-pattern)" strokeWidth="1" opacity=".5" />
              </g>
            )}
            {skin === 'vortex' && (
              <g stroke="var(--pack-paper)" strokeWidth="1.2" opacity=".32">
                <path d="M220 156l102 142-102 142-102-142z" />
                <path d="M220 198l72 100-72 100-72-100z" stroke="var(--pack-trim)" />
              </g>
            )}
          </svg>
        )}

        <ProgressiveThumb key={coverSrc} src={coverSrc} alt="" className="booster-portrait" />

        <div className="booster-nameplate" />

        <svg className="booster-frame" viewBox="0 0 440 660" fill="none" stroke="currentColor">
          <defs>
            <pattern id={crimp} width="10" height="60" patternUnits="userSpaceOnUse">
              <path d="M2 0v60" stroke="var(--pack-crimp-ridge)" strokeWidth="3.8" opacity=".84" />
              <path d="M7 0v60" stroke="var(--pack-crimp-valley)" strokeWidth="3.2" opacity=".88" />
            </pattern>
          </defs>
          <path fill={`url(#${crimp})`} stroke="none" d="M0 0h440v58H0z M0 602h440v58H0z" />
          <path strokeWidth="2.5" d="M0 58h440M0 602h440" />
          {skin === 'classic' && (
            <>
              <rect x="0" y="20" width="440" height="34" fill="var(--pack-trim)" stroke="none" />
              <path
                d="M24 27l10 10-10 10m16-20l10 10-10 10m360-20l-10 10 10 10m-16-20l-10 10 10 10"
                stroke="var(--pack-plate-fill)"
                strokeWidth="3.5"
              />
            </>
          )}
          <path d="M18 93h404" strokeDasharray="7 5" opacity=".68" />
          <path fill="currentColor" stroke="none" d="M0 84l14 9-14 9zm440 0-14 9 14 9z" />

          {skin !== 'classic' && (
            <>
              <rect x="20" y="102" width="400" height="482" strokeWidth="2.4" />
              <rect x="26" y="108" width="388" height="470" strokeWidth="1" opacity=".75" />
            </>
          )}

          {skin === 'slash' && (
            <path d="M24 410L416 226" stroke="var(--pack-accent)" strokeWidth="3" />
          )}

          {skin === 'crystal' && (
            <g stroke="var(--pack-trim)" strokeWidth="1.5">
              <rect x="22" y="406" width="396" height="24" fill="var(--pack-plate-fill)" />
              <rect x="204" y="418" width="32" height="80" fill="var(--pack-plate-fill)" />
            </g>
          )}

          {skin === 'lightning' && (
            <g transform="translate(220 468)">
              <path d="M0-28 31 0 0 28-31 0z" fill="var(--pack-trim)" stroke="var(--pack-paper)" strokeWidth="2" />
              <circle r="11" fill="var(--pack-plate-fill)" stroke="var(--pack-paper)" strokeWidth="1.8" />
              <circle r="4.5" fill="var(--pack-paper)" stroke="none" />
            </g>
          )}

          {skin === 'classic' && (
            <g transform="translate(220 518)">
              <circle r="30" fill="var(--pack-plate-fill)" stroke="var(--pack-trim)" strokeWidth="2.5" />
              <path d="M0-18 4-4 18 0 4 4 0 18-4 4-18 0-4-4z" fill="var(--pack-trim)" stroke="none" />
            </g>
          )}
        </svg>

        {skin === 'slash' && (
          <span className="booster-stamp">
            <span>{pack.theme.hankoChar ?? pack.meta.subjectCn[0]}</span>
          </span>
        )}
        {skin === 'crystal' && (
          <span className="booster-wax">{pack.theme.sealBadge ?? 'SEAL'}</span>
        )}
        {skin !== 'classic' && (
          <span className="booster-series">{pack.meta.editionCode}</span>
        )}
        <strong>{titleLine}</strong>
        <small>{subLine}</small>
      </div>

      {renderUrl && (
        <img
          src={renderUrl}
          alt=""
          draggable={false}
          decoding="async"
          className="booster-3d-img"
          onLoad={() => setImgReady(true)}
        />
      )}

      {interactiveSheen && (
        <span
          className="booster-sheen"
          data-masked-3d={Boolean(renderUrl && imgReady)}
          style={
            renderUrl && imgReady
              ? {
                  maskImage: `url("${renderUrl}")`,
                  WebkitMaskImage: `url("${renderUrl}")`,
                }
              : { clipPath: cutline }
          }
        >
          <span className="booster-seam-glint" />
        </span>
      )}
    </div>
  );
}
