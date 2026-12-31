import type { Random } from '@playtypus/engine/random';

import { z } from 'zod';

const place = z.number().int().min(0);

/** What a living board does by itself, between one turn and the next. */
export const movement = z.discriminatedUnion('kind', [
  /** Two cards that are face down change places. */
  z.object({ kind: z.literal('swap'), cards: z.tuple([place, place]) }),
  /** A whole row, found cards and all, goes one place to the right or to the left. The one at the end goes round. */
  z.object({ kind: z.literal('shift'), row: place, by: z.union([z.literal(1), z.literal(-1)]) }),
]);
export type Movement = z.infer<typeof movement>;

export const movements = ['swap', 'shift', 'both'] as const;

/** Where each card that moves goes, by where it is. */
export const pathsOf = (move: Movement, columns: number): ReadonlyMap<number, number> => {
  if (move.kind === 'swap') {
    const [one, other] = move.cards;
    return new Map([
      [one, other],
      [other, one],
    ]);
  }
  const first = move.row * columns;
  return new Map(
    Array.from({ length: columns }, (_, column) => [
      first + column,
      first + ((column + move.by + columns) % columns),
    ]),
  );
};

export const afterMoving = <Card>(
  cards: readonly Card[],
  move: Movement,
  columns: number,
): Card[] => {
  const after = [...cards];
  for (const [from, to] of pathsOf(move, columns)) {
    after[to] = cards[from] as Card;
  }
  return after;
};

/** What moves this time. Drawn from which places are face down, which everybody sees, and not from what's in them. */
export const drawMovement = (
  how: (typeof movements)[number],
  down: readonly number[],
  columns: number,
  random: Random,
): Movement => {
  if ((how === 'both' ? random.pick(['swap', 'shift']) : how) === 'swap') {
    const [one = 0, other = 0] = random.shuffle(down);
    return { kind: 'swap', cards: [one, other] };
  }
  const rows = [...new Set(down.map((index) => Math.floor(index / columns)))];
  return { kind: 'shift', row: random.pick(rows), by: random.pick([1, -1] as const) };
};
