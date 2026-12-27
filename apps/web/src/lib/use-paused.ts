import { useEffect, useState } from 'react';

const PAUSE_MS = 300;

/** El texto cuando la persona deja de escribir, para no consultar con cada letra. */
export function usePaused(value: string): string {
  const [paused, setPaused] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setPaused(value);
    }, PAUSE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [value]);
  return paused;
}
