import { useMemo, useSyncExternalStore } from 'react';

const serverSnapshot = () => false;

export function useMediaQuery(query: string) {
  const media = useMemo(() => {
    const list = typeof window === 'undefined' ? null : window.matchMedia(query);
    return {
      matches: () => list?.matches ?? false,
      subscribe(notify: () => void) {
        list?.addEventListener('change', notify);
        return () => list?.removeEventListener('change', notify);
      },
    };
  }, [query]);

  return useSyncExternalStore(media.subscribe, media.matches, serverSnapshot);
}
