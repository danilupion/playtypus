import { SHEET } from '@playtypus/games/doodle/doodle';

/** Closer than this, the finger hasn't moved. */
const STILL = 4;
/** A point that's so near the straight line between its neighbours says nothing. */
const STRAIGHT = 2;
/** But no straight line is so long that a wide curve would lose its shape. */
const LONGEST = 80;

const within = (value: number): number => Math.min(SHEET - 1, Math.max(0, Math.round(value)));

/** A stroke as it was, and where the finger is now: as few points as can be told from all of them. */
export const follow = (
  points: readonly number[],
  across: number,
  down: number,
): readonly number[] => {
  const [x, y] = [within(across), within(down)];
  const [x1, y1] = points.slice(-2);
  if (x1 === undefined || y1 === undefined) {
    return [x, y];
  }
  if (Math.hypot(x - x1, y - y1) < STILL) {
    return points;
  }
  const [x0, y0] = points.slice(-4, -2);
  if (x0 !== undefined && y0 !== undefined) {
    const length = Math.hypot(x - x0, y - y0);
    const off = Math.abs((x - x0) * (y1 - y0) - (y - y0) * (x1 - x0)) / length;
    // Going back over itself is straight too, but its end is what matters.
    const isOnward = (x1 - x0) * (x - x1) + (y1 - y0) * (y - y1) > 0;
    if (length < LONGEST && off < STRAIGHT && isOnward) {
      return [...points.slice(0, -2), x, y];
    }
  }
  return [...points, x, y];
};

/** A smooth line through about all of them. One alone is a dot. */
export const pathOf = (points: readonly number[]): string => {
  const at = (index: number): readonly [number, number] => [
    points[index * 2] ?? 0,
    points[index * 2 + 1] ?? 0,
  ];
  const count = Math.floor(points.length / 2);
  const [x, y] = at(0);
  if (count < 2) {
    return `M${x} ${y}h.1`;
  }
  const curves = Array.from({ length: count - 2 }, (_, index) => {
    const [cx, cy] = at(index + 1);
    const [nx, ny] = at(index + 2);
    return `Q${cx} ${cy} ${(cx + nx) / 2} ${(cy + ny) / 2}`;
  });
  const [endX, endY] = at(count - 1);
  return `M${x} ${y}${curves.join('')}L${endX} ${endY}`;
};
