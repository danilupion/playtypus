/** A card's place as people say it, the same on every screen: its column's letter and its row's number. */
export const placeName = (index: number, columns: number): string =>
  `${String.fromCodePoint(65 + (index % columns))}${Math.floor(index / columns) + 1}`;

const moves: Readonly<Record<string, readonly [columns: number, rows: number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Where a key takes you on a board. Null if it isn't one that moves, or there's nothing further that way. */
export const step = (
  key: string,
  from: number,
  { rows, columns }: { rows: number; columns: number },
): number | null => {
  const [column, row] = [from % columns, Math.floor(from / columns)];
  if (key === 'Home') {
    return row * columns;
  }
  if (key === 'End') {
    return row * columns + columns - 1;
  }
  const move = moves[key];
  if (!move) {
    return null;
  }
  const [x, y] = [column + move[0], row + move[1]];
  return x < 0 || x >= columns || y < 0 || y >= rows ? null : y * columns + x;
};
