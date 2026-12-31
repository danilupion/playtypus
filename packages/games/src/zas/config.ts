import { type DeckId, decks } from '@playtypus/pictures/decks';
import { z } from 'zod';

export const limits = {
  players: { min: 2, max: 8 },
  /** Cards to win before it ends. */
  cards: { min: 5, max: 40 },
} as const;

/** How many pictures a card can have. */
export const sizes = [4, 5, 6, 8] as const;
export type Size = (typeof sizes)[number];

/**
 * For each size, some numbers whose differences are all the others, each of them once. Moved along one by one they make
 * as many cards as there are pictures, and any two of those cards have one picture in common, and only one: with 6, 31
 * cards of 31 pictures.
 */
const firstCard: Readonly<Record<Size, readonly number[]>> = {
  4: [0, 1, 3, 9],
  5: [0, 1, 4, 14, 16],
  6: [0, 1, 3, 8, 12, 18],
  8: [0, 1, 3, 13, 32, 36, 43, 52],
};

/** As many different cards as there can be, and as many different pictures. */
export const cardsOf = (size: Size): number => size * size - size + 1;

/** Which pictures a card has, by their number. */
export const picturesOn = (size: Size, card: number): number[] =>
  firstCard[size].map((picture) => (picture + card) % cardsOf(size));

/**
 * The clocks aren't here: turned round, three o'clock is as good as six. With everything, the other three decks are one.
 */
export const zasDecks = ['animals', 'food', 'fantasy', 'everything'] as const;
export type ZasDeck = (typeof zasDecks)[number];

export const decksIn = (deck: ZasDeck): DeckId[] =>
  deck === 'everything' ? ['animals', 'food', 'fantasy'] : [deck];

export const picturesIn = (deck: ZasDeck): string[] =>
  decksIn(deck).flatMap((id) => decks[id].pictures.map((picture) => picture.id));

const shape = z.strictObject({
  /** On each card. */
  pictures: z.literal(sizes),
  deck: z.enum(zasDecks),
  /** All as big and straight, or big and small, and leaning. */
  look: z.enum(['neat', 'messy']),
  cards: z.number().int().min(limits.cards.min).max(limits.cards.max),
});
export type ZasConfig = z.infer<typeof shape>;

export type ZasReason = 'deckTooSmall';

export const hasEnough = (deck: ZasDeck, size: Size): boolean =>
  picturesIn(deck).length >= cardsOf(size);

/** The lobby and the server read the same rules here. A refusal's message is a key: the texts are the web app's. */
export const zasConfig = shape.superRefine(({ deck, pictures }, context) => {
  if (!hasEnough(deck, pictures)) {
    const reason: ZasReason = 'deckTooSmall';
    context.addIssue({ code: 'custom', message: reason, path: ['deck'] });
  }
});

export const zasPresets: readonly { readonly id: string; readonly config: ZasConfig }[] = [
  { id: 'classic', config: { pictures: 6, deck: 'animals', look: 'messy', cards: 20 } },
  // For whoever is three, or has been playing for hours.
  { id: 'little', config: { pictures: 4, deck: 'animals', look: 'neat', cards: 10 } },
  { id: 'eagle', config: { pictures: 8, deck: 'everything', look: 'messy', cards: 20 } },
];
