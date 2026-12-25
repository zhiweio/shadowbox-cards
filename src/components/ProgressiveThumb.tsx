/**
 * Progressive Thumbnail with Delayed Skeleton Threshold (Kubai 017)
 * Shows zero skeleton flash under 300ms; if still loading at 300ms,
 * holds the shimmer cleanly for at least 500ms before fading in the decoded WebP.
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
  const [showSkeleton, setShowSkeleton] = useState(false);
  const shownAtRef = useRef<number | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setLoaded(false);
    setShowSkeleton(false);
    shownAtRef.current = null;

    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
      return;
    }

    const delayTimer = window.setTimeout(() => {
      shownAtRef.current = performance.now();
      setShowSkeleton(true);
    }, 300);

    return () => window.clearTimeout(delayTimer);
  }, [src]);

  const handleLoad = () => {
    if (shownAtRef.current !== null) {
      const elapsed = performance.now() - shownAtRef.current;
      const remain = Math.max(0, 500 - elapsed);
      if (remain > 0) {
        window.setTimeout(() => {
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
      {showSkeleton && !loaded && (
        <div
          aria-hidden="true"
          className="skeleton-shimmer absolute inset-0"
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={handleLoad}
        onError={() => {
          setLoaded(true);
          setShowSkeleton(false);
        }}
        className={`h-full w-full object-cover object-top ${imgClassName}`}
        style={{
          opacity: loaded ? 1 : 0,
          transition: 'opacity 220ms var(--ease-out)',
        }}
      />
    </div>
  );
};
