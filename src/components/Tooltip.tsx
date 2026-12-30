/**
 * Hover-Intent Tooltip harmonized with Apple Liquid Glass aesthetic
 * - 500ms initial open delay; instant swap while moving across neighbouring controls
 * - 400ms skip-delay grace after leaving a group
 * - Immediate reveal on keyboard focus, dismissed on pointer press, hidden on touch
 */

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';

let lastTooltipClosedAt = -Infinity;
let dismiss: (() => void) | undefined;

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

  const cancel = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hide = useCallback(() => {
    if (dismiss !== hide) return;
    if (timerRef.current === null) lastTooltipClosedAt = performance.now();
    cancel();
    dismiss = undefined;
    setOpen(false);
  }, [cancel]);

  useEffect(() => () => {
    cancel();
    if (dismiss === hide) dismiss = undefined;
  }, [cancel, hide]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
      event.preventDefault();
      hide();
    }
    document.addEventListener('keydown', onKey);
    window.addEventListener('blur', hide);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', hide);
    };
  }, [open, hide]);

  const show = (immediate: boolean) => {
    if (open) return;
    dismiss?.();
    dismiss = hide;
    if (immediate || performance.now() - lastTooltipClosedAt < 400) {
      setOpen(true);
      return;
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setOpen(true);
    }, 500);
  };

  const description = children.props['aria-describedby'];
  const trigger = React.cloneElement(children, {
    'aria-describedby': open ? (description ? description + ' ' + id : id) : description,
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => {
      children.props.onPointerEnter?.(e);
      if (e.pointerType !== 'touch' && !e.buttons) show(false);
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
      if (e.currentTarget.matches(':focus-visible')) show(true);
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
          className={`pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-default)] px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap backdrop-blur-xl ${
            side === 'bottom' ? 'top-[calc(100%+10px)]' : 'bottom-[calc(100%+10px)]'
          }`}
          style={{
            background: 'var(--sky-pane)',
            color: 'var(--ink-primary)',
            boxShadow: 'var(--shadow-md)',
            animation: 'sb-scrim-in 120ms var(--ease-out) both',
          }}
        >
          <span>{label}</span>
          {shortcut && (
            <kbd
              className="font-mono-code rounded-[5px] px-1 text-[10.5px] font-semibold"
              style={{
                color: 'var(--ink-muted)',
                background: 'color-mix(in srgb, currentColor 10%, transparent)',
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
