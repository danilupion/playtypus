// Our own drawings, made into the files the app serves: `pnpm --filter @playtypus/web draw`. What it writes is kept in
// the repository, so it's run only when a drawing changes.
import { decks } from '@playtypus/pictures/decks';
import { signs } from '@playtypus/pictures/signs';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const out = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

const foot = (x, y, r, s, fill, line) =>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M-9-4C-12 8-18 18-20 26c3 5 9 4 11 0 2 7 9 9 13 3 4 5 11 3 12-3C15 16 11 6 8-4Z" fill="${fill}"/><path d="M-3 6-8 24M2 6l2 20" stroke="${line}" stroke-width="2.600" stroke-linecap="round" fill="none"/></g>`;

/** Seen from above, swimming to the right. 300 × 200. */
const swimmer = (c = {}) => {
  const {
    fur = '#7a3b2e',
    dark = '#5c2820',
    light = '#9a5240',
    bill = '#2b3a67',
    billLight = '#4a5c94',
    strap = '#ffd23f',
    web = '#2b3a67',
    webLine = '#5a6ca6',
  } = c;
  return `<g>
<clipPath id="tail"><path d="M88 100C70 84 42 70 22 74 4 78-2 90-2 100s6 22 24 26c20 4 48-10 66-26Z"/></clipPath>
<path d="M88 100C70 84 42 70 22 74 4 78-2 90-2 100s6 22 24 26c20 4 48-10 66-26Z" fill="${dark}"/>
<g clip-path="url(#tail)" stroke="${light}" stroke-width="3.500" fill="none"><path d="M-14 84 40 138M6 76l54 54M28 70l54 54M-14 116 40 62M6 124l54-54M28 130l54-54"/></g>
${foot(104, 62, 160, 1.05, web, webLine)}${foot(104, 138, 20, 1.05, web, webLine)}${foot(176, 58, 196, 1.3, web, webLine)}${foot(176, 142, -16, 1.3, web, webLine)}
<path d="M70 100C74 68 104 54 140 56c34 2 58 14 70 26 8 8 8 28 0 36-12 12-36 24-70 26-36 2-66-12-70-44Z" fill="${fur}"/>
<path d="M92 98c4-20 26-28 50-26 20 2 34 6 44 12-22-2-70-6-94 14Z" fill="${light}"/>
<path d="M206 78c10-2 18-12 34-16 26-6 50 8 50 38s-24 44-50 38c-16-4-24-14-34-16-6-8-6-36 0-44Z" fill="${bill}"/>
<path d="M222 82c12-10 40-14 52 4-16-6-34-6-52-4Z" fill="${billLight}"/>
<circle cx="262" cy="91" r="3.600" fill="#0f1836"/><circle cx="262" cy="109" r="3.600" fill="#0f1836"/>
<path d="M176 60c8 24 8 56 0 80" stroke="${strap}" stroke-width="8" fill="none"/>
<path d="M190 96h8v8h-8z" fill="${strap}"/>
<g><circle cx="194" cy="82" r="15" fill="${strap}"/><circle cx="194" cy="118" r="15" fill="${strap}"/><circle cx="194" cy="82" r="10" fill="#fff"/><circle cx="194" cy="118" r="10" fill="#fff"/><circle cx="197" cy="83" r="6" fill="#141b33"/><circle cx="197" cy="117" r="6" fill="#141b33"/><circle cx="199" cy="80.500" r="2" fill="#fff"/><circle cx="199" cy="114.500" r="2" fill="#fff"/></g></g>`;
};

/** Facing us, sitting, with a card in its hand. 240 × 260. */
const sitter = (c = {}) => {
  const {
    fur = '#5b3df0',
    dark = '#3f22c4',
    belly = '#a996ff',
    bill = '#ffb300',
    billDark = '#e07f00',
    ink = '#1a1040',
    card = '#fff',
    suit = '#ff3d7f',
  } = c;
  return `<g>
<clipPath id="t2"><path d="M166 222c4-44 22-104 54-104 34 0 34 66 10 96-16 20-46 26-64 8Z"/></clipPath>
<path d="M166 222c4-44 22-104 54-104 34 0 34 66 10 96-16 20-46 26-64 8Z" fill="${dark}"/>
<g clip-path="url(#t2)" stroke="${fur}" stroke-width="5" fill="none"><path d="M160 176l70 70M168 148l80 80M190 134l70 70M206 110l60 60M262 130l-90 90M240 112l-76 76M268 164l-70 70"/></g>
<path d="M120 14c44 0 66 34 70 84 3 40 14 60 10 94-4 36-34 52-80 52s-76-16-80-52c-4-34 7-54 10-94 4-50 26-84 70-84Z" fill="${fur}"/>
<path d="M120 142c34 0 50 22 50 52s-20 42-50 42-50-12-50-42 16-52 50-52Z" fill="${belly}"/>
<path d="M44 238c-6-14 8-24 26-22 20 2 34 12 34 24 0 8-8 10-14 6-4 8-16 8-20 1-6 6-22 4-26-9Z" fill="${bill}"/><path d="M196 238c6-14-8-24-26-22-20 2-34 12-34 24 0 8 8 10 14 6 4 8 16 8 20 1 6 6 22 4 26-9Z" fill="${bill}"/>
<path d="M62 230l6 14M84 230l4 12M178 230l-6 14M156 230l-4 12" stroke="${billDark}" stroke-width="4" stroke-linecap="round"/>
<ellipse cx="97" cy="58" rx="15" ry="18" fill="#fff"/><ellipse cx="143" cy="58" rx="15" ry="18" fill="#fff"/>
<ellipse cx="101" cy="61" rx="8.500" ry="11" fill="${ink}"/><ellipse cx="139" cy="61" rx="8.500" ry="11" fill="${ink}"/><circle cx="104" cy="56" r="3.500" fill="#fff"/><circle cx="142" cy="56" r="3.500" fill="#fff"/>
<path d="M120 74c20 0 26 8 48 12 28 5 42 12 40 26-3 20-42 32-88 32s-85-12-88-32c-2-14 12-21 40-26 22-4 28-12 48-12Z" fill="${bill}"/>
<path d="M33 116c14 16 48 22 87 22s73-6 87-22c-2 20-40 34-87 34s-85-14-87-34Z" fill="${billDark}"/>
<ellipse cx="108" cy="92" rx="4" ry="3" fill="${billDark}"/><ellipse cx="132" cy="92" rx="4" ry="3" fill="${billDark}"/>
<g transform="rotate(-14 58 178)"><rect x="24" y="150" width="50" height="66" rx="9" fill="${card}" stroke="${ink}" stroke-width="4"/><path d="M49 170c5-9 17-5 15 5-1 8-10 13-15 18-5-5-14-10-15-18-2-10 10-14 15-5Z" fill="${suit}"/></g>
<path d="M54 146c-14 8-22 20-20 34" stroke="${dark}" stroke-width="19" stroke-linecap="round" fill="none"/>
<path d="M190 148c12 14 8 34-10 40" stroke="${dark}" stroke-width="17" stroke-linecap="round" fill="none"/></g>`;
};

/** Its face alone: the back of the album's cards, and the icon. 200 × 150. */
const mug = (c = {}) => {
  const { fur = '#5b3df0', bill = '#ffb300', billDark = '#e07f00', ink = '#1a1040' } = c;
  return `<path d="M100 8c42 0 62 34 62 78v44H38V86c0-44 20-78 62-78Z" fill="${fur}"/><ellipse cx="78" cy="52" rx="15" ry="18" fill="#fff"/><ellipse cx="122" cy="52" rx="15" ry="18" fill="#fff"/><ellipse cx="81" cy="55" rx="8.500" ry="11" fill="${ink}"/><ellipse cx="119" cy="55" rx="8.500" ry="11" fill="${ink}"/><path d="M100 68c20 0 26 8 48 12 28 5 42 12 40 26-3 20-42 32-88 32s-85-12-88-32c-2-14 12-21 40-26 22-4 28-12 48-12Z" fill="${bill}"/><path d="M13 110c14 16 48 22 87 22s73-6 87-22c-2 20-40 34-87 34s-85-14-87-34Z" fill="${billDark}"/><ellipse cx="88" cy="86" rx="4" ry="3" fill="${billDark}"/><ellipse cx="112" cy="86" rx="4" ry="3" fill="${billDark}"/>`;
};

const svg = (width, height, body, pad = 0) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${width + 2 * pad} ${height + 2 * pad}" ` +
  `width="${width + 2 * pad}" height="${height + 2 * pad}">${body}</svg>`;

/** With the white edge of a sticker. */
const sticker = (width, height, body, edge) =>
  svg(
    width,
    height,
    `<filter id="edge" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" ` +
      `radius="${edge}" result="wide"/><feGaussianBlur in="wide" stdDeviation="1.2" result="soft"/><feComponentTransfer ` +
      `in="soft" result="crisp"><feFuncA type="linear" slope="6" intercept="-2.5"/></feComponentTransfer><feFlood ` +
      `flood-color="#fff"/><feComposite in2="crisp" operator="in" result="white"/><feMerge><feMergeNode in="white"/>` +
      `<feMergeNode in="SourceGraphic"/></feMerge></filter><g filter="url(#edge)">${body}</g>`,
    edge + 4,
  );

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

/** The name in the album's letters, as an outline, so that whoever draws this needn't have them. Its size is 200. */
const name =
  'M99 -150Q120 -150 134 -143Q149 -137 156 -124Q164 -112 164 -95Q164 -79 156 -66Q149 -54 134 -48Q120 -41 99 -41H36V-81H96Q104 -81 108 -85Q112 -89 112 -95Q112 -102 108 -106Q104 -110 96 -110H40L64 -133V0H12V-150ZM171 -154H222V0H171ZM336 0 331 -41 336 -57 331 -74 336 -115H389L381 -58L389 0ZM347 -57Q345 -39 337 -25Q329 -12 316 -4Q304 4 287 4Q271 4 258 -4Q245 -12 238 -25Q231 -39 231 -57Q231 -76 238 -90Q245 -103 258 -111Q271 -119 287 -119Q304 -119 316 -111Q329 -104 337 -90Q345 -76 347 -57ZM282 -57Q282 -51 285 -46Q288 -41 292 -38Q297 -35 304 -35Q310 -35 317 -38Q323 -41 328 -46Q332 -51 334 -57Q332 -64 328 -69Q323 -74 317 -77Q310 -80 304 -80Q297 -80 292 -77Q288 -74 285 -69Q282 -64 282 -57ZM444 37Q429 37 418 33Q408 30 397 22V-12Q407 -6 416 -3Q426 0 436 0Q445 0 451 -3Q457 -7 461 -17L500 -115H554L502 -2Q495 13 486 21Q476 30 465 33Q455 37 444 37ZM437 -15 391 -115H447L486 -15ZM549 -78V-100L571 -111L593 -146H622V-115H667V-78H622V-54Q622 -43 626 -39Q630 -34 643 -34Q651 -34 658 -36Q664 -37 669 -38V-1Q662 1 652 2Q642 4 632 4Q611 4 598 -2Q584 -9 578 -20Q571 -32 571 -48V-78ZM722 37Q708 37 697 33Q686 30 675 22V-12Q686 -6 695 -3Q704 0 715 0Q723 0 730 -3Q736 -7 740 -17L779 -115H833L780 -2Q774 13 764 21Q755 30 744 33Q733 37 722 37ZM716 -15 670 -115H726L764 -15ZM836 -115H886V-87L884 -81V-43L886 -32V33H836ZM871 -57Q873 -76 881 -90Q889 -104 902 -111Q915 -119 931 -119Q948 -119 961 -111Q973 -103 980 -90Q987 -76 987 -57Q987 -39 980 -25Q973 -12 961 -4Q948 4 931 4Q915 4 902 -4Q889 -12 881 -25Q874 -39 871 -57ZM936 -57Q936 -64 934 -69Q931 -74 926 -77Q921 -80 915 -80Q908 -80 902 -77Q896 -74 891 -69Q886 -64 884 -57Q886 -51 891 -46Q896 -41 902 -38Q908 -35 915 -35Q921 -35 926 -38Q931 -41 934 -46Q936 -51 936 -57ZM1047 3Q1030 3 1019 -3Q1007 -10 1001 -22Q995 -34 995 -50V-115H1046V-57Q1046 -48 1051 -43Q1056 -38 1065 -38Q1072 -38 1076 -40Q1081 -43 1083 -48Q1085 -53 1085 -60L1100 -53Q1098 -34 1090 -22Q1082 -9 1071 -3Q1060 3 1047 3ZM1093 0 1085 -49V-115H1136V-41L1144 0ZM1294 -39Q1294 -25 1285 -15Q1276 -6 1260 -1Q1244 4 1222 4Q1200 4 1183 -2Q1166 -7 1157 -16Q1147 -26 1146 -39H1198Q1199 -35 1203 -33Q1206 -31 1212 -30Q1217 -28 1225 -28Q1235 -28 1240 -30Q1245 -31 1245 -34Q1245 -37 1241 -38Q1236 -39 1227 -40L1208 -41Q1186 -43 1174 -47Q1161 -52 1155 -59Q1149 -67 1149 -78Q1149 -92 1158 -101Q1167 -110 1182 -114Q1198 -119 1219 -119Q1239 -119 1255 -114Q1271 -108 1280 -99Q1290 -90 1292 -78H1240Q1239 -81 1236 -84Q1233 -86 1228 -87Q1223 -89 1217 -89Q1207 -89 1203 -87Q1199 -86 1199 -83Q1199 -80 1202 -79Q1204 -78 1212 -77L1237 -76Q1259 -74 1271 -70Q1284 -65 1289 -58Q1294 -50 1294 -39Z';

/** A picture of a sprite by itself. 32 × 32. */
const pictureIn = async (sprite, place) => {
  const all = await readFile(
    new URL(import.meta.resolve(`@playtypus/pictures/sprites/${sprite}.svg`)),
    'utf8',
  );
  const [, ...pictures] = all.replace('</svg>\n', '').split(/(?=<svg x=)/);
  return pictures[place].replace(/ x="\d+"/, ' viewBox="0 0 32 32"');
};

/** A found card of the album, with its rays. 150 × 190, around its centre. */
const found = (picture, colour, x, y, turn) => {
  const rays = Array.from({ length: 12 }, (_, index) => {
    const at = (angle) =>
      `${Math.round(200 * Math.cos(angle))} ${Math.round(200 * Math.sin(angle))}`;
    const from = (index * Math.PI) / 6;
    return `M0 0L${at(from)}L${at(from + Math.PI / 12)}Z`;
  }).join('');
  return (
    `<g transform="translate(${x} ${y}) rotate(${turn})"><rect x="-84" y="-104" width="168" height="208" rx="28" ` +
    `fill="#1a1040" opacity=".22" transform="translate(0 7)"/><rect x="-84" y="-104" width="168" height="208" ` +
    `rx="28" fill="#fff"/><g clip-path="url(#card)"><path d="M-75-95h150v190h-150Z" fill="${colour}"/>` +
    `<path d="${rays}" fill="#fff" opacity=".38"/></g><g transform="translate(-60 -60) scale(3.75)">${picture}</g></g>`
  );
};

/**
 * What a chat or a social network shows of a link to here: 1200 × 630. It has no words but the name, so it does in any
 * language, and the platypus is in the middle for whoever cuts a square.
 */
const shared = async () => {
  const fox = await pictureIn(
    'animals',
    decks.animals.pictures.findIndex(({ id }) => id === 'fox'),
  );
  const [rock, scissors] = await Promise.all(
    ['rock', 'scissors'].map(async (hand) =>
      pictureIn(
        'signs',
        signs.findIndex(({ id }) => id === hand),
      ),
    ),
  );
  return svg(
    1200,
    630,
    `<defs><clipPath id="card"><rect x="-75" y="-95" width="150" height="190" rx="20"/></clipPath><pattern id="dots" ` +
      `width="40" height="40" patternUnits="userSpaceOnUse"><circle cx="20" cy="20" r="8.5" fill="#ff93c6"/></pattern>` +
      `</defs><path d="M0 0h1200v630H0Z" fill="#ffa9d3"/><path d="M0 0h1200v630H0Z" fill="url(#dots)"/>` +
      `<path d="M0 630V550a56 56 0 0 1 56-56h1088a56 56 0 0 1 56 56v80Z" fill="#fff"/>` +
      `<path d="${name}" fill="#1a1040" transform="translate(91 176) scale(.78)"/>` +
      found(rock, '#ff7a66', 152, 448, -13) +
      found(fox, '#ffd21f', 322, 410, 6) +
      found(fox, '#ffd21f', 878, 410, -6) +
      found(scissors, '#6cbcff', 1048, 448, 13) +
      `<g transform="translate(415 226) scale(1.5)">${sitter()}</g>`,
  );
};

const link = await shared();
await Promise.all([
  writeFile(out('public/themes/album/back.svg'), svg(200, 150, back)),
  writeFile(out('public/themes/pool/back.svg'), svg(120, 120, buoy)),
  writeFile(out('public/themes/pool/platypus.svg'), svg(300, 200, swimmer(), 4)),
  writeFile(out('src/app/icon.svg'), icon(112, 2.1)),
  sharp(Buffer.from(sticker(240, 260, sitter(), 7)), { density: 200 })
    .resize(560)
    .webp({ quality: 88, effort: 6 })
    .toFile(out('public/themes/album/platypus.webp')),
  water(1920, 1080).webp({ quality: 62, effort: 6 }).toFile(out('public/themes/pool/water.webp')),
  // For whoever looks for it by its name, without reading the page: Plausible, for one.
  ico(icon(112, 2.1), [16, 32, 48], 'src/app/favicon.ico'),
  png(icon(0, 1.9), 180, 'src/app/apple-icon.png'),
  png(icon(112, 2.1), 192, 'public/icons/icon-192.png'),
  png(icon(112, 2.1), 512, 'public/icons/icon-512.png'),
  png(icon(0, 1.6), 512, 'public/icons/maskable-512.png'),
  sharp(Buffer.from(link))
    .png({ palette: true, quality: 95, compressionLevel: 9, effort: 10 })
    .toFile(out('public/icons/shared.png')),
]);
