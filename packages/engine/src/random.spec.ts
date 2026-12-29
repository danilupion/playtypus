import { describe, expect, it } from 'vitest';

import { openRandom, testSeed } from './random.js';

describe('Chance', () => {
  it('is ChaCha20: the keystream of RFC 8439, appendix A.1, first vector', () => {
    const random = openRandom({ seed: '0'.repeat(64), used: 0 });
    const words = [0xade0b876, 0x903df1a0, 0xe56a5d40, 0x28bd8653];
    expect(words.map(() => random.int(0, 2 ** 32 - 1))).toEqual(words);
  });

  it('goes on from where it was saved', () => {
    const whole = openRandom(testSeed(7));
    const all = Array.from({ length: 100 }, () => whole.int(1, 1000));
    const first = openRandom(testSeed(7));
    const start = Array.from({ length: 37 }, () => first.int(1, 1000));
    const second = openRandom(first.state());
    expect([...start, ...Array.from({ length: 63 }, () => second.int(1, 1000))]).toEqual(all);
  });

  it('gives every number of a range its share', () => {
    const random = openRandom(testSeed(1));
    const counts = [0, 0, 0, 0, 0, 0];
    for (let turn = 0; turn < 60_000; turn += 1) {
      const face = random.int(0, 5);
      counts[face] = (counts[face] ?? 0) + 1;
    }
    for (const count of counts) {
      expect(Math.abs(count - 10_000)).toBeLessThan(450);
    }
  });

  it('puts every card in every place when it shuffles, each as often', () => {
    const random = openRandom(testSeed(2));
    const seen = new Map<string, number>();
    for (let turn = 0; turn < 24_000; turn += 1) {
      const order = random.shuffle(['a', 'b', 'c', 'd']).join('');
      seen.set(order, (seen.get(order) ?? 0) + 1);
    }
    expect(seen.size).toBe(24);
    for (const count of seen.values()) {
      expect(Math.abs(count - 1_000)).toBeLessThan(160);
    }
  });

  it('refuses what makes no sense', () => {
    const random = openRandom(testSeed(3));
    expect(() => random.int(3, 2)).toThrow(RangeError);
    expect(() => random.int(0.5, 2)).toThrow(RangeError);
    expect(() => random.pick([])).toThrow(RangeError);
  });
});
