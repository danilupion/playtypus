import { useEffect, useState } from 'react';

/** Milliseconds left until a moment on the page's own clock, to the second. Null if there's nothing to wait for. */
export const useRemaining = (until: number | null): number | null => {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (until === null) {
      return;
    }
    const tick = (): void => {
      setNow(performance.now());
    };
    tick();
    const ticking = setInterval(tick, 200);
    return () => {
      clearInterval(ticking);
    };
  }, [until]);
  return until === null ? null : Math.max(0, until - now);
};
