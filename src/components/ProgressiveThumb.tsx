import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ImageOff } from './Icons';

interface ProgressiveThumbProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  style?: CSSProperties;
  observeVisibility?: boolean;
}

const visibility = new WeakMap<Element, (visible: boolean) => void>();
let observer: IntersectionObserver | undefined;

function watchVisibility(img: HTMLImageElement, update: (visible: boolean) => void) {
  observer ??= new IntersectionObserver(entries => {
    for (const entry of entries) visibility.get(entry.target)?.(entry.isIntersecting);
  });
  visibility.set(img, update);
  observer.observe(img);
  return () => {
    visibility.delete(img);
    observer?.unobserve(img);
  };
}

export function ProgressiveThumb(props: ProgressiveThumbProps) {
  return <Thumbnail key={props.src} {...props} />;
}

function Thumbnail({ src, alt, className = '', imgClassName = '', style, observeVisibility }: ProgressiveThumbProps) {
  const [state, setState] = useState<'waiting' | 'skeleton' | 'loaded' | 'failed'>(src ? 'waiting' : 'failed');
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    if (img.complete) {
      setState(img.naturalWidth ? 'loaded' : 'failed');
      return;
    }

    // Scrolling into view must not restart the thumbnail's original loading delay.
    const showAt = performance.now() + 300;
    let timer: number | undefined;
    let stop: (() => void) | undefined;
    let visible = false;
    let revealAt = 0;

    function showSkeleton() {
      revealAt = performance.now() + 500;
      setState('skeleton');
    }

    function update(next: boolean) {
      if (visible === next) return;
      visible = next;
      window.clearTimeout(timer);
      if (!visible) {
        setState('waiting');
      } else if (performance.now() >= showAt) {
        showSkeleton();
      } else {
        timer = window.setTimeout(showSkeleton, showAt - performance.now());
      }
    }

    function finish(event: Event) {
      stop?.();
      window.clearTimeout(timer);
      const now = performance.now();
      if (event.type === 'error') {
        setState('failed');
      } else if (visible && now < revealAt) {
        timer = window.setTimeout(() => setState('loaded'), revealAt - now);
      } else {
        setState('loaded');
      }
    }

    img.addEventListener('load', finish);
    img.addEventListener('error', finish);
    if (observeVisibility && typeof IntersectionObserver !== 'undefined') stop = watchVisibility(img, update);
    else update(true);
    return () => {
      stop?.();
      window.clearTimeout(timer);
      img.removeEventListener('load', finish);
      img.removeEventListener('error', finish);
    };
  }, [observeVisibility]);

  return (
    <span className={`relative block overflow-hidden bg-[var(--surface-2)] ${className}`} style={style}>
      {state === 'skeleton' && <span aria-hidden="true" className="skeleton-shimmer absolute inset-0" />}
      {state === 'failed' ? (
        <span className="grid h-full w-full place-items-center text-[var(--ink-muted)]"
          role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={!alt}>
          <ImageOff size={20} hover />
        </span>
      ) : (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          className={`h-full w-full object-cover object-top ${imgClassName}`}
          style={{
            opacity: state === 'loaded' ? 1 : 0,
            transition: 'opacity 220ms var(--ease-out)',
          }}
        />
      )}
    </span>
  );
}
