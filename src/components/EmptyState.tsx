import React from 'react';
import { Layers } from './Icons';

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
    <Layers className="mb-4 text-[var(--ink-secondary)]" size={size === 'page' ? 64 : 48}
      variant="solid-tint" trigger="parent" hover />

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
