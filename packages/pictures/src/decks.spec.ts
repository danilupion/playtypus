import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { creditOf, deckIds, decks } from './decks.js';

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
