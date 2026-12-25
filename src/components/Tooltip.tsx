/**
 * Hover-Intent Tooltip (Kubai 025 Hover timing + Kubai 026 Overlay avoidance)
 * - 500ms initial open delay; instant swap while moving across neighbouring controls
 * - 400ms skip-delay grace after leaving a group
 * - Immediate reveal on keyboard focus, dismissed on pointer press, hidden on touch
 */

import React, { useId, useRef, useState } from 'react';

let lastTooltipClosedAt = 0;
let activeTooltipCount = 0;

interface TooltipProps {
  label: string;
  shortcut?: string;
  side?: 'top' | 'bottom';
  children: React.ReactElement<React.HTMLAttributes<HTMLElement>>;
}

export const Tooltip: React.FC<TooltipProps> = ({
  label,
  shortcut,
  side = 'bottom',
  children,
}) => {
  const [open, setOpen] = useState(false);
  const timerRef = useRef<number | null>(null);
  const id = useId();

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const show = (immediate: boolean) => {
    clearTimer();
    const withinSkipGrace = activeTooltipCount > 0 || performance.now() - lastTooltipClosedAt < 400;
    if (immediate || withinSkipGrace) {
      activeTooltipCount += 1;
      setOpen(true);
      return;
    }
    timerRef.current = window.setTimeout(() => {
      activeTooltipCount += 1;
      setOpen(true);
    }, 500);
  };

  const hide = () => {
    clearTimer();
    if (open) {
      activeTooltipCount = Math.max(0, activeTooltipCount - 1);
      lastTooltipClosedAt = performance.now();
      setOpen(false);
    }
  };

  const trigger = React.cloneElement(children, {
    'aria-describedby': open ? id : undefined,
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => {
      children.props.onPointerEnter?.(e);
      if (e.pointerType !== 'touch') show(false);
    },
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) => {
      children.props.onPointerLeave?.(e);
      hide();
    },
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      children.props.onPointerDown?.(e);
      hide();
    },
    onFocus: (e: React.FocusEvent<HTMLElement>) => {
      children.props.onFocus?.(e);
      show(true);
    },
    onBlur: (e: React.FocusEvent<HTMLElement>) => {
      children.props.onBlur?.(e);
      hide();
    },
  });

  return (
    <span className="relative inline-flex">
      {trigger}
      {open && (
        <span
          id={id}
          role="tooltip"
          className={`pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] px-2.5 py-1 text-[var(--type--1)] font-medium whitespace-nowrap ${
            side === 'bottom' ? 'top-[calc(100%+8px)]' : 'bottom-[calc(100%+8px)]'
          }`}
          style={{
            background: 'var(--surface-solid)',
            color: 'var(--ink-primary)',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.28)',
            animation: 'sb-scrim-in 120ms var(--ease-out) both',
          }}
        >
          <span>{label}</span>
          {shortcut && (
            <kbd
              className="font-mono-code rounded-[4px] border px-1 text-[var(--type--2)] font-semibold"
              style={{
                borderColor: 'var(--border-default)',
                color: 'var(--ink-muted)',
                background: 'var(--surface-2)',
              }}
            >
              {shortcut}
            </kbd>
          )}
        </span>
      )}
    </span>
  );
};
