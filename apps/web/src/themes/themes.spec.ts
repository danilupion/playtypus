import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import type { Tokens } from './tokens';

import { shapes } from './album/shapes';
import { album } from './album/tokens';
import { contrast } from './colour';
import { pool } from './pool/tokens';

const themes: readonly (readonly [string, Tokens])[] = [
  ['album', album],
  ['pool', pool],
];

describe.each(themes)('The theme %s (ADR-0007 §4)', (_, { colors, marks }) => {
  it('has text that can be read wherever it goes', () => {
    for (const behind of [
      colors.backdrop,
      colors.pattern,
      colors.page,
      colors.soft,
      colors.accent,
    ]) {
      expect(contrast(colors.ink, behind)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(colors.onStrong, colors.strong)).toBeGreaterThanOrEqual(4.5);
  });

  it('has cards and controls that can be told from what is behind', () => {
    expect(contrast(colors.cardBack, colors.page)).toBeGreaterThanOrEqual(3);
    expect(contrast(colors.edge, colors.page)).toBeGreaterThanOrEqual(3);
    expect(contrast(colors.edge, colors.soft)).toBeGreaterThanOrEqual(3);
  });

  it('has a different mark for each of the sixteen', () => {
    expect(new Set(marks.map((mark) => JSON.stringify(mark))).size).toBe(16);
  });
});

it("The album's stickers are sixteen shapes, with an edge that shows on white and ink that shows on them", () => {
  expect(new Set(shapes.map(({ path }) => path)).size).toBe(16);
  for (const mark of album.marks) {
    expect(contrast(mark['--mark-line'] ?? '', '#ffffff')).toBeGreaterThanOrEqual(3);
    expect(contrast(mark['--mark'] ?? '', album.colors.ink)).toBeGreaterThanOrEqual(4.5);
  }
});

it('Screens and games never ask which theme it is (ADR-0007): they use its pieces', async () => {
  const source = fileURLToPath(new URL('..', import.meta.url));
  const files = (await readdir(source, { recursive: true })).filter(
    (file) => /\.tsx?$/.test(file) && !file.startsWith('themes/'),
  );
  expect(files.length).toBeGreaterThan(50);
  const asking = await Promise.all(
    files.map(async (file) => {
      const text = await readFile(join(source, file), 'utf8');
      return /['"`]pool['"`]|theme\s*[!=]==|switch \((?:\w+\.)?theme/.test(text) ? [file] : [];
    }),
  );
  expect(asking.flat()).toEqual([]);
});
