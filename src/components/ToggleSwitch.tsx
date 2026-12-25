/**
 * Tactile Instant-Effect Toggle Switch
 * Honors Kubai 020 (role="switch" for instant settings) & Kubai 011 (overshoot on knob settle).
 */

import React from 'react';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  shortcut?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  shortcut,
  icon,
  disabled = false,
  className = '',
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`btn-tactile btn-tactile-ghost flex w-full items-center justify-between gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${className}`}
  >
    <span className="flex min-w-0 items-center gap-2.5">
      {icon && (
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)]"
          style={{
            background: checked ? 'var(--surface-active)' : 'var(--surface-2)',
            color: checked ? 'var(--ink-primary)' : 'var(--ink-secondary)',
          }}
        >
          {icon}
        </span>
      )}
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-[var(--type-0)] font-medium text-[var(--ink-primary)]">
          <span className="truncate">{label}</span>
          {shortcut && (
            <kbd
              className="font-mono-code hidden sm:inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] border px-1 text-[var(--type--2)] font-semibold"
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
        {description && (
          <span className="block truncate text-[var(--type--1)] text-[var(--ink-muted)]">
            {description}
          </span>
        )}
      </span>
    </span>

    {/* Track & sliding knob */}
    <span
      aria-hidden="true"
      className="pill-round relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full p-[2px]"
      style={{
        background: checked ? 'var(--stage-accent)' : 'var(--surface-3)',
        transition: 'background-color 180ms var(--ease-out)',
      }}
    >
      <span
        className="pill-round block h-[18px] w-[18px] rounded-full bg-white shadow-sm"
        style={{
          transform: checked ? 'translateX(16px)' : 'translateX(0)',
          transition: 'transform 260ms var(--ease-overshoot)',
        }}
      />
    </span>
  </button>
);
