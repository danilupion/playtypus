// Turns each deck into one image, its pictures side by side in the deck's order: dist/sprites/<deck>.svg. The signs,
// and the clues, which aren't cards, go in one of their own each.
// The whole deck is one download, so nothing asked for later says which card is which (ADR-0006).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { clues } from '../dist/clues.js';
import { decks } from '../dist/decks.js';
import { signs } from '../dist/signs.js';

const require = createRequire(import.meta.url);
const sets = {
  'fluent-emoji': 'fluent-emoji-flat',
  'noto-emoji': 'noto',
  'game-icons': 'game-icons',
};
const out = new URL('../dist/sprites/', import.meta.url);

/** An id is unique in its own icon only: with its place in front, it's unique in the sprite. */
const unique = (body, place) =>
  body
    .replace(/\bid="([^"]+)"/g, `id="p${place}-$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#p${place}-$1)`)
    .replace(/href="#([^"]+)"/g, `href="#p${place}-$1"`);

mkdirSync(out, { recursive: true });
const draw = (name, source, ids) => {
  const set = JSON.parse(
    readFileSync(require.resolve(`@iconify-json/${sets[source]}/icons.json`), 'utf8'),
  );
  const size = set.height ?? 16;
  const pictures = ids.map((id, place) => {
    const icon = set.icons[id];
    if (!icon || (icon.width ?? set.width ?? 16) !== size || (icon.height ?? size) !== size) {
      throw new Error(`${name}: ${id} isn't in ${source}, or isn't a square of ${size}`);
    }
    return `<svg x="${place * size}" width="${size}" height="${size}">${unique(icon.body, place)}</svg>`;
  });
  const width = ids.length * size;
  writeFileSync(
    new URL(`${name}.svg`, out),
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
      `viewBox="0 0 ${width} ${size}" width="${width}" height="${size}">${pictures.join('')}</svg>\n`,
  );
};

for (const deck of Object.values(decks)) {
  draw(
    deck.id,
    deck.source,
    deck.pictures.map((picture) => picture.id),
  );
}
draw(
  'signs',
  'fluent-emoji',
  signs.map((sign) => sign.picture),
);
draw(
  'clues',
  'fluent-emoji',
  clues.map((clue) => clue.id),
);
