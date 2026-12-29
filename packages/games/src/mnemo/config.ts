import type { Seating } from '@playtypus/engine/game';

import { deckIds, decks } from '@playtypus/pictures/decks';
import { z } from 'zod';

export const limits = {
  cards: { min: 12, max: 60 },
  /** Six columns are the most that leave a card 44 px wide on a phone of 360. */
  columns: { min: 3, max: 6 },
  rows: { min: 3, max: 10 },
  group: { min: 2, max: 6 },
  /** With fewer groups than this there's nothing to remember. */
  groups: 4,
  players: { min: 2, max: 8 },
  turnSeconds: { min: 10, max: 60 },
} as const;

const between = ({ min, max }: { min: number; max: number }): z.ZodNumber =>
  z.number().int().min(min).max(max);

const shape = z.strictObject({
  rows: between(limits.rows),
  columns: between(limits.columns),
  /** How many of a kind make a group. */
  group: between(limits.group),
  deck: z.enum(deckIds),
  /** For each try; null, all the time in the world. */
  turnSeconds: between(limits.turnSeconds).nullable(),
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
export const groupsOf = (config: MnemoConfig): number => cardsOf(config) / config.group;

/** Why these settings can't be played, or wouldn't be worth it, and the setting to blame. */
const problem = (config: MnemoConfig): { reason: MnemoReason; at: keyof MnemoConfig } | null => {
  const cards = cardsOf(config);
  if (cards < limits.cards.min) {
    return { reason: 'tooFewCards', at: 'rows' };
  }
  if (cards > limits.cards.max) {
    return { reason: 'tooManyCards', at: 'rows' };
  }
  if (cards % config.group !== 0) {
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
];

/** Nobody should be left without a group to find. */
export const mnemoSeating = (config: MnemoConfig): Seating => ({
  min: limits.players.min,
  max: Math.min(limits.players.max, groupsOf(config)),
  oneDeviceEach: false,
});
