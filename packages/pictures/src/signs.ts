/** Pictures that no deck has: the quick reactions, Knockout's hands and Mnemo's special cards. All Fluent Emoji's. */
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
  bomb: 'bomb',
  joker: 'joker',
  peek: 'magnifying-glass-tilted-left',
  steal: 'magnet',
  skip: 'sleeping-face',
  shuffle: 'tornado',
} as const;

export type SignId = keyof typeof names;

/** In the order they have in the sprite, `sprites/signs.svg`; `picture` is its name in its source. */
export const signs = Object.entries(names).map(([id, picture]) => ({ id: id as SignId, picture }));
