import type { Game, Moment, Refusal, SeatId, Step } from '@playtypus/engine/game';

import { nextInTurn, rank } from '@playtypus/engine/game';
import { decks } from '@playtypus/pictures/decks';
import { z } from 'zod';

import type { MnemoConfig } from './config.js';
import type { Movement } from './living.js';

import { mnemoConfig, mnemoPresets, mnemoSeating, sizesOf, specialsOf } from './config.js';
import { afterMoving, drawMovement, movement } from './living.js';
import { isStopped, openIn, READY_MS, turnOver } from './rush.js';
import { faceOf, type Special, specialOf } from './special.js';

/** How long the cards of a miss stay face up, for everyone to learn them. */
export const MISS_MS = 1_500;
/** How long the board takes to move: whatever was open closes first, and then it's slow enough to follow. */
export const MOVE_MS = 2_200;
/** How long a special card is up, saying what it does, before it does it. */
export const SPECIAL_MS = 2_200;
/** The longest anyone can peek. Their device says they're done after `LOOK_MS`: it knows when they began to look. */
export const PEEK_MS = 12_000;
/** How many cards a peek is worth. */
const PEEKS = 2;
/** How long the cards take to change places when they all do. */
export const SHUFFLE_MS = 2_000;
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
  /** `card` is special, and everyone reads what it's about to do. */
  z.object({
    kind: z.literal('special'),
    seat,
    open: z.array(place),
    card: place,
    until: z.number(),
  }),
  /** They choose which cards to peek at. */
  z.object({
    kind: z.literal('peek'),
    seat,
    open: z.array(place),
    chosen: z.array(place),
    until: z.number().nullable(),
  }),
  /** They look at them. The others only know which ones they are. */
  z.object({
    kind: z.literal('peeking'),
    seat,
    open: z.array(place),
    chosen: z.array(place),
    until: z.number(),
  }),
  /** They choose a group that somebody else found. */
  z.object({
    kind: z.literal('steal'),
    seat,
    open: z.array(place),
    until: z.number().nullable(),
  }),
  /** Every card that's face down changes places. Nobody is told where to. */
  z.object({ kind: z.literal('shuffling'), seat, open: z.array(place), until: z.number() }),
  /** In real time: everyone's about to begin. */
  z.object({ kind: z.literal('ready'), until: z.number() }),
  /** In real time: everyone plays, each at a try of their own. */
  z.object({
    kind: z.literal('rush'),
    tries: z.array(z.object({ seat, open: z.array(place), until: z.number().nullable() })),
  }),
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
  /** With special cards: the groups that are found, by their face, the last one last; and who's to miss a turn. */
  got: z.exactOptional(z.array(z.string())),
  missing: z.exactOptional(z.array(seat)),
  phase,
});
export type MnemoState = z.infer<typeof mnemoState>;

const mnemoMove = z.discriminatedUnion('kind', [
  /** Or choose it, when what there is to do is choose. */
  z.strictObject({ kind: z.literal('turnOver'), card: place }),
  /** Done peeking. */
  z.strictObject({ kind: z.literal('seen') }),
]);
export type MnemoMove = z.infer<typeof mnemoMove>;

export type MnemoEvent =
  | { readonly kind: 'dealt'; readonly round: number }
  | { readonly kind: 'turn'; readonly seat: SeatId }
  /** Everyone, at once. */
  | { readonly kind: 'go' }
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
  | {
      readonly kind: 'special';
      readonly seat: SeatId;
      readonly card: number;
      readonly special: Special;
    }
  /** A group is nobody's again. */
  | { readonly kind: 'lost'; readonly seat: SeatId; readonly cards: readonly number[] }
  | { readonly kind: 'peeking'; readonly seat: SeatId; readonly cards: readonly number[] }
  | {
      readonly kind: 'stolen';
      readonly seat: SeatId;
      readonly from: SeatId;
      readonly cards: readonly number[];
    }
  | { readonly kind: 'skipped'; readonly seat: SeatId }
  | { readonly kind: 'shuffling' }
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
    /** Of a special card, who turned it over: it's used up. */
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
    /** Their next turn isn't going to be. */
    readonly misses: boolean;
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
  const found = state.cards
    .filter(({ face, finder }) => finder === id && specialOf(face) === null)
    .map(({ face }) => face);
  return found.length - new Set(found).size;
};

const deal = (config: MnemoConfig, { random }: Moment): MnemoState['cards'] => {
  const pictures = random.shuffle(decks[config.deck].pictures);
  return random
    .shuffle([
      ...sizesOf(config).flatMap((size, group) =>
        Array.from({ length: size }, () => pictures[group]?.id ?? ''),
      ),
      ...specialsOf(config).map(faceOf),
    ])
    .map((face) => ({ face, finder: null }));
};

const turnOf = (
  state: MnemoState,
  id: SeatId,
  { now }: Moment,
  open: readonly number[] = [],
): MnemoState['phase'] => ({
  kind: 'turn',
  seat: id,
  open: [...open],
  until: state.config.turnSeconds === null ? null : now + state.config.turnSeconds * 1000,
});

const after = (state: MnemoState, id: SeatId): SeatId | null =>
  nextInTurn(state.seats, state.seats.indexOf(id), (other) => !state.gone.includes(other));

/** What a round begins with, besides its cards: nothing has moved yet, and nobody has got anything. */
const fresh = ({ living, special }: MnemoConfig): Pick<MnemoState, 'calm' | 'got' | 'missing'> => ({
  ...(living ? { calm: 0 } : {}),
  ...(special ? { got: [], missing: [] } : {}),
});

/** How a round begins: with somebody's turn, or with everyone getting ready. */
const begin = (state: MnemoState, opener: SeatId, at: Moment): Told =>
  state.config.realTime
    ? { state: { ...state, phase: { kind: 'ready', until: at.now + READY_MS } }, events: [] }
    : {
        state: { ...state, phase: turnOf(state, opener, at) },
        events: [{ kind: 'turn', seat: opener }],
      };

/** Whose turn is next, past those who miss theirs. Null if there's nobody. */
const nextOf = (
  state: MnemoState,
  from: SeatId,
): { next: SeatId | null; skipped: SeatId[]; missing: SeatId[] } => {
  const missing = [...(state.missing ?? [])];
  const skipped: SeatId[] = [];
  let next = after(state, from);
  while (next !== null && missing.includes(next)) {
    missing.splice(missing.indexOf(next), 1);
    skipped.push(next);
    next = after(state, next);
  }
  return { next, skipped, missing };
};

/** The turn moves on, and whatever was open closes. On a living board, something may move first. */
const pass = (before: MnemoState, from: SeatId, open: readonly number[], at: Moment): Told => {
  const { next, skipped, missing } = nextOf(before, from);
  if (next === null) {
    return { state: { ...before, phase: { kind: 'over' } }, events: [] };
  }
  const state: MnemoState = before.missing ? { ...before, missing } : before;
  const closed: MnemoEvent[] = [
    ...(open.length > 0 ? [{ kind: 'closed' as const, cards: open }] : []),
    ...skipped.map((seat) => ({ kind: 'skipped' as const, seat })),
  ];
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

/** The turn goes on where it was, with its clock started anew. */
const goOn = (state: MnemoState, id: SeatId, open: readonly number[], at: Moment): MnemoState => ({
  ...state,
  phase: turnOf(state, id, at, open),
});

/** The jokers among the cards that are open: nothing else that's special stays open. */
const jokersIn = ({ cards }: MnemoState, open: readonly number[]): number[] =>
  open.filter((index) => specialOf(cards[index]?.face) !== null);

/** Where the cards nobody has turned over yet are. */
const downIn = ({ cards }: MnemoState, open: readonly number[]): number[] =>
  cards.flatMap(({ finder }, index) => (finder === null && !open.includes(index) ? [index] : []));

const placesOf = ({ cards }: MnemoState, face: string): number[] =>
  cards.flatMap((card, index) => (card.face === face ? [index] : []));

/** Those cards are somebody's, or nobody's. */
const give = (
  cards: MnemoState['cards'],
  places: readonly number[],
  finder: SeatId | null,
): MnemoState['cards'] =>
  cards.map((card, index) => (places.includes(index) ? { ...card, finder } : card));

/** A group somebody else found. */
const canSteal = ({ face, finder }: MnemoState['cards'][number], id: SeatId): boolean =>
  finder !== null && finder !== id && specialOf(face) === null;

/** What a group that changes hands does to the list of them. */
const gotLast = ({ got }: MnemoState, face: string): Pick<MnemoState, 'got'> =>
  got ? { got: [...got.filter((other) => other !== face), face] } : {};

/** A whole group is found, with whatever jokers helped. Whoever finds one goes again, until there are none left. */
const find = (
  state: MnemoState,
  id: SeatId,
  face: string,
  jokers: readonly number[],
  at: Moment,
): Told => {
  const cards = placesOf(state, face);
  return foundBy(
    {
      ...state,
      cards: give(state.cards, [...cards, ...jokers], id),
      ...gotLast(state, face),
      phase: turnOf(state, id, at),
    },
    id,
    cards,
    at,
  );
};

/** A group has just been found. If it was the last one, that's the round. */
const foundBy = (found: MnemoState, id: SeatId, cards: readonly number[], at: Moment): Told => {
  const events: MnemoEvent[] = [{ kind: 'found', seat: id, cards }];
  if (found.cards.some((card) => card.finder === null && specialOf(card.face) === null)) {
    return { state: found, events };
  }
  const ended = endRound(found, at);
  return { state: ended.state, events: [...events, ...ended.events] };
};

/**
 * In real time, somebody turns a card over. Whoever is late, because another was faster or their own last one was a
 * miss, has done nothing wrong: they're refused without a word.
 */
const rush = (state: MnemoState, id: SeatId, index: number, at: Moment): Told | Refusal => {
  const { cards, phase: now } = state;
  const card = cards[index];
  if (
    now.kind !== 'rush' ||
    !card ||
    card.finder !== null ||
    openIn(now.tries).includes(index) ||
    !mnemo.free(state).includes(id)
  ) {
    return { refused: 'tooLate' };
  }
  const turned = turnOver(
    cards.map(({ face }) => face),
    now.tries,
    id,
    index,
    at.now,
  );
  const next: MnemoState = { ...state, phase: { kind: 'rush', tries: turned.tries } };
  const event: MnemoEvent = {
    kind: 'turnedOver',
    seat: id,
    card: index,
    face: card.face,
    size: sizeOf(state, card.face),
  };
  if (turned.kind === 'found') {
    const found = foundBy({ ...next, cards: give(cards, turned.cards, id) }, id, turned.cards, at);
    return { state: found.state, events: [event, ...found.events] };
  }
  return {
    state: next,
    events:
      turned.kind === 'missed'
        ? [event, { kind: 'missed', seat: id, cards: turned.cards }]
        : [event],
  };
};

/** The cards that are face down, in any other order. */
const shuffled = (state: MnemoState, open: readonly number[], { random }: Moment): MnemoState => {
  const down = downIn(state, open);
  const faces = random.shuffle(down.map((index) => state.cards[index]?.face ?? ''));
  const dealt = new Map(down.map((index, order) => [index, faces[order] ?? '']));
  return {
    ...state,
    cards: state.cards.map((card, index) => ({ ...card, face: dealt.get(index) ?? card.face })),
  };
};

/** Everyone has read what the special card does: it does it. */
const work = (
  state: MnemoState,
  { seat: id, open, card }: Extract<MnemoState['phase'], { kind: 'special' }>,
  at: Moment,
): Told => {
  const on = goOn(state, id, open, at);
  const until = mnemo.deadline(on);
  switch (specialOf(state.cards[card]?.face)) {
    case 'bomb': {
      const face = state.got?.findLast((each) =>
        state.cards.some((other) => other.face === each && other.finder === id),
      );
      if (face === undefined) {
        return pass(state, id, open, at);
      }
      const cards = placesOf(state, face);
      const passed = pass(
        {
          ...state,
          cards: give(state.cards, cards, null),
          got: (state.got ?? []).filter((each) => each !== face),
        },
        id,
        open,
        at,
      );
      return { state: passed.state, events: [{ kind: 'lost', seat: id, cards }, ...passed.events] };
    }
    case 'joker': {
      const mate = open
        .map((index) => state.cards[index]?.face ?? '')
        .find((face) => !specialOf(face));
      // By itself, it waits for the next card.
      return mate === undefined
        ? { state: on, events: [] }
        : find(state, id, mate, jokersIn(state, open), at);
    }
    case 'peek':
      return {
        state: { ...state, phase: { kind: 'peek', seat: id, open, chosen: [], until } },
        events: [],
      };
    case 'steal':
      return {
        state: state.cards.some((other) => canSteal(other, id))
          ? { ...state, phase: { kind: 'steal', seat: id, open, until } }
          : on,
        events: [],
      };
    case 'skip': {
      const next = after(state, id);
      return {
        state: next === null ? on : { ...on, missing: [...(on.missing ?? []), next] },
        events: [],
      };
    }
    case 'shuffle':
      return {
        state: {
          ...state,
          phase: { kind: 'shuffling', seat: id, open, until: at.now + SHUFFLE_MS },
        },
        events: [{ kind: 'shuffling' }],
      };
    case null:
      return { state: on, events: [] };
  }
};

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
  const begun = begin(
    { ...state, round, opener, cards: deal(state.config, at), ...fresh(state.config) },
    opener,
    at,
  );
  return { state: begun.state, events: [{ kind: 'dealt', round }, ...begun.events] };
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
      ...fresh(config),
      phase: { kind: 'over' },
    };
    const begun = begin(state, opener, at);
    return { state: begun.state, events: [{ kind: 'dealt', round: 1 }, ...begun.events] };
  },

  play(state, id, move, at) {
    if (state.config.realTime) {
      return move.kind === 'turnOver' ? rush(state, id, move.card, at) : { refused: 'notNow' };
    }
    const { phase: now } = state;
    if (!('open' in now) || !mnemo.waiting(state).includes(id)) {
      return { refused: 'notYourTurn' };
    }
    if (now.kind === 'peeking' || move.kind === 'seen') {
      return now.kind === 'peeking' && move.kind === 'seen'
        ? { state: goOn(state, id, now.open, at), events: [] }
        : { refused: 'notNow' };
    }
    const card = state.cards[move.card];
    if (now.kind === 'steal') {
      if (!card || card.finder === null || !canSteal(card, id)) {
        return { refused: 'notThatCard' };
      }
      const cards = placesOf(state, card.face);
      return {
        state: goOn(
          { ...state, cards: give(state.cards, cards, id), ...gotLast(state, card.face) },
          id,
          now.open,
          at,
        ),
        events: [{ kind: 'stolen', seat: id, from: card.finder, cards }],
      };
    }
    const taken = now.kind === 'peek' ? [...now.open, ...now.chosen] : now.open;
    if (!card || card.finder !== null || taken.includes(move.card)) {
      return { refused: 'notThatCard' };
    }
    if (now.kind === 'peek') {
      const chosen = [...now.chosen, move.card];
      // Two, or the only one there is.
      return chosen.length < Math.min(PEEKS, downIn(state, now.open).length)
        ? { state: { ...state, phase: { ...now, chosen } }, events: [] }
        : {
            state: {
              ...state,
              phase: { kind: 'peeking', seat: id, open: now.open, chosen, until: at.now + PEEK_MS },
            },
            events: [{ kind: 'peeking', seat: id, cards: chosen }],
          };
    }
    const special = specialOf(card.face);
    if (special) {
      // A joker is open like any other, until it finds its group. The rest are used up from now on.
      const isJoker = special === 'joker';
      return {
        state: {
          ...state,
          cards: isJoker ? state.cards : give(state.cards, [move.card], id),
          phase: {
            kind: 'special',
            seat: id,
            open: isJoker ? [...now.open, move.card] : now.open,
            card: move.card,
            until: at.now + SPECIAL_MS,
          },
        },
        events: [{ kind: 'special', seat: id, card: move.card, special }],
      };
    }
    const open = [...now.open, move.card];
    const size = sizeOf(state, card.face);
    const turned: MnemoEvent = {
      kind: 'turnedOver',
      seat: id,
      card: move.card,
      face: card.face,
      size,
    };

    const jokers = jokersIn(state, open);
    if (jokers.length > 0) {
      const found = find(state, id, card.face, jokers, at);
      return { state: found.state, events: [turned, ...found.events] };
    }
    if (open.some((other) => state.cards[other]?.face !== card.face)) {
      return {
        state: { ...state, phase: { kind: 'miss', seat: id, open, until: at.now + MISS_MS } },
        events: [turned, { kind: 'missed', seat: id, cards: open }],
      };
    }
    if (open.length < size) {
      return { state: { ...state, phase: { ...now, open } }, events: [turned] };
    }
    const found = find(state, id, card.face, [], at);
    return { state: found.state, events: [turned, ...found.events] };
  },

  waiting: ({ phase: now }) =>
    now.kind === 'turn' || now.kind === 'peek' || now.kind === 'peeking' || now.kind === 'steal'
      ? [now.seat]
      : [],
  free: (state) => {
    const { phase: now } = state;
    return now.kind === 'rush' ? playing(state).filter((id) => !isStopped(now.tries, id)) : [];
  },
  deadline({ phase: now }) {
    if (now.kind === 'rush') {
      const stops = now.tries.flatMap(({ until }) => (until === null ? [] : [until]));
      return stops.length > 0 ? Math.min(...stops) : null;
    }
    return now.kind === 'over' ? null : now.until;
  },

  timeout(state, at) {
    switch (state.phase.kind) {
      case 'turn':
      case 'miss':
      case 'peek':
      case 'steal':
        return pass(state, state.phase.seat, state.phase.open, at);
      case 'moving':
        return settle(state, state.phase.seat, state.phase.move, at);
      case 'special':
        return work(state, state.phase, at);
      case 'peeking':
        return { state: goOn(state, state.phase.seat, state.phase.open, at), events: [] };
      case 'shuffling': {
        const { seat: id, open } = state.phase;
        return { state: goOn(shuffled(state, open, at), id, open, at), events: [] };
      }
      case 'ready':
        return {
          state: { ...state, phase: { kind: 'rush', tries: [] } },
          events: [{ kind: 'go' }],
        };
      case 'rush': {
        // Whoever has been stopped for long enough goes on, with nothing open.
        const { tries } = state.phase;
        const isDone = ({ until }: (typeof tries)[number]): boolean =>
          until !== null && until <= at.now;
        const cards = openIn(tries.filter(isDone));
        return {
          state: {
            ...state,
            phase: { kind: 'rush', tries: tries.filter((each) => !isDone(each)) },
          },
          events: cards.length > 0 ? [{ kind: 'closed', cards }] : [],
        };
      }
      case 'roundOver':
        return nextRound(state, at);
      case 'over':
        return { state, events: [] };
    }
  },

  skip(state, id, at) {
    return 'open' in state.phase && mnemo.waiting(state).includes(id)
      ? pass(state, id, state.phase.open, at)
      : { state, events: [] };
  },

  leave(state, id, at) {
    if (state.gone.includes(id) || state.phase.kind === 'over') {
      return { state, events: [] };
    }
    const left: MnemoState = {
      ...state,
      gone: [...state.gone, id],
      ...(state.missing ? { missing: state.missing.filter((other) => other !== id) } : {}),
    };
    const events: MnemoEvent[] = [{ kind: 'left', seat: id }];
    if (playing(left).length < 2) {
      return { state: { ...left, phase: { kind: 'over' } }, events };
    }
    if (left.phase.kind === 'rush') {
      const { tries } = left.phase;
      const cards = openIn(tries.filter((each) => each.seat === id));
      return {
        state: {
          ...left,
          phase: { kind: 'rush', tries: tries.filter((each) => each.seat !== id) },
        },
        events: cards.length > 0 ? [...events, { kind: 'closed', cards }] : events,
      };
    }
    if ('open' in left.phase && left.phase.kind !== 'miss' && left.phase.seat === id) {
      // Whatever they were at is left there, but for cards already on the move.
      const { kind, open } = left.phase;
      const passed = pass(kind === 'shuffling' ? shuffled(left, open, at) : left, id, open, at);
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

  view(state, viewer) {
    const { phase: now } = state;
    const open = now.kind === 'rush' ? openIn(now.tries) : 'open' in now ? now.open : [];
    // The only thing on this board that isn't for everyone.
    const peeked = now.kind === 'peeking' && viewer.seats.includes(now.seat) ? now.chosen : [];
    return {
      rows: state.config.rows,
      columns: state.config.columns,
      group: state.config.group,
      deck: state.config.deck,
      match: state.config.match,
      round: state.round,
      cards: state.cards.map(({ face, finder }, index) =>
        finder !== null || open.includes(index) || peeked.includes(index)
          ? { face, size: specialOf(face) ? null : sizeOf(state, face), finder }
          : { face: null, size: null, finder },
      ),
      phase: state.phase,
      players: state.seats.map((id) => ({
        seat: id,
        gone: state.gone.includes(id),
        round: roundPoints(state, id),
        points: state.points[id] ?? 0,
        wins: state.wins[id] ?? 0,
        misses: state.missing?.includes(id) ?? false,
      })),
    };
  },

  // Everybody looks at the same board, so everybody sees the same things happen.
  seen: (event) => event,
};
