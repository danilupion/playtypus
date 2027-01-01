import type { Stroke } from '@playtypus/games/doodle/doodle';

import { doodle, type DoodleMove, ink } from '@playtypus/games/doodle/doodle';
import { describe, expect, it } from 'vitest';

import { follow, pathOf } from './line';
import { afterSending, nextToSend, pauseWith } from './send';

const stroke = (id: number, ...points: number[]): Stroke => ({
  id,
  colour: 0,
  thick: false,
  points,
});
const drawn = (count: number, where: (step: number) => readonly [number, number]) =>
  Array.from({ length: count }, (_, step) => where(step)).reduce<readonly number[]>(
    (points, [x, y]) => follow(points, x, y),
    [],
  );

describe('A line that follows a finger', () => {
  it('is a few points if it’s straight, and ends where the finger does', () => {
    const points = drawn(300, (step) => [100 + 2 * step, 500]);
    expect(points.length / 2).toBeLessThan(12);
    expect(points.slice(0, 2)).toEqual([100, 500]);
    expect(Math.abs((points.at(-2) ?? 0) - 698)).toBeLessThan(4);
  });

  it('keeps the shape of a curve and the corners', () => {
    const circle = drawn(400, (step) => [
      500 + 200 * Math.cos((step / 400) * 2 * Math.PI),
      500 + 200 * Math.sin((step / 400) * 2 * Math.PI),
    ]);
    expect(circle.length / 2).toBeLessThan(60);
    for (let index = 0; index < circle.length; index += 2) {
      const radius = Math.hypot((circle[index] ?? 0) - 500, (circle[index + 1] ?? 0) - 500);
      expect(Math.abs(radius - 200)).toBeLessThan(3);
    }
    // There and back.
    const back = drawn(41, (step) => [100 + 20 * (step <= 20 ? step : 40 - step), 300]);
    expect(Math.max(...back)).toBe(500);
    expect(back.at(-2)).toBe(100);
  });

  it('never leaves the sheet', () => {
    expect(follow([10, 10], -50, 2000)).toEqual([10, 10, 0, 999]);
  });

  it('is smooth, and one point alone is a dot', () => {
    expect(pathOf([5, 6])).toBe('M5 6h.1');
    expect(pathOf([0, 0, 10, 0])).toBe('M0 0L10 0');
    expect(pathOf([0, 0, 10, 0, 10, 10])).toBe('M0 0Q10 0 10 5L10 10');
  });
});

describe('What the server is told', () => {
  /** As many messages as it takes, each of them one that the game understands. */
  const send = (theirs: readonly Stroke[], mine: readonly Stroke[]) => {
    const said: DoodleMove[] = [];
    let there = theirs;
    for (let next = nextToSend(there, mine); next; next = nextToSend(there, mine)) {
      expect(doodle.move.parse(next)).toEqual(next);
      said.push(next);
      there = afterSending(there, next);
      expect(said.length).toBeLessThan(50);
    }
    expect(there).toEqual(mine);
    return said;
  };

  it('is only what it doesn’t have', () => {
    const before = [stroke(1, 0, 0, 10, 10)];
    expect(send(before, before)).toEqual([]);
    expect(send(before, [stroke(1, 0, 0, 10, 10, 20, 20)])).toEqual([
      { kind: 'ink', stroke: 1, colour: 0, thick: false, from: 4, points: [20, 20] },
    ]);
    // The last point was moved, as a straight line got longer.
    expect(send(before, [stroke(1, 0, 0, 12, 12)])).toEqual([
      { kind: 'ink', stroke: 1, colour: 0, thick: false, from: 2, points: [12, 12] },
    ]);
  });

  it('weighs no more than a phone can take, however much is drawn', () => {
    for (const many of [0, 500, 3000, ink.inAll]) {
      const all = [stroke(1, ...Array.from({ length: many }, () => 555))];
      const aSecond = JSON.stringify(all).length * (1000 / pauseWith(all));
      expect(aSecond).toBeLessThan(50_000);
    }
  });

  it('is a stroke at a time, and a long one in pieces', () => {
    const long = Array.from({ length: ink.inAMessage * 2 + 6 }, (_, index) => index);
    expect(send([], [stroke(1, ...long), stroke(2, 5, 5)])).toHaveLength(4);
  });

  it('is what’s been taken back, whatever was drawn since', () => {
    const before = [stroke(1, 1, 1), stroke(2, 2, 2), stroke(3, 3, 3)];
    expect(send(before, [])).toEqual([{ kind: 'erase', keep: 0 }]);
    expect(send(before, [stroke(1, 1, 1), stroke(4, 4, 4)])).toEqual([
      { kind: 'erase', keep: 1 },
      { kind: 'ink', stroke: 4, colour: 0, thick: false, from: 0, points: [4, 4] },
    ]);
  });
});
