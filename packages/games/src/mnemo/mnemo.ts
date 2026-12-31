import type { Game, Moment, SeatId, Step } from '@playtypus/engine/game';

import { nextInTurn, rank } from '@playtypus/engine/game';
import { decks } from '@playtypus/pictures/decks';
import { z } from 'zod';

import type { MnemoConfig } from './config.js';
import type { Movement } from './living.js';

import { mnemoConfig, mnemoPresets, mnemoSeating, sizesOf } from './config.js';
import { afterMoving, drawMovement, movement } from './living.js';

/** How long the cards of a miss stay face up, for everyone to learn them. */
export const MISS_MS = 1_500;
/** How long the board takes to move: whatever was open closes first, and then it's slow enough to follow. */
export const MOVE_MS = 2_200;
/** How long the end of a round stays on screen before the next is dealt. */
export const ROUND_MS = 6_000;

const seat = z.string();
const place = z.number().int().min(0);

const phase = z.discriminatedUnion('kind', [
  /** `seat` turns cards over; `open` are the ones so far, all alike. */
  z.object({ kind: z.literal('turn'), seat, open: z.array(place), until: z.number().nullable() }),
  /** The last one of `open` wasn't like the others. */
  z.object({ kind: z.literal('miss'), seat, open: z.array(place), until: z.number() }),
  /** The board moves before `seat` plays. Until it's done, the cards are where they were. */
  z.object({ kind: z.literal('moving'), seat, move: movement, until: z.number() }),
  z.object({ kind: z.literal('roundOver'), until: z.number() }),
  z.object({ kind: z.literal('over') }),
]);

const mnemoState = z.object({
  config: mnemoConfig,
  /** In the order they play. */
  seats: z.array(seat),
  gone: z.array(seat),
  /** A card's place is all that names it, and it's in the order they lie on the board. */
  cards: z.array(z.object({ face: z.string(), finder: seat.nullable() })),
  round: z.number().int().min(1),
  /** Who opened this round: the next one is the next player's. */
  opener: seat,
  /** Rounds won and points, of the rounds that are over. */
  wins: z.record(seat, z.number().int()),
  points: z.record(seat, z.number().int()),
  /** Turns since the board last moved, if it's one that does. */
  calm: z.exactOptional(z.number().int().min(0)),
  phase,
});
export type MnemoState = z.infer<typeof mnemoState>;

const mnemoMove = z.strictObject({ kind: z.literal('turnOver'), card: place });
export type MnemoMove = z.infer<typeof mnemoMove>;

export type MnemoEvent =
  | { readonly kind: 'dealt'; readonly round: number }
  | { readonly kind: 'turn'; readonly seat: SeatId }
  | {
      readonly kind: 'turnedOver';
      readonly seat: SeatId;
      readonly card: number;
      readonly face: string;
      /** How many there are of it. */
      readonly size: number;
    }
  | { readonly kind: 'found'; readonly seat: SeatId; readonly cards: readonly number[] }
  | { readonly kind: 'missed'; readonly seat: SeatId; readonly cards: readonly number[] }
  | { readonly kind: 'closed'; readonly cards: readonly number[] }
  | { readonly kind: 'moving'; readonly move: Movement }
  | { readonly kind: 'roundOver'; readonly winners: readonly SeatId[] }
  | { readonly kind: 'left'; readonly seat: SeatId };

export interface MnemoView {
  readonly rows: number;
  readonly columns: number;
  readonly group: MnemoConfig['group'];
  readonly deck: string;
  readonly match: MnemoConfig['match'];
  readonly round: number;
  readonly cards: readonly {
    readonly face: string | null;
    /** How many there are of it, once it shows. */
    readonly size: number | null;
    readonly finder: SeatId | null;
  }[];
  readonly phase: MnemoState['phase'];
  readonly players: readonly {
    readonly seat: SeatId;
    readonly gone: boolean;
    /** Of this round, and of all of them. */
    readonly round: number;
    readonly points: number;
    readonly wins: number;
  }[];
}

type Told = Step<MnemoState, MnemoEvent>;

const playing = (state: MnemoState): SeatId[] =>
  state.seats.filter((id) => !state.gone.includes(id));

/** How many cards are like this one, itself included. */
const sizeOf = ({ cards }: MnemoState, face: string): number =>
  cards.filter((card) => card.face === face).length;

/** A point for every card of a group after the first. */
const roundPoints = (state: MnemoState, id: SeatId): number => {
  const found = state.cards.filter((card) => card.finder === id).map(({ face }) => face);
  return found.length - new Set(found).size;
};

const deal = (config: MnemoConfig, { random }: Moment): MnemoState['cards'] => {
  const pictures = random.shuffle(decks[config.deck].pictures);
  return random
    .shuffle(
      sizesOf(config).flatMap((size, group) =>
        Array.from({ length: size }, () => pictures[group]?.id ?? ''),
      ),
    )
    .map((face) => ({ face, finder: null }));
};

const turnOf = (state: MnemoState, id: SeatId, { now }: Moment): MnemoState['phase'] => ({
  kind: 'turn',
  seat: id,
  open: [],
  until: state.config.turnSeconds === null ? null : now + state.config.turnSeconds * 1000,
});

const after = (state: MnemoState, id: SeatId): SeatId | null =>
  nextInTurn(state.seats, state.seats.indexOf(id), (other) => !state.gone.includes(other));

/** Nothing has moved yet on this board. */
const calmed = ({ living }: MnemoConfig): Pick<MnemoState, 'calm'> => (living ? { calm: 0 } : {});

/** The turn moves on, and whatever was open closes. On a living board, something may move first. */
const pass = (state: MnemoState, from: SeatId, open: readonly number[], at: Moment): Told => {
  const next = after(state, from);
  if (next === null) {
    return { state: { ...state, phase: { kind: 'over' } }, events: [] };
  }
  const closed: MnemoEvent[] = open.length > 0 ? [{ kind: 'closed', cards: open }] : [];
  const { living, columns } = state.config;
  const calm = (state.calm ?? 0) + 1;
  if (!living || calm < living.every) {
    return {
      state: { ...state, ...(living ? { calm } : {}), phase: turnOf(state, next, at) },
      events: [...closed, { kind: 'turn', seat: next }],
    };
  }
  const down = state.cards.flatMap(({ finder }, index) => (finder === null ? [index] : []));
  const move = drawMovement(living.how, down, columns, at.random);
  return {
    state: {
      ...state,
      calm: 0,
      phase: { kind: 'moving', seat: next, move, until: at.now + MOVE_MS },
    },
    events: [...closed, { kind: 'moving', move }],
  };
};

/** The cards are where they were going, and somebody plays. */
const settle = (state: MnemoState, next: SeatId, move: Movement, at: Moment): Told => ({
  state: {
    ...state,
    cards: afterMoving(state.cards, move, state.config.columns),
    phase: turnOf(state, next, at),
  },
  events: [{ kind: 'turn', seat: next }],
});

const byPoints = (state: MnemoState, a: SeatId, b: SeatId): number =>
  (state.points[b] ?? 0) - (state.points[a] ?? 0);
const byWins = (state: MnemoState, a: SeatId, b: SeatId): number =>
  (state.wins[b] ?? 0) - (state.wins[a] ?? 0);

const isLastRound = ({ config, round, wins }: MnemoState): boolean =>
  config.match.kind === 'rounds'
    ? round >= config.match.rounds
    : Object.values(wins).some((won) => config.match.kind === 'first' && won >= config.match.wins);

/** Every group is found: the round's points and its winners, more than one if they tie. */
const endRound = (state: MnemoState, { now }: Moment): Told => {
  const best = Math.max(...playing(state).map((id) => roundPoints(state, id)));
  const winners = playing(state).filter((id) => roundPoints(state, id) === best);
  const counted: MnemoState = {
    ...state,
    points: Object.fromEntries(
      state.seats.map((id) => [id, (state.points[id] ?? 0) + roundPoints(state, id)]),
    ),
    wins: Object.fromEntries(
      state.seats.map((id) => [id, (state.wins[id] ?? 0) + (winners.includes(id) ? 1 : 0)]),
    ),
  };
  return {
    state: {
      ...counted,
      phase: isLastRound(counted) ? { kind: 'over' } : { kind: 'roundOver', until: now + ROUND_MS },
    },
    events: [{ kind: 'roundOver', winners }],
  };
};

const nextRound = (state: MnemoState, at: Moment): Told => {
  const opener = after(state, state.opener) ?? state.opener;
  const round = state.round + 1;
  return {
    state: {
      ...state,
      round,
      opener,
      cards: deal(state.config, at),
      ...calmed(state.config),
      phase: turnOf(state, opener, at),
    },
    events: [
      { kind: 'dealt', round },
      { kind: 'turn', seat: opener },
    ],
  };
};

export const mnemo: Game<MnemoConfig, MnemoState, MnemoMove, MnemoView, MnemoEvent> = {
  id: 'mnemo',
  version: 1,
  config: mnemoConfig,
  presets: mnemoPresets,
  state: mnemoState,
  move: mnemoMove,
  seating: mnemoSeating,

  setup(config, seats, at) {
    const opener = at.random.pick(seats);
    const none = Object.fromEntries(seats.map((id) => [id, 0]));
    const state: MnemoState = {
      config,
      seats: [...seats],
      gone: [],
      cards: deal(config, at),
      round: 1,
      opener,
      wins: none,
      points: none,
      ...calmed(config),
      phase: { kind: 'over' },
    };
    return {
      state: { ...state, phase: turnOf(state, opener, at) },
      events: [
        { kind: 'dealt', round: 1 },
        { kind: 'turn', seat: opener },
      ],
    };
  },

  play(state, id, move, at) {
    if (state.phase.kind !== 'turn' || state.phase.seat !== id) {
      return { refused: 'notYourTurn' };
    }
    const card = state.cards[move.card];
    if (!card || card.finder !== null || state.phase.open.includes(move.card)) {
      return { refused: 'notThatCard' };
    }
    const open = [...state.phase.open, move.card];
    const size = sizeOf(state, card.face);
    const turned: MnemoEvent = {
      kind: 'turnedOver',
      seat: id,
      card: move.card,
      face: card.face,
      size,
    };

    if (open.some((other) => state.cards[other]?.face !== card.face)) {
      return {
        state: { ...state, phase: { kind: 'miss', seat: id, open, until: at.now + MISS_MS } },
        events: [turned, { kind: 'missed', seat: id, cards: open }],
      };
    }
    if (open.length < size) {
      return { state: { ...state, phase: { ...state.phase, open } }, events: [turned] };
    }
    const found: MnemoState = {
      ...state,
      cards: state.cards.map((other, index) =>
        open.includes(index) ? { ...other, finder: id } : other,
      ),
      // Whoever finds a group goes again, with the clock started anew.
      phase: turnOf(state, id, at),
    };
    const events: MnemoEvent[] = [turned, { kind: 'found', seat: id, cards: open }];
    if (found.cards.some((other) => other.finder === null)) {
      return { state: found, events };
    }
    const ended = endRound(found, at);
    return { state: ended.state, events: [...events, ...ended.events] };
  },

  waiting: ({ phase: now }) => (now.kind === 'turn' ? [now.seat] : []),
  deadline: ({ phase: now }) => (now.kind === 'over' ? null : now.until),

  timeout(state, at) {
    switch (state.phase.kind) {
      case 'turn':
      case 'miss':
        return pass(state, state.phase.seat, state.phase.open, at);
      case 'moving':
        return settle(state, state.phase.seat, state.phase.move, at);
      case 'roundOver':
        return nextRound(state, at);
      case 'over':
        return { state, events: [] };
    }
  },

  skip(state, id, at) {
    return state.phase.kind === 'turn' && state.phase.seat === id
      ? pass(state, id, state.phase.open, at)
      : { state, events: [] };
  },

  leave(state, id, at) {
    if (state.gone.includes(id) || state.phase.kind === 'over') {
      return { state, events: [] };
    }
    const left: MnemoState = { ...state, gone: [...state.gone, id] };
    const events: MnemoEvent[] = [{ kind: 'left', seat: id }];
    if (playing(left).length < 2) {
      return { state: { ...left, phase: { kind: 'over' } }, events };
    }
    if (left.phase.kind === 'turn' && left.phase.seat === id) {
      const passed = pass(left, id, left.phase.open, at);
      return { state: passed.state, events: [...events, ...passed.events] };
    }
    if (left.phase.kind === 'moving' && left.phase.seat === id) {
      // What's moving goes on, and then it's the next one's turn.
      const next = after(left, id) ?? id;
      return { state: { ...left, phase: { ...left.phase, seat: next } }, events };
    }
    return { state: left, events };
  },

  result(state) {
    if (state.phase.kind !== 'over') {
      return null;
    }
    const { match } = state.config;
    const pointsFirst = match.kind === 'rounds' && match.by === 'points';
    const places = rank(playing(state), (a, b) =>
      pointsFirst
        ? byPoints(state, a, b) || byWins(state, a, b)
        : byWins(state, a, b) || byPoints(state, a, b),
    );
    return state.gone.length > 0 ? [...places, state.gone] : places;
  },

  view(state) {
    const open = 'open' in state.phase ? state.phase.open : [];
    return {
      rows: state.config.rows,
      columns: state.config.columns,
      group: state.config.group,
      deck: state.config.deck,
      match: state.config.match,
      round: state.round,
      cards: state.cards.map(({ face, finder }, index) =>
        finder !== null || open.includes(index)
          ? { face, size: sizeOf(state, face), finder }
          : { face: null, size: null, finder },
      ),
      phase: state.phase,
      players: state.seats.map((id) => ({
        seat: id,
        gone: state.gone.includes(id),
        round: roundPoints(state, id),
        points: state.points[id] ?? 0,
        wins: state.wins[id] ?? 0,
      })),
    };
  },

  // Everybody looks at the same board, so everybody sees the same things happen.
  seen: (event) => event,
};
