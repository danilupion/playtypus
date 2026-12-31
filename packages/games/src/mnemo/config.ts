import type { Seating } from '@playtypus/engine/game';

import { deckIds, decks } from '@playtypus/pictures/decks';
import { z } from 'zod';

import { movements } from './living.js';

export const limits = {
  cards: { min: 12, max: 60 },
  /** Six columns are the most that leave a card 44 px wide on a phone of 360. */
  columns: { min: 3, max: 6 },
  rows: { min: 3, max: 10 },
  group: { min: 2, max: 6 },
  /** What there is in a mixed deck. */
  mixed: { min: 2, max: 4 },
  /** With fewer groups than this there's nothing to remember. */
  groups: 4,
  players: { min: 2, max: 8 },
  turnSeconds: { min: 10, max: 60 },
  /** Turns from one movement of the board to the next. */
  every: { min: 1, max: 5 },
} as const;

const between = ({ min, max }: { min: number; max: number }): z.ZodNumber =>
  z.number().int().min(min).max(max);

const shape = z.strictObject({
  rows: between(limits.rows),
  columns: between(limits.columns),
  /** How many of a kind make a group; or some of each, and every card says how many there are of it. */
  group: z.union([between(limits.group), z.literal('mixed')]),
  deck: z.enum(deckIds),
  /** For each try; null, all the time in the world. */
  turnSeconds: between(limits.turnSeconds).nullable(),
  /** What moves by itself between turns, and every how many of them. Without it, as in older matches, nothing does. */
  living: z.exactOptional(z.strictObject({ how: z.enum(movements), every: between(limits.every) })),
  match: z.discriminatedUnion('kind', [
    /** So many rounds: whoever wins most of them, or whoever has most points in all. */
    z.strictObject({
      kind: z.literal('rounds'),
      rounds: z.union([z.literal(1), z.literal(3), z.literal(5)]),
      by: z.enum(['rounds', 'points']),
    }),
    /** As many rounds as it takes somebody to win so many. */
    z.strictObject({ kind: z.literal('first'), wins: z.union([z.literal(2), z.literal(3)]) }),
  ]),
});
export type MnemoConfig = z.infer<typeof shape>;

export type MnemoReason =
  'tooFewCards' | 'tooManyCards' | 'cardsLeftOver' | 'tooFewGroups' | 'deckTooSmall';

export const cardsOf = ({ rows, columns }: Pick<MnemoConfig, 'rows' | 'columns'>): number =>
  rows * columns;

/** Pairs, threes and fours that add up to so many cards, as many of each as can be. */
export interface Mix {
  readonly pairs: number;
  readonly threes: number;
  readonly fours: number;
}
export const mixOf = (cards: number): Mix => {
  let best: Mix = { pairs: 0, threes: 0, fours: 0 };
  let leastUneven = Infinity;
  for (let fours = 0; fours * 4 <= cards; fours += 1) {
    for (let threes = 0; fours * 4 + threes * 3 <= cards; threes += 1) {
      const pairs = (cards - fours * 4 - threes * 3) / 2;
      const uneven = Math.max(pairs, threes, fours) - Math.min(pairs, threes, fours);
      if (Number.isInteger(pairs) && uneven < leastUneven) {
        best = { pairs, threes, fours };
        leastUneven = uneven;
      }
    }
  }
  return best;
};

/** How many cards each group of the deck has. The settings say it all: it's no secret. */
export const sizesOf = (config: Pick<MnemoConfig, 'rows' | 'columns' | 'group'>): number[] => {
  const { group } = config;
  const cards = cardsOf(config);
  const some = (count: number, size: number): number[] => Array.from({ length: count }, () => size);
  if (group !== 'mixed') {
    return some(Math.floor(cards / group), group);
  }
  const { pairs, threes, fours } = mixOf(cards);
  return [...some(pairs, 2), ...some(threes, 3), ...some(fours, 4)];
};
export const groupsOf = (config: Pick<MnemoConfig, 'rows' | 'columns' | 'group'>): number =>
  sizesOf(config).length;

/** Why these settings can't be played, or wouldn't be worth it, and the setting to blame. */
const problem = (config: MnemoConfig): { reason: MnemoReason; at: keyof MnemoConfig } | null => {
  const cards = cardsOf(config);
  if (cards < limits.cards.min) {
    return { reason: 'tooFewCards', at: 'rows' };
  }
  if (cards > limits.cards.max) {
    return { reason: 'tooManyCards', at: 'rows' };
  }
  if (config.group !== 'mixed' && cards % config.group !== 0) {
    return { reason: 'cardsLeftOver', at: 'group' };
  }
  if (groupsOf(config) < limits.groups) {
    return { reason: 'tooFewGroups', at: 'group' };
  }
  return groupsOf(config) > decks[config.deck].pictures.length
    ? { reason: 'deckTooSmall', at: 'deck' }
    : null;
};

/** The lobby and the server read the same rules here. A refusal's message is a key: the texts are the web app's. */
export const mnemoConfig = shape.superRefine((config, context) => {
  const found = problem(config);
  if (found) {
    context.addIssue({ code: 'custom', message: found.reason, path: [found.at] });
  }
});

export const classic: MnemoConfig = {
  rows: 6,
  columns: 5,
  group: 2,
  deck: 'animals',
  turnSeconds: null,
  match: { kind: 'rounds', rounds: 1, by: 'rounds' },
};

export const mnemoPresets: readonly { readonly id: string; readonly config: MnemoConfig }[] = [
  { id: 'classic', config: classic },
  { id: 'threes', config: { ...classic, group: 3 } },
  { id: 'quick', config: { ...classic, rows: 4, columns: 3, turnSeconds: 10 } },
  { id: 'marathon', config: { ...classic, rows: 10, columns: 6, deck: 'food' } },
  { id: 'clocks', config: { ...classic, deck: 'clocks' } },
  { id: 'mixed', config: { ...classic, group: 'mixed' } },
  { id: 'earthquake', config: { ...classic, living: { how: 'both', every: 2 } } },
];

/** Nobody should be left without a group to find. */
export const mnemoSeating = (config: MnemoConfig): Seating => ({
  min: limits.players.min,
  max: Math.min(limits.players.max, groupsOf(config)),
  oneDeviceEach: false,
});
