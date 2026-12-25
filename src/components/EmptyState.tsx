/**
 * Shared Empty State Primitive (Kubai 022)
 * Uses a self-contained CSS-variable wireframe SVG, calm state title,
 * single-sentence guidance, and one secondary action button.
 */

import React from 'react';

interface EmptyStateProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  size?: 'page' | 'compact';
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
  size = 'page',
  className = '',
}) => (
  <div
    role="status"
    aria-live="polite"
    className={`anim-item-rise flex flex-col items-center justify-center text-center ${
      size === 'page' ? 'py-16 px-6' : 'py-8 px-4'
    } ${className}`}
  >
    <svg
      width={size === 'page' ? 96 : 80}
      height={size === 'page' ? 72 : 60}
      viewBox="0 0 80 60"
      fill="none"
      aria-hidden="true"
      className="mb-4"
    >
      <rect
        x="14"
        y="8"
        width="32"
        height="44"
        rx="6"
        fill="var(--surface-1)"
        stroke="var(--border-default)"
        strokeWidth="1"
      />
      <rect x="19" y="14" width="22" height="18" rx="3" fill="var(--wireframe-slot)" />
      <rect x="19" y="36" width="16" height="3.5" rx="1.75" fill="var(--wireframe-title)" />
      <rect x="19" y="42.5" width="12" height="3" rx="1.5" fill="var(--wireframe-bar)" />

      <rect
        x="34"
        y="12"
        width="32"
        height="40"
        rx="6"
        fill="var(--surface-2)"
        stroke="var(--border-default)"
        strokeWidth="1"
      />
      <rect x="39" y="18" width="22" height="16" rx="3" fill="var(--wireframe-slot)" />
      <rect x="39" y="38" width="18" height="3.5" rx="1.75" fill="var(--wireframe-bar)" />
      <rect x="39" y="44" width="11" height="3" rx="1.5" fill="var(--wireframe-slot)" />
    </svg>

    <h3 className="type-heading text-[var(--ink-primary)]">
      {title}
    </h3>

    {description && (
      <p className="mt-1.5 max-w-[var(--measure-compact)] text-[var(--type--1)] text-[var(--ink-secondary)]">
        {description}
      </p>
    )}

    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="btn-tactile btn-tactile-ghost pill-round mt-4 inline-flex h-9 items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--surface-1)] px-4 text-[var(--type--1)] font-medium text-[var(--ink-primary)] cursor-pointer"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
