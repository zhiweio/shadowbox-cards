import { createContext, useSyncExternalStore, type ReactNode } from 'react';
import { GlassSurfaceProvider } from './liquid-glass/glass-surface';

export const ReducedMotion = createContext(false);
const preference = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

function subscribe(notify: () => void) {
  preference?.addEventListener('change', notify);
  return () => preference?.removeEventListener('change', notify);
}

export function SkySurface({ children }: { children: ReactNode }) {
  const reduced = useSyncExternalStore(subscribe, () => preference?.matches ?? false, () => false);
  return (
    <ReducedMotion value={reduced}>
      <GlassSurfaceProvider surface="hybrid">{children}</GlassSurfaceProvider>
    </ReducedMotion>
  );
}
