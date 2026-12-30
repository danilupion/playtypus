import { useEffect } from 'react';

/** Keeps the screen on, where the browser knows how. It lets go by itself when the page is hidden. */
export const useWakeLock = (isOn: boolean): void => {
  useEffect(() => {
    if (!isOn || !('wakeLock' in navigator)) {
      return;
    }
    let lock: WakeLockSentinel | null = null;
    let isGone = false;
    const take = async (): Promise<void> => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      try {
        const taken = await navigator.wakeLock.request('screen');
        if (isGone) {
          await taken.release();
        } else {
          lock = taken;
        }
      } catch {
        // Low battery, or it isn't allowed: the screen goes off as usual.
      }
    };
    const again = (): void => {
      void take();
    };
    again();
    document.addEventListener('visibilitychange', again);
    return () => {
      isGone = true;
      document.removeEventListener('visibilitychange', again);
      lock?.release().catch(() => undefined);
    };
  }, [isOn]);
};
