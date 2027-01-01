import type { Game, Moment, Refusal, SeatId, Step } from '@playtypus/engine/game';

import { rank } from '@playtypus/engine/game';
import { clues } from '@playtypus/pictures/clues';
import { decks } from '@playtypus/pictures/decks';
import { z } from 'zod';

import { type IncognitoConfig, incognitoConfig, incognitoPresets, limits } from './config.js';

/** How many pictures there are to choose a clue from, and to guess the secret from. */
export const OFFER = 12;
export const OPTIONS = 8;
/** How long everyone sees who voted for whom, before knowing if they were right. */
export const COUNTED_MS = 4_000;
/** How long everyone sees who it was and what it was. */
export const TOLD_MS = 9_000;

const seat = z.string();
const until = z.number().nullable();
/** Null for nobody: they can't agree, or weren't there. */
const votes = z.record(seat, seat.nullable());

const ending = {
  /**
   * They weren't caught; they were, and guessed the secret; they were, and didn't. Null, nobody scores: whoever was
   * incognito has left, or too many of the others.
   */
  outcome: z.enum(['away', 'guessed', 'failed']).nullable(),
  /** Who most voted for. */
  caught: seat.nullable(),
  /** What they said it was, if they had to. */
  guess: z.string().nullable(),
  votes,
};

const incognitoState = z.object({
  config: incognitoConfig,
  seats: z.array(seat),
  gone: z.array(seat),
  points: z.record(seat, z.number().int()),
  /** From 1. */
  round: z.number().int(),
  /** Who gives clues, first to last. */
  order: z.array(seat),
  /**
   * What the secret could be, for whoever has to guess. The secret is one of them, drawn at the same time and from them:
   * neither their order nor which they are says anything of it.
   */
  options: z.array(z.string()),
  secret: z.string(),
  /** Who doesn't know it. */
  incognito: seat,
  /** Those of this round, in order. */
  given: z.array(
    z.object({
      seat,
      /** Null if it was said aloud, or there was none. */
      picture: z.string().nullable(),
      /** Whoever isn't there, or runs out of time, gives none. */
      isGiven: z.boolean(),
    }),
  ),
  phase: z.discriminatedUnion('kind', [
    /** Everyone looks at the secret, each on their own. */
    z.object({ kind: z.literal('looking'), seen: z.array(seat) }),
    z.object({
      kind: z.literal('clue'),
      seat,
      lap: z.number().int(),
      /** What they can choose from, if clues are pictures: any, whatever the secret is. */
      offer: z.array(z.string()),
      until,
    }),
    z.object({ kind: z.literal('vote'), votes, until }),
    z.object({
      kind: z.literal('counted'),
      votes,
      caught: seat.nullable(),
      until: z.number(),
    }),
    /** They've been caught: what's the secret? */
    z.object({ kind: z.literal('lastChance'), votes, until }),
    z.object({ kind: z.literal('told'), ...ending, until: z.number() }),
    z.object({ kind: z.literal('over'), ...ending }),
  ]),
});
export type IncognitoState = z.infer<typeof incognitoState>;
export type Outcome = z.infer<typeof ending.outcome>;
type Phase = IncognitoState['phase'];
type Votes = z.infer<typeof votes>;

const incognitoMove = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('seen') }),
  z.strictObject({ kind: z.literal('said') }),
  z.strictObject({ kind: z.literal('clue'), picture: z.string() }),
  z.strictObject({ kind: z.literal('vote'), for: seat.nullable() }),
  z.strictObject({ kind: z.literal('guess'), picture: z.string() }),
]);
export type IncognitoMove = z.infer<typeof incognitoMove>;

export type IncognitoEvent =
  | { readonly kind: 'round'; readonly round: number }
  | { readonly kind: 'turn'; readonly seat: SeatId; readonly lap: number }
  | { readonly kind: 'clue'; readonly seat: SeatId; readonly picture: string | null }
  | { readonly kind: 'vote' }
  | { readonly kind: 'voted'; readonly seat: SeatId }
  | { readonly kind: 'counted'; readonly caught: SeatId | null }
  | { readonly kind: 'lastChance'; readonly seat: SeatId }
  | {
      readonly kind: 'told';
      readonly outcome: Outcome;
      readonly incognito: SeatId;
      readonly secret: string;
    }
  | { readonly kind: 'left'; readonly seat: SeatId };

export interface IncognitoView {
  readonly clues: IncognitoConfig['clues'];
  readonly deck: IncognitoConfig['deck'];
  readonly laps: number;
  readonly round: number;
  readonly rounds: number;
  readonly order: readonly SeatId[];
  /** The viewer's own: the secret, or null for whoever is incognito. */
  readonly cards: Readonly<Record<SeatId, string | null>>;
  readonly given: IncognitoState['given'];
  readonly phase:
    | { readonly kind: 'looking'; readonly seen: readonly SeatId[] }
    | {
        readonly kind: 'clue';
        readonly seat: SeatId;
        readonly lap: number;
        /** For whoever has to choose. The others' aren't secret, only of no use. */
        readonly offer: readonly string[];
        readonly until: number | null;
      }
    | {
        readonly kind: 'vote';
        /** Who has voted, and nobody's vote but the viewer's own. */
        readonly voted: readonly SeatId[];
        readonly mine: Votes;
        readonly until: number | null;
      }
    | Extract<Phase, { kind: 'counted' }>
    | {
        readonly kind: 'lastChance';
        readonly votes: Votes;
        readonly options: readonly string[];
        readonly until: number | null;
      }
    | Extract<Phase, { kind: 'told' | 'over' }>;
  /** Once they've been caught, or it's been told, everyone knows who it was. */
  readonly incognito: SeatId | null;
  /** And what it was, once it's been told. */
  readonly secret: string | null;
  readonly players: readonly {
    readonly seat: SeatId;
    readonly gone: boolean;
    readonly points: number;
  }[];
}

type Told = Step<IncognitoState, IncognitoEvent>;

const playing = (state: IncognitoState): SeatId[] =>
  state.seats.filter((id) => !state.gone.includes(id));

const untilOf = ({ config }: IncognitoState, { now }: Moment): number | null =>
  config.seconds === null ? null : now + config.seconds * 1_000;

/** Another secret, and somebody who doesn't know it: it can be anybody, whoever it was before. */
const newRound = (state: IncognitoState, { random }: Moment): Told => {
  const options = random
    .shuffle(decks[state.config.deck].pictures.map(({ id }) => id))
    .slice(0, OPTIONS);
  const there = playing(state);
  const first = random.int(0, there.length - 1);
  const round = state.round + 1;
  return {
    state: {
      ...state,
      round,
      order: [...there.slice(first), ...there.slice(0, first)],
      options,
      secret: random.pick(options),
      incognito: random.pick(there),
      given: [],
      phase: { kind: 'looking', seen: [] },
    },
    events: [{ kind: 'round', round }],
  };
};

const startVote = (state: IncognitoState, at: Moment): Told => ({
  state: { ...state, phase: { kind: 'vote', votes: {}, until: untilOf(state, at) } },
  events: [{ kind: 'vote' }],
});

/** Whoever gives a clue after that one, or the vote if that was the last. */
const goOn = (
  state: IncognitoState,
  after: { seat: SeatId; lap: number } | null,
  at: Moment,
): Told => {
  const turns = Array.from({ length: state.config.laps }, (_, lap) =>
    state.order.map((id) => ({ seat: id, lap: lap + 1 })),
  ).flat();
  const last = after
    ? turns.findIndex(({ seat: id, lap }) => id === after.seat && lap === after.lap)
    : -1;
  const next = turns.slice(last + 1).find(({ seat: id }) => !state.gone.includes(id));
  if (!next) {
    return startVote(state, at);
  }
  const used = state.given.map(({ picture }) => picture);
  const offer =
    state.config.clues === 'pictures'
      ? at.random
          .shuffle(clues.map(({ id }) => id).filter((id) => !used.includes(id)))
          .slice(0, OFFER)
      : [];
  return {
    state: { ...state, phase: { kind: 'clue', ...next, offer, until: untilOf(state, at) } },
    events: [{ kind: 'turn', ...next }],
  };
};

const see = (state: IncognitoState, seen: SeatId[], at: Moment): Told =>
  playing(state).every((id) => seen.includes(id))
    ? goOn(state, null, at)
    : { state: { ...state, phase: { kind: 'looking', seen } }, events: [] };

/** Whoever's turn it is gives a clue, or doesn't. */
const give = (
  state: IncognitoState,
  turn: Extract<Phase, { kind: 'clue' }>,
  clue: { picture: string | null; isGiven: boolean },
  at: Moment,
): Told => {
  const next = goOn({ ...state, given: [...state.given, { seat: turn.seat, ...clue }] }, turn, at);
  const said: IncognitoEvent = { kind: 'clue', seat: turn.seat, picture: clue.picture };
  return { state: next.state, events: clue.isGiven ? [said, ...next.events] : next.events };
};

/** Who most voted for: with a tie, or no votes, nobody. */
const most = (all: Votes): SeatId | null => {
  const counts = new Map<SeatId, number>();
  for (const id of Object.values(all)) {
    if (id !== null) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  const best = Math.max(0, ...counts.values());
  const top = [...counts].filter(([, count]) => count === best);
  return top.length === 1 ? (top[0]?.[0] ?? null) : null;
};

const vote = (state: IncognitoState, all: Votes, deadline: number | null, at: Moment): Told => {
  if (playing(state).some((id) => all[id] === undefined)) {
    return {
      state: { ...state, phase: { kind: 'vote', votes: all, until: deadline } },
      events: [],
    };
  }
  const caught = most(all);
  return {
    state: {
      ...state,
      phase: { kind: 'counted', votes: all, caught, until: at.now + COUNTED_MS },
    },
    events: [{ kind: 'counted', caught }],
  };
};

/** Two points for getting away, one for guessing, or one for each of the others. */
export const gainOf = (outcome: Outcome, isIncognito: boolean): number => {
  switch (outcome) {
    case 'away':
      return isIncognito ? 2 : 0;
    case 'guessed':
      return isIncognito ? 1 : 0;
    case 'failed':
      return isIncognito ? 0 : 1;
    case null:
      return 0;
  }
};

/** Who it was, what it was, and the points. */
const tell = (
  state: IncognitoState,
  end: Omit<Extract<Phase, { kind: 'over' }>, 'kind'>,
  at: Moment,
): Told => {
  const { incognito, secret } = state;
  const points = Object.fromEntries(
    state.seats.map((id) => [
      id,
      (state.points[id] ?? 0) +
        (state.gone.includes(id) ? 0 : gainOf(end.outcome, id === incognito)),
    ]),
  );
  return {
    state: { ...state, points, phase: { kind: 'told', ...end, until: at.now + TOLD_MS } },
    events: [{ kind: 'told', outcome: end.outcome, incognito, secret }],
  };
};

const guess = (state: IncognitoState, all: Votes, picture: string | null, at: Moment): Told =>
  tell(
    state,
    {
      outcome: picture === state.secret ? 'guessed' : 'failed',
      caught: state.incognito,
      guess: picture,
      votes: all,
    },
    at,
  );

const isKnown = ({ phase }: IncognitoState): boolean =>
  phase.kind === 'told' || phase.kind === 'over';

export const incognito: Game<
  IncognitoConfig,
  IncognitoState,
  IncognitoMove,
  IncognitoView,
  IncognitoEvent
> = {
  id: 'incognito',
  version: 1,
  config: incognitoConfig,
  presets: incognitoPresets,
  state: incognitoState,
  move: incognitoMove,
  // On a shared phone each looks at the secret when it's their turn to hold it.
  seating: () => ({ ...limits.players, oneDeviceEach: false }),

  setup: (config, seats, at) =>
    newRound(
      {
        config,
        seats: [...seats],
        gone: [],
        points: Object.fromEntries(seats.map((id) => [id, 0])),
        round: 0,
        order: [],
        options: [],
        secret: '',
        incognito: '',
        given: [],
        phase: { kind: 'looking', seen: [] },
      },
      at,
    ),

  play(state, id, move, at): Told | Refusal {
    const { phase } = state;
    if (![...incognito.waiting(state), ...incognito.free(state)].includes(id)) {
      return { refused: 'notYourTurn' };
    }
    if (phase.kind === 'looking' && move.kind === 'seen') {
      return see(state, [...phase.seen, id], at);
    }
    if (phase.kind === 'clue' && move.kind === 'said' && state.config.clues === 'aloud') {
      return give(state, phase, { picture: null, isGiven: true }, at);
    }
    if (phase.kind === 'clue' && move.kind === 'clue' && phase.offer.includes(move.picture)) {
      return give(state, phase, { picture: move.picture, isGiven: true }, at);
    }
    if (
      phase.kind === 'vote' &&
      move.kind === 'vote' &&
      move.for !== id &&
      (move.for === null || playing(state).includes(move.for))
    ) {
      const isNew = phase.votes[id] === undefined;
      const told = vote(state, { ...phase.votes, [id]: move.for }, phase.until, at);
      return isNew
        ? { state: told.state, events: [{ kind: 'voted', seat: id }, ...told.events] }
        : told;
    }
    if (
      phase.kind === 'lastChance' &&
      move.kind === 'guess' &&
      state.options.includes(move.picture)
    ) {
      return guess(state, phase.votes, move.picture, at);
    }
    return { refused: 'notAMove' };
  },

  waiting(state) {
    const { phase } = state;
    switch (phase.kind) {
      case 'looking':
        return playing(state).filter((id) => !phase.seen.includes(id));
      case 'clue':
        return [phase.seat];
      case 'vote':
        return playing(state).filter((id) => phase.votes[id] === undefined);
      case 'lastChance':
        return [state.incognito];
      default:
        return [];
    }
  },
  /** Until everyone has voted, they can change their minds. */
  free(state) {
    const { phase } = state;
    return phase.kind === 'vote'
      ? playing(state).filter((id) => phase.votes[id] !== undefined)
      : [];
  },
  deadline: ({ phase }) => ('until' in phase ? phase.until : null),

  timeout(state, at) {
    const { phase } = state;
    switch (phase.kind) {
      case 'clue':
        return give(state, phase, { picture: null, isGiven: false }, at);
      case 'vote':
        return vote(
          state,
          Object.fromEntries(playing(state).map((id) => [id, phase.votes[id] ?? null])),
          null,
          at,
        );
      case 'counted':
        return phase.caught === state.incognito
          ? {
              state: {
                ...state,
                phase: { kind: 'lastChance', votes: phase.votes, until: untilOf(state, at) },
              },
              events: [{ kind: 'lastChance', seat: state.incognito }],
            }
          : tell(
              state,
              { outcome: 'away', caught: phase.caught, guess: null, votes: phase.votes },
              at,
            );
      case 'lastChance':
        return guess(state, phase.votes, null, at);
      case 'told': {
        const { until: _, ...end } = phase;
        return state.round < state.config.rounds
          ? newRound(state, at)
          : { state: { ...state, phase: { ...end, kind: 'over' } }, events: [] };
      }
      default:
        return { state, events: [] };
    }
  },

  skip(state, id, at) {
    const { phase } = state;
    if (!incognito.waiting(state).includes(id)) {
      return { state, events: [] };
    }
    switch (phase.kind) {
      case 'looking':
        return see(state, [...phase.seen, id], at);
      case 'vote':
        return vote(state, { ...phase.votes, [id]: null }, phase.until, at);
      default:
        return incognito.timeout(state, at);
    }
  },

  leave(state, id, at) {
    const { phase } = state;
    if (state.gone.includes(id) || phase.kind === 'over') {
      return { state, events: [] };
    }
    const left: IncognitoState = { ...state, gone: [...state.gone, id] };
    const events: IncognitoEvent[] = [{ kind: 'left', seat: id }];
    const and = (told: Told): Told => ({
      state: told.state,
      events: [...events, ...told.events],
    });
    const nobody = { outcome: null, caught: null, guess: null, votes: {} };
    if (playing(left).length < limits.players.min) {
      const end = phase.kind === 'told' ? phase : nobody;
      const { outcome, caught, guess: said, votes: all } = end;
      return {
        state: { ...left, phase: { kind: 'over', outcome, caught, guess: said, votes: all } },
        events,
      };
    }
    if (id === state.incognito && phase.kind !== 'told') {
      return and(tell(left, nobody, at));
    }
    switch (phase.kind) {
      case 'looking':
        return and(see(left, phase.seen, at));
      case 'clue':
        return phase.seat === id ? and(goOn(left, phase, at)) : { state: left, events };
      case 'vote':
        // Everyone votes again: to take back only the votes for them would say whose those were.
        return { state: { ...left, phase: { ...phase, votes: {} } }, events };
      default:
        return { state: left, events };
    }
  },

  result(state) {
    if (state.phase.kind !== 'over') {
      return null;
    }
    const places = rank(playing(state), (a, b) => (state.points[b] ?? 0) - (state.points[a] ?? 0));
    return state.gone.length > 0 ? [...places, state.gone] : places;
  },

  view(state, viewer) {
    const { phase } = state;
    const mine = playing(state).filter((id) => viewer.seats.includes(id));
    const shown = (): IncognitoView['phase'] => {
      switch (phase.kind) {
        case 'clue':
          return { ...phase, offer: mine.includes(phase.seat) ? phase.offer : [] };
        case 'vote':
          return {
            kind: 'vote',
            voted: playing(state).filter((id) => phase.votes[id] !== undefined),
            mine: Object.fromEntries(
              Object.entries(phase.votes).filter(([id]) => mine.includes(id)),
            ),
            until: phase.until,
          };
        case 'lastChance':
          return { ...phase, options: state.options };
        default:
          return phase;
      }
    };
    return {
      clues: state.config.clues,
      deck: state.config.deck,
      laps: state.config.laps,
      round: state.round,
      rounds: state.config.rounds,
      order: state.order,
      cards: Object.fromEntries(
        mine.map((id) => [id, id === state.incognito ? null : state.secret]),
      ),
      given: state.given,
      phase: shown(),
      incognito: isKnown(state) || phase.kind === 'lastChance' ? state.incognito : null,
      secret: isKnown(state) ? state.secret : null,
      players: state.seats.map((id) => ({
        seat: id,
        gone: state.gone.includes(id),
        points: state.points[id] ?? 0,
      })),
    };
  },

  // What each event says is in everyone's view by then.
  seen: (event) => event,
};
