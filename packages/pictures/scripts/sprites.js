// Turns each deck into one image, its pictures side by side in the deck's order: dist/sprites/<deck>.svg.
// The whole deck is one download, so nothing asked for later says which card is which (ADR-0006).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { decks } from '../dist/decks.js';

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
for (const deck of Object.values(decks)) {
  const set = JSON.parse(
    readFileSync(require.resolve(`@iconify-json/${sets[deck.source]}/icons.json`), 'utf8'),
  );
  const size = set.height ?? 16;
  const pictures = deck.pictures.map(({ id }, place) => {
    const icon = set.icons[id];
    if (!icon || (icon.width ?? set.width ?? 16) !== size || (icon.height ?? size) !== size) {
      throw new Error(`${deck.id}: ${id} isn't in ${deck.source}, or isn't a square of ${size}`);
    }
    return `<svg x="${place * size}" width="${size}" height="${size}">${unique(icon.body, place)}</svg>`;
  });
  const width = deck.pictures.length * size;
  writeFileSync(
    new URL(`${deck.id}.svg`, out),
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
      `viewBox="0 0 ${width} ${size}" width="${width}" height="${size}">${pictures.join('')}</svg>\n`,
  );
}
