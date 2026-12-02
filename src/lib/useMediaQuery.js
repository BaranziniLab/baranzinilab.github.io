import { useCallback, useSyncExternalStore } from 'react';

const matches = (query) => Boolean(query && typeof window !== 'undefined' && window.matchMedia?.(query).matches);

/**
 * True while the CSS media query matches; the component re-renders when that changes.
 * useMediaQuery('(max-width: 640px)'). A falsy query never matches and adds no listener.
 */
export function useMediaQuery(query) {
  const subscribe = useCallback(
    (onChange) => {
      const mq = query && typeof window !== 'undefined' ? window.matchMedia?.(query) : null;
      if (!mq) return () => {};
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matches(query), () => false);
}

export default useMediaQuery;
