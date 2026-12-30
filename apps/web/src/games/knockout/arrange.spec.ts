import { describe, expect, it } from 'vitest';

import { aroundOne, arranged, inPairs } from './arrange';

describe('where players go', () => {
  it('has a place for each, however many there are', () => {
    for (let count = 1; count <= 16; count += 1) {
      for (const across of [aroundOne(count), inPairs(count)]) {
        const styles = arranged(count, across);
        expect(across.tall * (styles['--tall-rows'] ?? 0)).toBeGreaterThanOrEqual(count);
        expect(across.wide * (styles['--wide-rows'] ?? 0)).toBeGreaterThanOrEqual(count);
      }
    }
  });

  it('is wider on a wide board', () => {
    expect(aroundOne(4)).toEqual({ tall: 2, wide: 4 });
    expect(inPairs(8)).toEqual({ tall: 2, wide: 4 });
  });
});
