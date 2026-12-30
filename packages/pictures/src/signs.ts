/** Pictures that aren't cards: the quick reactions, and the hands of Knockout. All of them Fluent Emoji's. */
const names = {
  laugh: 'face-with-tears-of-joy',
  wow: 'astonished-face',
  cry: 'loudly-crying-face',
  clap: 'clapping-hands',
  heart: 'red-heart',
  think: 'thinking-face',
  rock: 'raised-fist',
  paper: 'raised-hand',
  scissors: 'victory-hand',
  lizard: 'lizard',
  spock: 'vulcan-salute',
} as const;

export type SignId = keyof typeof names;

/** In the order they have in the sprite, `sprites/signs.svg`; `picture` is its name in its source. */
export const signs = Object.entries(names).map(([id, picture]) => ({ id: id as SignId, picture }));
