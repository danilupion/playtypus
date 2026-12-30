export interface RateLimiter {
  /** One more. False if it's one too many. */
  hit: (key: string) => boolean;
  /** Whether there have been too many already. */
  isOver: (key: string) => boolean;
}

/**
 * A fixed-window counter per key, in memory only. Keys are forgotten once their window is over, and the oldest go first
 * when there are too many.
 */
export const createRateLimiter = ({
  limit,
  windowMs,
  maxKeys = 10_000,
  now = Date.now,
}: {
  limit: number;
  windowMs: number;
  maxKeys?: number;
  now?: () => number;
}): RateLimiter => {
  const windows = new Map<string, { count: number; endsAt: number }>();
  const current = (key: string): { count: number; endsAt: number } | undefined => {
    const window = windows.get(key);
    return window && window.endsAt > now() ? window : undefined;
  };
  return {
    isOver: (key) => (current(key)?.count ?? 0) >= limit,
    hit: (key) => {
      const window = current(key);
      if (window) {
        window.count += 1;
        return window.count <= limit;
      }
      const time = now();
      // A Map keeps the order keys went in, and every window lasts the same: the first ones end first.
      windows.delete(key);
      for (const [other, { endsAt }] of windows) {
        if (endsAt > time && windows.size < maxKeys) {
          break;
        }
        windows.delete(other);
      }
      windows.set(key, { count: 1, endsAt: time + windowMs });
      return limit >= 1;
    },
  };
};

/** So many at once, and then so many each second: for messages, which come in bursts. */
export const createBucket = (
  { burst, perSecond }: { burst: number; perSecond: number },
  now: () => number = Date.now,
): (() => boolean) => {
  let left = burst;
  let at = now();
  return () => {
    const time = now();
    left = Math.min(burst, left + ((time - at) / 1000) * perSecond);
    at = time;
    if (left < 1) {
      return false;
    }
    left -= 1;
    return true;
  };
};
