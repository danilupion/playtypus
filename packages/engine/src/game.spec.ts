import { describe, expect, it } from 'vitest';

import { nextInTurn, rank } from './game.js';

describe('Turns in order', () => {
  it('go round, over whoever has gone', () => {
    const seats = ['a', 'b', 'c', 'd'];
    expect(nextInTurn(seats, 0, () => true)).toBe('b');
    expect(nextInTurn(seats, 3, () => true)).toBe('a');
    expect(nextInTurn(seats, 1, (seat) => seat !== 'c')).toBe('d');
    expect(nextInTurn(seats, 1, (seat) => seat === 'b')).toBe('b');
    expect(nextInTurn(seats, 1, () => false)).toBeNull();
  });
});

describe('A ranking', () => {
  it('puts equals in the same place', () => {
    const score: Record<string, number> = { a: 1, b: 3, c: 3, d: 2 };
    expect(rank(['a', 'b', 'c', 'd'], (x, y) => (score[y] ?? 0) - (score[x] ?? 0))).toEqual([
      ['b', 'c'],
      ['d'],
      ['a'],
    ]);
  });
});
