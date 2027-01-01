// What a chat or a social network shows of a link to here, 1200 × 630: one picture for the site, which has nothing of any
// game so that it never gets old, and one for each game, for the links to a room where it's being played.
// They have no words but a name, so they do in any language, and the platypus is in the middle for whoever cuts a square.
import { picturesOn } from '@playtypus/games/zas/config';
import { clues } from '@playtypus/pictures/clues';
import { decks } from '@playtypus/pictures/decks';
import { signs } from '@playtypus/pictures/signs';
import { openSync } from 'fontkit';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { shapes } from '../src/themes/album/shapes.ts';
import { disguise, mug, question, sitter, svg } from './art.js';

const INK = '#1a1040';

const letters = openSync(
  fileURLToPath(
    import.meta.resolve('@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2'),
  ),
).getVariation({ wght: 900 });

/** A name in the album's letters, as an outline, so that whoever draws it needn't have them. As big as fits on top. */
const title = (name) => {
  const { glyphs } = letters.layout(name);
  const tight = -0.03 * letters.unitsPerEm;
  let across = 0;
  const outline = glyphs.map((glyph) => {
    const at = across;
    across += glyph.advanceWidth + tight;
    return `<path d="${glyph.path.toSVG()}" transform="translate(${Math.round(at)} 0)"/>`;
  });
  const scale = Math.min(1000 / across, 0.19);
  return (
    `<g transform="translate(${600 - (across * scale) / 2} 178) scale(${scale} ${-scale})" fill="${INK}">` +
    `${outline.join('')}</g>`
  );
};

/** A picture of a sprite by itself. 32 × 32. */
const pictureIn = async (sprite, place) => {
  const all = await readFile(
    new URL(import.meta.resolve(`@playtypus/pictures/sprites/${sprite}.svg`)),
    'utf8',
  );
  const [, ...pictures] = all.replace('</svg>\n', '').split(/(?=<svg x=)/);
  return pictures[place].replace(/ x="\d+"/, ' viewBox="0 0 32 32"');
};
const sign = async (id) =>
  pictureIn(
    'signs',
    signs.findIndex((each) => each.id === id),
  );
const clue = async (id) =>
  pictureIn(
    'clues',
    clues.findIndex((each) => each.id === id),
  );
const animal = async (id) =>
  pictureIn(
    'animals',
    decks.animals.pictures.findIndex((each) => each.id === id),
  );

const rays = Array.from({ length: 12 }, (_, index) => {
  const at = (angle) => `${Math.round(200 * Math.cos(angle))} ${Math.round(200 * Math.sin(angle))}`;
  const from = (index * Math.PI) / 6;
  return `M0 0L${at(from)}L${at(from + Math.PI / 12)}Z`;
}).join('');

/** A card of the album, 168 × 208 around its centre. */
const card = (inside) =>
  `<rect x="-84" y="-104" width="168" height="208" rx="28" fill="${INK}" opacity=".22" transform="translate(0 7)"/>` +
  `<rect x="-84" y="-104" width="168" height="208" rx="28" fill="#fff"/>${inside}`;
const up = (picture, colour) =>
  card(
    `<g clip-path="url(#card)"><path d="M-75-95h150v190h-150Z" fill="${colour}"/><path d="${rays}" fill="#fff" ` +
      `opacity=".38"/></g><g transform="translate(-60 -60) scale(3.75)">${picture}</g>`,
  );
const down = card(
  `<rect x="-75" y="-95" width="150" height="190" rx="20" fill="#5b3df0"/>` +
    `<g transform="translate(-64 -47) scale(.64)">${mug({ fur: 'none' })}</g>`,
);

/** One of Zas's, with four pictures. Between any two there's one that's the same: these are its own cards. */
const four = async (id) => {
  const names = ['fox', 'octopus', 'koala', 'crab', 'penguin', 'frog', 'whale', 'lion', 'parrot'];
  const all = [...names, 'panda', 'turtle', 'honeybee', 'flamingo'];
  const pictures = await Promise.all(picturesOn(4, id).map((each) => animal(all[each])));
  const at = ['-64 -82) rotate(-12 32 32', '4 -70) rotate(14 28 28', '-60 14) rotate(9 28 28'];
  const spots = [...at, '4 8) rotate(-10 32 32'];
  return card(
    pictures
      .map(
        (each, index) =>
          `<g transform="translate(${spots[index]}) scale(${index % 3 === 0 ? 2 : 1.75})">${each}</g>`,
      )
      .join(''),
  );
};

/** A player's sticker, 190 × 190 around its centre. The number is its avatar's. */
const player = (avatar, colour) => {
  const { path, face } = shapes[avatar - 1];
  const [x, y, size] = face;
  return (
    `<g transform="scale(1.9) translate(-50 -50)" stroke-linejoin="round"><path d="${path}" fill="${INK}" ` +
    `stroke="${INK}" stroke-width="20" opacity=".22" transform="translate(0 4)"/><path d="${path}" fill="#fff" ` +
    `stroke="#fff" stroke-width="20"/><path d="${path}" fill="${colour}" stroke="${colour}" stroke-width="3"/>` +
    `<g transform="translate(${x} ${y}) scale(${size})" fill="${INK}"><ellipse cx="-9" cy="-4" rx="4.5" ry="6.5"/>` +
    `<ellipse cx="9" cy="-4" rx="4.5" ry="6.5"/><path d="M-9 8c4 7 14 7 18 0" fill="none" stroke="${INK}" ` +
    `stroke-width="4" stroke-linecap="round"/></g></g>`
  );
};

/** In the platypus's hand: a phone, which is what every game here is played with. */
const phone =
  `<rect x="24" y="140" width="50" height="86" rx="11" fill="${INK}"/><rect x="29" y="147" width="40" height="70" ` +
  `rx="5" fill="#ffd21f"/><circle cx="49" cy="221.500" r="2" fill="#fff"/>` +
  `<path d="M49 170c5-9 17-5 15 5-1 8-10 13-15 18-5-5-14-10-15-18-2-10 10-14 15-5Z" fill="#ff3d7f"/>`;
/** Or a magnifying glass. */
const lens =
  `<path d="M52 160l3 26" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><circle cx="58" cy="208" r="25" ` +
  `fill="#d9f2ff" stroke="${INK}" stroke-width="7"/><path d="M45 202q5-11 16-12" stroke="#fff" stroke-width="6" ` +
  `stroke-linecap="round" fill="none"/>`;
/** Or a card with a picture. */
const cardWith = (picture) =>
  `<rect x="24" y="150" width="50" height="66" rx="9" fill="#fff" stroke="${INK}" stroke-width="4"/>` +
  `<g transform="translate(33 167)">${picture}</g>`;

/** Four things at the sides of the platypus, and its name on top. */
const picture = ({ name, colours: [back, dots], held, worn = '', sides }) => {
  const at = [
    '152 448) rotate(-13',
    '328 408) rotate(6',
    '872 408) rotate(-6',
    '1048 448) rotate(13',
  ];
  return svg(
    1200,
    630,
    `<defs><clipPath id="card"><rect x="-75" y="-95" width="150" height="190" rx="20"/></clipPath><pattern id="dots" ` +
      `width="40" height="40" patternUnits="userSpaceOnUse"><circle cx="20" cy="20" r="8.5" fill="${dots}"/></pattern>` +
      `</defs><path d="M0 0h1200v630H0Z" fill="${back}"/><path d="M0 0h1200v630H0Z" fill="url(#dots)"/>` +
      `<path d="M0 630V550a56 56 0 0 1 56-56h1088a56 56 0 0 1 56 56v80Z" fill="#fff"/>${title(name)}` +
      sides.map((side, index) => `<g transform="translate(${at[index]})">${side}</g>`).join('') +
      `<g transform="translate(415 226) scale(1.5)">${sitter(held && { held })}${worn}</g>`,
  );
};

/** Each game's, by its id. A game without one here has no picture for its links, and the tests say so. */
const games = {
  mnemo: async () => ({
    name: 'Mnemo',
    colours: ['#ffd21f', '#ffe066'],
    sides: [
      up(await animal('fox'), '#ff9bdc'),
      down,
      up(await animal('octopus'), '#5ee0d0'),
      up(await animal('fox'), '#ff9bdc'),
    ],
  }),
  knockout: async () => ({
    name: 'Knockout',
    colours: ['#6cbcff', '#8fccff'],
    held: cardWith(await sign('scissors')),
    sides: [
      up(await sign('rock'), '#ff7a66'),
      up(await sign('paper'), '#c9f23a'),
      up(await sign('scissors'), '#ff9bdc'),
      up(await sign('spock'), '#c5b0ff'),
    ],
  }),
  zas: async () => ({
    name: 'Zas',
    colours: ['#c9f23a', '#d8f76b'],
    held: lens,
    sides: await Promise.all([0, 12, 3, 9].map(four)),
  }),
  incognito: async () => ({
    name: 'Incognito',
    colours: ['#c5b0ff', '#d3c3ff'],
    held: question,
    worn: disguise,
    sides: [
      up(await clue('snowflake'), '#6cbcff'),
      up(await clue('feather'), '#ffd21f'),
      up(await clue('top-hat'), '#ff9bdc'),
      down,
    ],
  }),
};

const site = {
  name: 'Playtypus',
  colours: ['#ffa9d3', '#ff93c6'],
  held: phone,
  sides: [player(1, '#ffd21f'), player(3, '#6cbcff'), player(2, '#ff7a66'), player(10, '#74dc7f')],
};

/** Every picture, with the name of its file. */
export const linkPictures = async () => [
  ['shared.png', picture(site)],
  ...(await Promise.all(
    Object.entries(games).map(async ([id, draw]) => [`shared-${id}.png`, picture(await draw())]),
  )),
];
