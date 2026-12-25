/**
 * Connected Segmented Control with Smooth Sliding Thumb
 * Honors Kubai 020 (Choice controls for 2-5 short options),
 * Kubai 015 (UI continuity sliding indicator), and Kubai 011 (ease-out-strong).
 */

import React, { useLayoutEffect, useRef, useState } from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  title?: string;
}

interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
  surface?: 'glass' | 'subtle';
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'sm',
  surface = 'subtle',
  className = '',
}: SegmentedControlProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [thumb, setThumb] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );

  useLayoutEffect(() => {
    const sync = () => {
      const container = containerRef.current;
      const el = itemRefs.current[activeIdx];
      if (!container || !el) return;
      const cRect = container.getBoundingClientRect();
      const eRect = el.getBoundingClientRect();
      setThumb({
        left: eRect.left - cRect.left,
        width: eRect.width,
        ready: true,
      });
    };
    sync();
    const ro = new ResizeObserver(sync);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [activeIdx, options.length]);

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % options.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + options.length) % options.length;
    if (next >= 0) {
      e.preventDefault();
      onChange(options[next].value);
      itemRefs.current[next]?.focus();
    }
  };

  const heightCls =
    size === 'md'
      ? 'h-9 px-3.5 text-[var(--type-0)]'
      : 'h-7 px-2.5 text-[var(--type--1)]';
  const outerCls =
    surface === 'glass'
      ? 'glass-surface border border-[var(--border-subtle)]'
      : 'bg-[var(--surface-2)] border border-[var(--border-subtle)]';

  return (
    <div
      ref={containerRef}
      role="radiogroup"
      aria-label={ariaLabel}
      className={`pill-round relative inline-flex items-center rounded-full p-[3px] ${outerCls} ${className}`}
    >
      {/* Continuous sliding active thumb */}
      {thumb.ready && thumb.width > 0 && (
        <span
          aria-hidden="true"
          className="pill-round pointer-events-none absolute top-[3px] bottom-[3px] rounded-full"
          style={{
            left: `${thumb.left}px`,
            width: `${thumb.width}px`,
            background: 'var(--pill-active-bg)',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.16)',
            transition:
              'left 260ms var(--ease-out-strong), width 260ms var(--ease-out-strong), background-color 180ms var(--ease-out)',
          }}
        />
      )}

      {options.map((opt, idx) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              itemRefs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            title={opt.title}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`pill-round relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full font-semibold tracking-[var(--tracking-ui)] cursor-pointer ${heightCls}`}
            style={{
              color: selected ? 'var(--pill-active-ink)' : 'var(--ink-secondary)',
              transition: 'color 180ms var(--ease-out)',
            }}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
