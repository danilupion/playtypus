// Our own drawings, made into the files the app serves: `pnpm --filter @playtypus/web draw`. What it writes is kept in
// the repository, so it's run only when a drawing changes.
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

import { disguise, mug, question, sitter, sticker, submarine, svg, swimmer } from './art.js';
import { linkPictures } from './links.js';

const out = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

/** What the sun draws at the bottom of a pool: the borders between moving cells. The same seed, the same water. */
const water = (width, height) => {
  let seed = 11;
  const random = () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647;
  const cell = 150;
  const columns = Math.ceil(width / cell) + 4;
  const rows = Math.ceil(height / cell) + 4;
  const points = Array.from({ length: columns * rows }, (_, i) => [
    ((i % columns) - 2 + random()) * cell,
    (Math.floor(i / columns) - 2 + random()) * cell,
  ]);
  const pixels = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const u = x + 16 * Math.sin(y / 37) + 9 * Math.sin(x / 23 + y / 51);
      const v = (y + 16 * Math.sin(x / 41) + 8 * Math.sin(y / 19)) * 1.15;
      const column = Math.floor(u / cell) + 2;
      const row = Math.floor(v / cell) + 2;
      let nearest = 1e9;
      let second = 1e9;
      for (let r = Math.max(0, row - 2); r <= Math.min(rows - 1, row + 2); r += 1) {
        for (let c = Math.max(0, column - 2); c <= Math.min(columns - 1, column + 2); c += 1) {
          const [px, py] = points[r * columns + c];
          const distance = Math.hypot(px - u, py - v);
          if (distance < nearest) {
            second = nearest;
            nearest = distance;
          } else if (distance < second) {
            second = distance;
          }
        }
      }
      const edge = second - nearest;
      const thick = 5 + 5 * Math.sin(x / 90 + y / 70);
      const bright = Math.max(0, Math.min(1, (thick + 3 - edge) / 3));
      const halo = Math.max(0, Math.min(1, (34 - edge) / 34)) * 0.35;
      const light = Math.min(1, bright * 0.8 + halo * (1 - bright));
      const at = (y * width + x) * 3;
      pixels[at] = 38 + (196 - 38) * light;
      pixels[at + 1] = 190 + (246 - 190) * light;
      pixels[at + 2] = 208 + (244 - 208) * light;
    }
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } });
};

const back = mug({ fur: 'none' });
const buoy =
  '<circle cx="60" cy="60" r="38" fill="none" stroke="#fff" stroke-width="26"/><circle cx="60" cy="60" r="38" ' +
  'fill="none" stroke="#6fa8ee" stroke-width="26" stroke-dasharray="29.845 29.845" stroke-dashoffset="14.9"/>';

/** The face on the album's pink, with room around it for whatever cuts the corners. */
const icon = (corner, scale) =>
  svg(
    512,
    512,
    `<rect width="512" height="512" rx="${corner}" fill="#ffa9d3"/><g transform="translate(256 268) scale(${scale}) ` +
      `translate(-100 -73)">${mug()}</g>`,
  );
const png = async (source, size, path) =>
  sharp(Buffer.from(source), { density: 72 * Math.ceil(size / 256) })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(out(path));

/** An .ico is a list of pictures, each with 16 bytes that say its size and where it is. */
const ico = async (source, sizes, path) => {
  const pictures = await Promise.all(
    sizes.map((size) =>
      sharp(Buffer.from(source)).resize(size, size).png({ compressionLevel: 9 }).toBuffer(),
    ),
  );
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(sizes.length, 4);
  let offset = head.length;
  for (const [index, { length }] of pictures.entries()) {
    const entry = 6 + 16 * index;
    head.writeUInt8(sizes[index], entry);
    head.writeUInt8(sizes[index], entry + 1);
    head.writeUInt16LE(1, entry + 4);
    head.writeUInt16LE(32, entry + 6);
    head.writeUInt32LE(length, entry + 8);
    head.writeUInt32LE(offset, entry + 12);
    offset += length;
  }
  await writeFile(out(path), Buffer.concat([head, ...pictures]));
};

const links = await linkPictures();
await mkdir(out('public/games'), { recursive: true });
await Promise.all([
  writeFile(out('public/themes/album/back.svg'), svg(200, 150, back)),
  writeFile(out('public/themes/pool/back.svg'), svg(120, 120, buoy)),
  writeFile(out('public/themes/pool/platypus.svg'), svg(300, 200, swimmer(), 4)),
  writeFile(out('src/app/icon.svg'), icon(112, 2.1)),
  sharp(Buffer.from(sticker(240, 260, sitter(), 7)), { density: 200 })
    .resize(560)
    .webp({ quality: 88, effort: 6 })
    .toFile(out('public/themes/album/platypus.webp')),
  // Lower, for the hat to fit.
  sharp(
    Buffer.from(
      sticker(
        240,
        260,
        `<g transform="translate(0 16)">${sitter({ held: question })}${disguise}</g>`,
        7,
      ),
    ),
    { density: 200 },
  )
    .resize(560)
    .webp({ quality: 88, effort: 6 })
    .toFile(out('public/games/incognito.webp')),
  sharp(Buffer.from(sticker(340, 250, submarine(), 7)), { density: 200 })
    .resize(720)
    .webp({ quality: 88, effort: 6 })
    .toFile(out('public/games/submarine.webp')),
  water(1920, 1080).webp({ quality: 62, effort: 6 }).toFile(out('public/themes/pool/water.webp')),
  // For whoever looks for it by its name, without reading the page: Plausible, for one.
  ico(icon(112, 2.1), [16, 32, 48], 'src/app/favicon.ico'),
  png(icon(0, 1.9), 180, 'src/app/apple-icon.png'),
  png(icon(112, 2.1), 192, 'public/icons/icon-192.png'),
  png(icon(112, 2.1), 512, 'public/icons/icon-512.png'),
  png(icon(0, 1.6), 512, 'public/icons/maskable-512.png'),
  ...links.map(async ([file, picture]) =>
    sharp(Buffer.from(picture))
      .png({ palette: true, quality: 95, compressionLevel: 9, effort: 10 })
      .toFile(out(`public/icons/${file}`)),
  ),
]);
