import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { clues } from './clues.js';
import { creditOf, deckIds, decks, deckWith } from './decks.js';

it('A picture says which deck it is from', () => {
  const all = Object.values(decks).flatMap(({ pictures }) => pictures.map(({ id }) => id));
  expect(new Set(all).size).toBe(all.length);
  expect(deckWith('pizza')?.id).toBe('food');
  expect(deckWith('nothing')).toBeNull();
});

it('No two clues are the same, nor are called the same', () => {
  for (const values of [
    clues.map(({ id }) => id),
    clues.map(({ name }) => name.en),
    clues.map(({ name }) => name.es),
  ]) {
    expect(new Set(values).size).toBe(values.length);
  }
});

describe.each(deckIds)('The deck %s', (id) => {
  const deck = decks[id];

  it('has no picture twice, nor two with the same name', () => {
    for (const values of [
      deck.pictures.map((picture) => picture.id),
      deck.pictures.map((picture) => picture.name.en),
      deck.pictures.map((picture) => picture.name.es),
    ]) {
      expect(new Set(values).size).toBe(values.length);
    }
  });

  it('fills the largest board in pairs, unless it is the cruel one', () => {
    expect(deck.pictures.length).toBeGreaterThanOrEqual(id === 'clocks' ? 24 : 30);
  });

  it('says whose its pictures are, and carries their licence', () => {
    const { authors, licence } = creditOf(id);
    expect(existsSync(new URL(`../licences/${licence.file}`, import.meta.url))).toBe(true);
    if (authors) {
      expect(deck.pictures.filter((picture) => !authors[picture.id])).toEqual([]);
    }
  });
});
