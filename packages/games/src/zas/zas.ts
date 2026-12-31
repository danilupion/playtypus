import type { Game, Moment, SeatId, Step } from '@playtypus/engine/game';

import { rank } from '@playtypus/engine/game';
import { z } from 'zod';

import {
  cardsOf,
  limits,
  picturesIn,
  picturesOn,
  type ZasConfig,
  zasConfig,
  zasPresets,
} from './config.js';

/** How long everyone gets to look at their own card before the first one in the middle. */
export const READY_MS = 4_000;
/** How long everyone sees who won a card, and with what, before the next one. */
export const WON_MS = 1_500;
/** How long a wrong one stops whoever taps it. */
export const STOP_MS = 2_000;

const seat = z.string();

/** A picture on a card, with its size, in hundredths of the most it can be, and how far it leans, in degrees. */
const sticker = z.object({ picture: z.string(), size: z.number().int(), turn: z.number().int() });
export type Sticker = z.infer<typeof sticker>;

/** Which card it is, and how its pictures are on it this time. */
const card = z.object({ id: z.number().int(), stickers: z.array(sticker) });
type Card = z.infer<typeof card>;

/** Whose the card in the middle is now, and what they saw on both. */
const catchOf = { seat, picture: z.string() };

const zasState = z.object({
  config: zasConfig,
  seats: z.array(seat),
  gone: z.array(seat),
  /** The match's pictures, by the number the cards know them by. */
  pictures: z.array(z.string()),
  /** Everyone's own. Whoever is gone has none. */
  hands: z.record(seat, card),
  /** Null until everyone is ready. */
  middle: card.nullable(),
  /** How many there have been in the middle. */
  turn: z.number().int(),
  won: z.record(seat, z.number().int()),
  phase: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('ready'), until: z.number() }),
    /** Everyone at once, but for those who have tapped a wrong one. */
    z.object({
      kind: z.literal('looking'),
      stopped: z.array(z.object({ ...catchOf, until: z.number() })),
    }),
    z.object({ kind: z.literal('won'), ...catchOf, until: z.number() }),
    /** Null if it ended because everyone else had gone. */
    z.object({ kind: z.literal('over'), last: z.object(catchOf).nullable() }),
  ]),
});
export type ZasState = z.infer<typeof zasState>;
type Phase = ZasState['phase'];

/** A picture of your own card, and for which of those in the middle: by the time it's heard there may be another. */
const zasMove = z.strictObject({ kind: z.literal('tap'), picture: z.string(), turn: z.number() });
export type ZasMove = z.infer<typeof zasMove>;

export type ZasEvent =
  /** Another card in the middle. */
  | { readonly kind: 'dealt'; readonly turn: number }
  | { readonly kind: 'won' | 'missed'; readonly seat: SeatId; readonly picture: string }
  | { readonly kind: 'left'; readonly seat: SeatId };

export interface ZasView {
  /** On each card. */
  readonly size: number;
  readonly deck: ZasConfig['deck'];
  /** How many there will be in the middle, and which this is. */
  readonly cards: number;
  readonly turn: number;
  readonly middle: readonly Sticker[] | null;
  /** The viewer's own. The others' are no secret, but nobody has any use for them. */
  readonly hands: Readonly<Record<SeatId, readonly Sticker[]>>;
  readonly phase: Phase;
  readonly players: readonly {
    readonly seat: SeatId;
    readonly gone: boolean;
    readonly won: number;
  }[];
}

type Told = Step<ZasState, ZasEvent>;

const playing = (state: ZasState): SeatId[] => state.seats.filter((id) => !state.gone.includes(id));

/** A card, with its pictures put on it in any order. */
const stick = (
  { config, pictures }: Pick<ZasState, 'config' | 'pictures'>,
  id: number,
  { random }: Moment,
): Card => ({
  id,
  stickers: random.shuffle(picturesOn(config.pictures, id)).map((number) => ({
    picture: pictures[number] ?? '',
    size: config.look === 'messy' ? random.int(66, 100) : 100,
    turn: config.look === 'messy' ? random.int(-40, 40) : 0,
  })),
});

/**
 * Another card in the middle, which is anybody's guess until now. Any that nobody has will do, however many times it's
 * been there, but for those with `found`: whoever has just found it would only have to tap it again.
 */
const deal = (state: ZasState, found: string | null, at: Moment): Told => {
  const { pictures: size } = state.config;
  const taken = Object.values(state.hands).map(({ id }) => id);
  const free = Array.from({ length: cardsOf(size) }, (_, id) => id).filter(
    (id) =>
      !taken.includes(id) && !picturesOn(size, id).some((each) => state.pictures[each] === found),
  );
  const turn = state.turn + 1;
  return {
    state: {
      ...state,
      turn,
      middle: stick(state, at.random.pick(free), at),
      phase: { kind: 'looking', stopped: [] },
    },
    events: [{ kind: 'dealt', turn }],
  };
};

export const zas: Game<ZasConfig, ZasState, ZasMove, ZasView, ZasEvent> = {
  id: 'zas',
  version: 1,
  config: zasConfig,
  presets: zasPresets,
  state: zasState,
  move: zasMove,
  // They all look at once, each at their own card.
  seating: () => ({ ...limits.players, oneDeviceEach: true }),

  setup(config, seats, at) {
    const count = cardsOf(config.pictures);
    const pictures = at.random.shuffle(picturesIn(config.deck)).slice(0, count);
    const cards = at.random.shuffle(Array.from({ length: count }, (_, id) => id));
    return {
      state: {
        config,
        seats: [...seats],
        gone: [],
        pictures,
        hands: Object.fromEntries(
          seats.map((id, index) => [id, stick({ config, pictures }, cards[index] ?? 0, at)]),
        ),
        middle: null,
        turn: 0,
        won: Object.fromEntries(seats.map((id) => [id, 0])),
        phase: { kind: 'ready', until: at.now + READY_MS },
      },
      events: [],
    };
  },

  play(state, id, { picture, turn }, at) {
    const { phase, middle, hands } = state;
    // Whoever is late has done nothing wrong: they're refused without a word.
    if (phase.kind !== 'looking' || turn !== state.turn || !zas.free(state).includes(id)) {
      return { refused: 'tooLate' };
    }
    const has = (stickers: readonly Sticker[] = []): boolean =>
      stickers.some((each) => each.picture === picture);
    if (!has(hands[id]?.stickers)) {
      return { refused: 'notAMove' };
    }
    if (!has(middle?.stickers)) {
      return {
        state: {
          ...state,
          phase: {
            kind: 'looking',
            stopped: [...phase.stopped, { seat: id, picture, until: at.now + STOP_MS }],
          },
        },
        events: [{ kind: 'missed', seat: id, picture }],
      };
    }
    const caught = { seat: id, picture };
    return {
      state: {
        ...state,
        won: { ...state.won, [id]: (state.won[id] ?? 0) + 1 },
        phase:
          turn >= state.config.cards
            ? { kind: 'over', last: caught }
            : { kind: 'won', ...caught, until: at.now + WON_MS },
      },
      events: [{ kind: 'won', ...caught }],
    };
  },

  // Whoever isn't there holds up nobody.
  waiting: () => [],
  free(state) {
    const { phase } = state;
    return phase.kind === 'looking'
      ? playing(state).filter((id) => !phase.stopped.some((each) => each.seat === id))
      : [];
  },
  deadline({ phase }) {
    switch (phase.kind) {
      case 'looking':
        return phase.stopped.length > 0
          ? Math.min(...phase.stopped.map(({ until }) => until))
          : null;
      case 'over':
        return null;
      default:
        return phase.until;
    }
  },

  timeout(state, at) {
    const { phase } = state;
    switch (phase.kind) {
      case 'ready':
        return deal(state, null, at);
      case 'looking':
        return {
          state: {
            ...state,
            phase: {
              kind: 'looking',
              stopped: phase.stopped.filter(({ until }) => until > at.now),
            },
          },
          events: [],
        };
      case 'won': {
        const { seat: winner, picture } = phase;
        // It's on top of their own from now on, unless they've gone meanwhile.
        const hands =
          state.middle && state.hands[winner]
            ? { ...state.hands, [winner]: state.middle }
            : state.hands;
        return deal({ ...state, hands }, picture, at);
      }
      case 'over':
        return { state, events: [] };
    }
  },

  skip: (state) => ({ state, events: [] }),

  leave(state, id) {
    const { phase } = state;
    if (state.gone.includes(id) || phase.kind === 'over') {
      return { state, events: [] };
    }
    const { [id]: _, ...hands } = state.hands;
    const left: ZasState = { ...state, gone: [...state.gone, id], hands };
    return {
      state: {
        ...left,
        phase:
          playing(left).length < 2
            ? { kind: 'over', last: null }
            : phase.kind === 'looking'
              ? { kind: 'looking', stopped: phase.stopped.filter((each) => each.seat !== id) }
              : phase,
      },
      events: [{ kind: 'left', seat: id }],
    };
  },

  result(state) {
    if (state.phase.kind !== 'over') {
      return null;
    }
    const places = rank(playing(state), (a, b) => (state.won[b] ?? 0) - (state.won[a] ?? 0));
    return state.gone.length > 0 ? [...places, state.gone] : places;
  },

  view: (state, viewer) => ({
    size: state.config.pictures,
    deck: state.config.deck,
    cards: state.config.cards,
    turn: state.turn,
    middle: state.middle?.stickers ?? null,
    hands: Object.fromEntries(
      Object.entries(state.hands).flatMap(([id, { stickers }]) =>
        viewer.seats.includes(id) ? [[id, stickers]] : [],
      ),
    ),
    phase: state.phase,
    players: state.seats.map((id) => ({
      seat: id,
      gone: state.gone.includes(id),
      won: state.won[id] ?? 0,
    })),
  }),

  // Everybody looks at the middle, and hears who was faster.
  seen: (event) => event,
};
