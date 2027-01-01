import { clues } from '@playtypus/pictures/clues';
import { decks, type Picture } from '@playtypus/pictures/decks';
import { z } from 'zod';

export const limits = { players: { min: 2, max: 8 } } as const;

/** What there is to draw. The clocks aren't here: they'd all be the same drawing. */
export const kinds = {
  animals: decks.animals.pictures,
  food: decks.food.pictures,
  fantasy: decks.fantasy.pictures,
  things: clues,
} as const satisfies Readonly<Record<string, readonly Picture[]>>;
export type Kind = keyof typeof kinds;
export const kindIds = Object.keys(kinds) as readonly Kind[];

/** The lobby and the server read the same rules here. */
export const doodleConfig = z.strictObject({
  /** Of one kind, or of a different one each time. */
  from: z.enum([...kindIds, 'all']),
  /** How many pictures the rest choose from, all of the same kind. */
  options: z.literal([6, 9, 12]),
  /** For each drawing, from its first line. */
  seconds: z.literal([30, 60, 90]),
  /** How many each of them draws. */
  laps: z.literal([1, 2, 3]),
});
export type DoodleConfig = z.infer<typeof doodleConfig>;

const sketch: DoodleConfig = { from: 'all', options: 12, seconds: 60, laps: 2 };

export const doodlePresets: readonly { readonly id: string; readonly config: DoodleConfig }[] = [
  { id: 'sketch', config: sketch },
  { id: 'little', config: { from: 'animals', options: 6, seconds: 90, laps: 1 } },
  { id: 'hurry', config: { from: 'things', options: 12, seconds: 30, laps: 2 } },
];
