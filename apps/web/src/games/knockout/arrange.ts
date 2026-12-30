/** How many go across: on a board that's taller than wide, and on one that's wider than tall. */
interface Across {
  readonly tall: number;
  readonly wide: number;
}

/** A table everybody's at. */
export const aroundOne = (players: number): Across => ({
  tall: players <= 1 ? 1 : players <= 4 ? 2 : players <= 9 ? 3 : 4,
  wide: players <= 4 ? Math.max(1, players) : players <= 8 ? 4 : players <= 10 ? 5 : 6,
});

/** Tables of two. */
export const inPairs = (tables: number): Across => ({
  tall: tables <= 4 ? 1 : 2,
  wide: tables <= 1 ? 1 : tables <= 4 ? 2 : 4,
});

/** The same for the styles, which know the board's shape. */
export const arranged = (count: number, { tall, wide }: Across): Record<`--${string}`, number> => ({
  '--tall': tall,
  '--tall-rows': Math.ceil(count / tall),
  '--wide': wide,
  '--wide-rows': Math.ceil(count / wide),
});
