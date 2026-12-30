import { expect, it } from 'vitest';

import { placeName, step } from './places';

const board = { rows: 6, columns: 5 };

it('A place is its column and its row', () => {
  expect([0, 4, 17, 29].map((index) => placeName(index, 5))).toEqual(['A1', 'E1', 'C4', 'E6']);
});

it('The keys go round the board without leaving it', () => {
  const from = 17;
  expect(
    ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].map((key) => step(key, from, board)),
  ).toEqual([16, 18, 12, 22]);
  expect([step('Home', from, board), step('End', from, board)]).toEqual([15, 19]);
  expect([
    step('ArrowLeft', 15, board),
    step('ArrowRight', 19, board),
    step('ArrowUp', 2, board),
    step('ArrowDown', 27, board),
    step('a', from, board),
  ]).toEqual([null, null, null, null, null]);
});
