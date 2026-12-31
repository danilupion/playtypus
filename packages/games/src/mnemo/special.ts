/**
 * The special cards: hidden on the board among the others, they do something when somebody turns them over, and then
 * stay there, used up. Nobody holds one.
 */
export const specials = ['bomb', 'joker', 'peek', 'steal', 'skip', 'shuffle'] as const;
export type Special = (typeof specials)[number];

/** How long a peek lasts, from when they begin to look. */
export const LOOK_MS = 3_000;

const MARK = 'special:';

/** Its face, which can't be mistaken for a picture's. */
export const faceOf = (special: Special): string => `${MARK}${special}`;

/** Which special card a face is; null if it's a picture, or can't be seen. */
export const specialOf = (face: string | null | undefined): Special | null =>
  face?.startsWith(MARK) ? (face.slice(MARK.length) as Special) : null;
