import { describe, expect, it } from 'vitest';

import { createBucket, createRateLimiter } from './rate-limit.js';

describe('A window', () => {
  it('lets so many through, for each key, until it is over', () => {
    let time = 0;
    const { hit, isOver } = createRateLimiter({ limit: 2, windowMs: 1000, now: () => time });
    expect([hit('a'), hit('a')]).toEqual([true, true]);
    expect(isOver('a')).toBe(true);
    expect(hit('a')).toBe(false);
    expect(isOver('b')).toBe(false);
    expect(hit('b')).toBe(true);
    time = 1000;
    expect(isOver('a')).toBe(false);
    expect(hit('a')).toBe(true);
  });

  it('forgets the oldest when there are too many keys', () => {
    const { hit, isOver } = createRateLimiter({
      limit: 1,
      windowMs: 1000,
      maxKeys: 2,
      now: () => 0,
    });
    hit('a');
    hit('b');
    hit('c');
    expect([isOver('a'), isOver('b'), isOver('c')]).toEqual([false, true, true]);
  });
});

it('A bucket takes a burst, and then fills little by little', () => {
  let time = 0;
  const take = createBucket({ burst: 3, perSecond: 10 }, () => time);
  expect([take(), take(), take(), take()]).toEqual([true, true, true, false]);
  time = 100;
  expect([take(), take()]).toEqual([true, false]);
  time = 10_000;
  expect([take(), take(), take(), take()]).toEqual([true, true, true, false]);
});
