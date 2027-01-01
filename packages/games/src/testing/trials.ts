import type { SeatId, Viewer } from '@playtypus/engine/game';
import type { AnyTrial, Trial } from '@playtypus/engine/testing/harness';

import { deckIds, decks } from '@playtypus/pictures/decks';

import type { IncognitoConfig } from '../incognito/config.js';
import type {
  IncognitoEvent,
  IncognitoMove,
  IncognitoState,
  IncognitoView,
} from '../incognito/incognito.js';
import type {
  Hand,
  KnockoutConfig,
  KnockoutEvent,
  KnockoutMove,
  KnockoutState,
  KnockoutView,
} from '../knockout/knockout.js';
import type { MnemoConfig } from '../mnemo/config.js';
import type { MnemoEvent, MnemoMove, MnemoState, MnemoView } from '../mnemo/mnemo.js';
import type { ZasConfig } from '../zas/config.js';
import type { ZasEvent, ZasMove, ZasState, ZasView } from '../zas/zas.js';

import { incognitoDecks, limits as incognitoLimits, ways } from '../incognito/config.js';
import { incognito, OPTIONS } from '../incognito/incognito.js';
import { knockout } from '../knockout/knockout.js';
import { hands } from '../knockout/knockout.js';
import { cardsOf, limits, mnemoConfig } from '../mnemo/config.js';
import { movements } from '../mnemo/living.js';
import { mnemo } from '../mnemo/mnemo.js';
import { openIn } from '../mnemo/rush.js';
import { specialOf, specials } from '../mnemo/special.js';
import { sizes, zasConfig, zasDecks, limits as zasLimits } from '../zas/config.js';
import { zas } from '../zas/zas.js';

/** Whether this viewer sees what's in a place; without one, whether everybody does. */
const shows = ({ cards, phase }: MnemoState, index: number, viewer?: Viewer): boolean =>
  cards[index]?.finder !== null ||
  ('open' in phase && phase.open.includes(index)) ||
  (phase.kind === 'rush' && openIn(phase.tries).includes(index)) ||
  (phase.kind === 'peeking' &&
    viewer?.seats.includes(phase.seat) === true &&
    phase.chosen.includes(index));

export const mnemoTrial: Trial<MnemoConfig, MnemoState, MnemoMove, MnemoView, MnemoEvent> = {
  game: mnemo,

  config(random) {
    // Most of what comes out can't be played: that's what the schema is for.
    for (;;) {
      const config = mnemoConfig.safeParse({
        rows: random.int(limits.rows.min, limits.rows.max),
        columns: random.int(limits.columns.min, limits.columns.max),
        group: random.pick([2, 3, 4, 5, 6, 'mixed']),
        deck: random.pick(deckIds),
        turnSeconds: random.pick([
          null,
          random.int(limits.turnSeconds.min, limits.turnSeconds.max),
        ]),
        ...random.pick([{}, { realTime: true }]),
        match: random.pick([
          { kind: 'rounds', rounds: random.pick([1, 3, 5]), by: random.pick(['rounds', 'points']) },
          { kind: 'first', wins: random.pick([2, 3]) },
        ]),
        ...random.pick([
          {},
          {
            living: {
              how: random.pick(movements),
              every: random.int(limits.every.min, limits.every.max),
            },
          },
        ]),
        ...random.pick([
          {},
          {
            special: {
              kinds: random.shuffle(specials).slice(0, random.int(1, specials.length)),
              each: random.int(limits.each.min, limits.each.max),
            },
          },
        ]),
      });
      if (config.success) {
        return config.data;
      }
    }
  },

  /** Three times in four, a card that goes with the one that's open. */
  move(state, seat, random) {
    if (state.phase.kind === 'peeking') {
      return { kind: 'seen' };
    }
    if (state.phase.kind === 'steal') {
      const theirs = state.cards.flatMap(({ face, finder }, index) =>
        finder !== null && finder !== seat && specialOf(face) === null ? [index] : [],
      );
      return { kind: 'turnOver', card: random.pick(theirs) };
    }
    const chosen = state.phase.kind === 'peek' ? state.phase.chosen : [];
    // In real time, somebody else's will do too.
    const open =
      state.phase.kind === 'rush'
        ? openIn(state.phase.tries)
        : 'open' in state.phase
          ? state.phase.open
          : [];
    const closed = state.cards.flatMap((_, index) =>
      shows(state, index) || chosen.includes(index) ? [] : [index],
    );
    const alike = closed.filter((index) =>
      open.some((other) => state.cards[other]?.face === state.cards[index]?.face),
    );
    return {
      kind: 'turnOver',
      card: random.pick(alike.length > 0 && random.int(1, 4) > 1 ? alike : closed),
    };
  },

  bound: (config) => cardsOf(config) * 17 * 40,

  /** The cards that are face down, before and after, change places among themselves. */
  redeal(before, after, viewer, random) {
    // While the board moves nothing turns over, and a found card that moves is elsewhere afterwards.
    const next = before.phase.kind === 'moving' ? before : after;
    const hidden = before.cards.flatMap((_, index) =>
      shows(before, index, viewer) || shows(next, index, viewer) ? [] : [index],
    );
    const faces = random.shuffle(hidden.map((index) => before.cards[index]?.face ?? ''));
    const dealt = new Map(hidden.map((index, order) => [index, faces[order] ?? '']));
    return {
      ...before,
      cards: before.cards.map((card, index) => ({ ...card, face: dealt.get(index) ?? card.face })),
    };
  },
};

const handsIn = ({ config }: KnockoutState): readonly Hand[] =>
  config.hands === 'classic' ? hands.slice(0, 3) : hands;

export const knockoutTrial: Trial<
  KnockoutConfig,
  KnockoutState,
  KnockoutMove,
  KnockoutView,
  KnockoutEvent
> = {
  game: knockout,

  config: (random) => ({
    hands: random.pick(['classic', 'spock']),
    meet: random.pick(['together', 'duels']),
  }),

  move: (state, _seat, random) => ({ kind: 'throw', hand: random.pick(handsIn(state)) }),

  // Sixteen people, one out every five throws at worst, twice over for the best of three.
  bound: () => 16 * 5 * 3 * 17,

  /** Everybody else's hand could be any other until they're all shown. */
  redeal(before, after, viewer, random) {
    if (before.phase.kind !== 'throw' || after.phase.kind !== 'throw') {
      return before;
    }
    const thrown = Object.entries(before.phase.thrown).map(
      ([seat, hand]): [SeatId, Hand | null] => [
        seat,
        hand === null || viewer.seats.includes(seat) ? hand : random.pick(handsIn(before)),
      ],
    );
    return { ...before, phase: { ...before.phase, thrown: Object.fromEntries(thrown) } };
  },

  otherMove: (move, _seat, after, _viewer, random) =>
    after.phase.kind === 'throw' ? { ...move, hand: random.pick(handsIn(after)) } : move,
};

export const zasTrial: Trial<ZasConfig, ZasState, ZasMove, ZasView, ZasEvent> = {
  game: zas,

  config(random) {
    for (;;) {
      const config = zasConfig.safeParse({
        pictures: random.pick(sizes),
        deck: random.pick(zasDecks),
        look: random.pick(['neat', 'messy']),
        cards: random.int(zasLimits.cards.min, zasLimits.cards.max),
      });
      if (config.success) {
        return config.data;
      }
    }
  },

  /** Two times in three, the one that's on both. */
  move({ hands, middle, turn }, seat, random) {
    const mine = hands[seat]?.stickers.map(({ picture }) => picture) ?? [];
    const both = mine.filter((picture) =>
      middle?.stickers.some((each) => each.picture === picture),
    );
    return { kind: 'tap', picture: random.pick(random.int(1, 3) > 1 ? both : mine), turn };
  },

  bound: ({ cards }) => cards * 60,

  // It has no secrets: the next card is drawn when it's its turn, and the others' own are on the table.
  redeal: (before) => before,
};

/** Everyone still in it but `seat`: who they can vote for. */
const othersOf = ({ seats, gone }: IncognitoState, seat: SeatId): SeatId[] =>
  seats.filter((id) => id !== seat && !gone.includes(id));

const isTold = ({ phase }: IncognitoState): boolean =>
  phase.kind === 'told' || phase.kind === 'over';

export const incognitoTrial: Trial<
  IncognitoConfig,
  IncognitoState,
  IncognitoMove,
  IncognitoView,
  IncognitoEvent
> = {
  game: incognito,

  config: (random) => ({
    clues: random.pick(ways),
    laps: random.pick([1, 2, 3]),
    deck: random.pick(incognitoDecks),
    seconds: random.pick([
      null,
      random.int(incognitoLimits.seconds.min, incognitoLimits.seconds.max),
    ]),
    rounds: random.pick([1, 3, 5]),
  }),

  /** Half the time, a vote for whoever it is, so that they're caught now and then. */
  move(state, seat, random) {
    const { phase } = state;
    switch (phase.kind) {
      case 'clue':
        return phase.offer.length > 0
          ? { kind: 'clue', picture: random.pick(phase.offer) }
          : { kind: 'said' };
      case 'vote': {
        const others = othersOf(state, seat);
        return {
          kind: 'vote',
          for:
            others.includes(state.incognito) && random.int(0, 1) === 1
              ? state.incognito
              : random.pick([...others, null]),
        };
      }
      case 'lastChance':
        return { kind: 'guess', picture: random.pick(state.options) };
      default:
        return { kind: 'seen' };
    }
  },

  bound: ({ rounds, laps }) => rounds * (8 + 8 * laps + 200),

  /**
   * Whoever knows the secret doesn't know who else does, and whoever is incognito doesn't know the secret; whoever
   * watches, neither. Nobody knows what the others vote until everyone has.
   */
  redeal(before, after, viewer, random) {
    if (isTold(before) || isTold(after)) {
      return before;
    }
    const isCaught = [before, after].some(({ phase }) => phase.kind === 'lastChance');
    const isOne = viewer.seats.includes(before.incognito);
    const knows = viewer.seats.some((id) => id !== before.incognito);
    // Whoever has left, and it went on, wasn't it.
    const could = after.seats.filter(
      (id) => !after.gone.includes(id) && !viewer.seats.includes(id),
    );
    const options =
      knows || isCaught
        ? before.options
        : random.shuffle(decks[before.config.deck].pictures.map(({ id }) => id)).slice(0, OPTIONS);
    const { phase } = before;
    return {
      ...before,
      options,
      secret: knows ? before.secret : random.pick(options),
      incognito: isCaught || isOne ? before.incognito : random.pick(could),
      phase:
        phase.kind === 'vote' && after.phase.kind === 'vote'
          ? {
              ...phase,
              votes: Object.fromEntries(
                Object.entries(phase.votes).map(([id, vote]) => [
                  id,
                  viewer.seats.includes(id) ? vote : random.pick([...othersOf(before, id), null]),
                ]),
              ),
            }
          : phase,
    };
  },

  otherMove: (move, seat, after, _viewer, random) =>
    move.kind === 'vote' && after.phase.kind === 'vote'
      ? { ...move, for: random.pick([...othersOf(after, seat), null]) }
      : move,
};

export const trials: readonly AnyTrial[] = [mnemoTrial, knockoutTrial, zasTrial, incognitoTrial];
