import type { DoodleMove, Stroke } from '@playtypus/games/doodle/doodle';

import { ink, withInk } from '@playtypus/games/doodle/doodle';

type Said = Extract<DoodleMove, { kind: 'erase' | 'ink' }>;

/** How many of the numbers are the same from the start: always whole points. */
const alike = (one: readonly number[], other: readonly number[]): number => {
  const differs = one.findIndex((value, index) => value !== other[index]);
  const count = differs < 0 ? Math.min(one.length, other.length) : differs;
  return count - (count % 2);
};

/** The next thing to say so that the server has the same drawing; null if it has. */
export const nextToSend = (theirs: readonly Stroke[], mine: readonly Stroke[]): Said | null => {
  const index = mine.findIndex((stroke, place) => {
    const other = theirs[place];
    return (
      other?.id !== stroke.id ||
      other.points.length !== stroke.points.length ||
      alike(other.points, stroke.points) < stroke.points.length
    );
  });
  const stroke = mine[index];
  if (!stroke) {
    return theirs.length > mine.length ? { kind: 'erase', keep: mine.length } : null;
  }
  const other = theirs[index];
  const from = other ? alike(other.points, stroke.points) : 0;
  const points = stroke.points.slice(from, from + ink.inAMessage);
  // Only the last can go on. What comes after it there, or isn't here any more, goes first.
  if (other && (other.id !== stroke.id || index < theirs.length - 1 || points.length === 0)) {
    return { kind: 'erase', keep: index };
  }
  const { id, colour, thick } = stroke;
  return { kind: 'ink', stroke: id, colour, thick, from, points };
};

/** What the server has once it has heard it. */
export const afterSending = (theirs: readonly Stroke[], said: Said): readonly Stroke[] =>
  said.kind === 'erase' ? theirs.slice(0, said.keep) : (withInk(theirs, said) ?? theirs);

/**
 * Until the next time there's something to say, in milliseconds. Everyone is sent the whole drawing each time: the more
 * there is in it, the less often, so that a busy one weighs about as much each second as a simple one.
 */
export const pauseWith = (strokes: readonly Stroke[]): number =>
  180 + strokes.reduce((sum, { points }) => sum + points.length, 0) / 15;
