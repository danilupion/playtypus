import { z } from 'zod';

export const limits = {
  players: { min: 3, max: 8 },
  seconds: { min: 15, max: 120 },
} as const;

/** The clocks aren't here: there's nothing to say about one that doesn't go for the rest. */
export const incognitoDecks = ['animals', 'food', 'fantasy'] as const;

/** Both are of those who are in the same room, or on a call; pictures are for whoever isn't, or can't write yet. */
export const ways = ['aloud', 'pictures'] as const;

/** The lobby and the server read the same rules here. */
export const incognitoConfig = z.strictObject({
  /** How clues are given: a word that everyone hears, or one of a few pictures. */
  clues: z.enum(ways),
  /** How many each gives. */
  laps: z.literal([1, 2, 3]),
  deck: z.enum(incognitoDecks),
  /** For each clue, for the vote and for the last chance; null, all the time in the world. */
  seconds: z.number().int().min(limits.seconds.min).max(limits.seconds.max).nullable(),
  /** How many secrets there are in a match. */
  rounds: z.literal([1, 3, 5]),
});
export type IncognitoConfig = z.infer<typeof incognitoConfig>;

const aloud: IncognitoConfig = {
  clues: 'aloud',
  laps: 2,
  deck: 'animals',
  seconds: null,
  rounds: 3,
};

export const incognitoPresets: readonly {
  readonly id: string;
  readonly config: IncognitoConfig;
}[] = [
  { id: 'aloud', config: aloud },
  { id: 'pictures', config: { ...aloud, clues: 'pictures', seconds: 60 } },
  { id: 'lightning', config: { clues: 'pictures', laps: 1, deck: 'food', seconds: 30, rounds: 5 } },
];
