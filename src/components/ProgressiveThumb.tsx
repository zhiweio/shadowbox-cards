/**
 * Progressive Thumbnail with Delayed Skeleton Threshold (Kubai 017)
 * Shows zero skeleton flash under 300ms; if still loading at 300ms,
 * holds the shimmer cleanly for at least 500ms before fading in the decoded WebP.
 * Falls back to a clean matte gradient card (never a broken-image icon) on error.
 */

import React, { useEffect, useRef, useState } from 'react';

interface ProgressiveThumbProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  style?: React.CSSProperties;
}

export const ProgressiveThumb: React.FC<ProgressiveThumbProps> = ({
  src,
  alt,
  className = '',
  imgClassName = '',
  style,
}) => {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const shownAtRef = useRef<number | null>(null);
  const delay = useRef<number | undefined>(undefined);
  const reveal = useRef<number | undefined>(undefined);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setLoaded(false);
    setFailed(!src);
    setShowSkeleton(false);
    shownAtRef.current = null;

    if (!src) return;

    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
      return;
    }

    delay.current = window.setTimeout(() => {
      shownAtRef.current = performance.now();
      setShowSkeleton(true);
    }, 300);

    return () => {
      window.clearTimeout(delay.current);
      window.clearTimeout(reveal.current);
    };
  }, [src]);

  const handleLoad = () => {
    window.clearTimeout(delay.current);
    if (shownAtRef.current !== null) {
      const elapsed = performance.now() - shownAtRef.current;
      const remain = Math.max(0, 500 - elapsed);
      if (remain > 0) {
        reveal.current = window.setTimeout(() => {
          setLoaded(true);
          setShowSkeleton(false);
        }, remain);
        return;
      }
    }
    setLoaded(true);
    setShowSkeleton(false);
  };

  return (
    <div
      className={`relative overflow-hidden bg-[var(--surface-2)] ${className}`}
      style={style}
    >
      {showSkeleton && !loaded && !failed && (
        <div aria-hidden="true" className="skeleton-shimmer absolute inset-0" />
      )}
      {failed ? (
        <div
          aria-hidden="true"
          className="h-full w-full"
          style={{
            background:
              'radial-gradient(80% 70% at 50% 30%, color-mix(in srgb, var(--stage-accent) 22%, var(--surface-3)) 0%, var(--surface-2) 100%)',
          }}
        />
      ) : (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={handleLoad}
          onError={() => {
            window.clearTimeout(delay.current);
            window.clearTimeout(reveal.current);
            setFailed(true);
            setLoaded(true);
            setShowSkeleton(false);
          }}
          className={`h-full w-full object-cover object-top ${imgClassName}`}
          style={{
            opacity: loaded ? 1 : 0,
            transition: 'opacity 220ms var(--ease-out)',
          }}
        />
      )}
    </div>
  );
};
