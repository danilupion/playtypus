import type { Game, Moment, SeatId, Step } from '@playtypus/engine/game';

import { z } from 'zod';

export const THROW_MS = 10_000;
/** How long everyone's hands stay on the table. */
export const REVEAL_MS = 3_000;
/** After so many throws in a row with nobody losing, chance decides. */
export const DRAWS = 5;
/** Two people meet at the best of three. */
export const WINS = 2;

export const hands = ['rock', 'paper', 'scissors', 'lizard', 'spock'] as const;
export type Hand = (typeof hands)[number];

/** Each hand and the ones it beats. The classic three are the first three. */
export const beats: Readonly<Record<Hand, readonly Hand[]>> = {
  rock: ['scissors', 'lizard'],
  paper: ['rock', 'spock'],
  scissors: ['paper', 'lizard'],
  lizard: ['spock', 'paper'],
  spock: ['scissors', 'rock'],
};

const knockoutConfig = z.strictObject({
  hands: z.enum(['classic', 'spock']),
  meet: z.enum(['together', 'duels']),
});
export type KnockoutConfig = z.infer<typeof knockoutConfig>;

const seat = z.string();
const hand = z.enum(hands);

/** People who throw against each other: a pair, or everyone left. */
const table = z.object({
  seats: z.array(seat),
  /** Between two, throws won. */
  wins: z.record(seat, z.number().int()),
  draws: z.number().int(),
});
type Table = z.infer<typeof table>;

/** What came of a table's last throw. */
const outcome = z.object({
  /** Null for whoever didn't throw. */
  hands: z.record(seat, hand.nullable()),
  /** They lost this throw: they're out, or a point behind. */
  lost: z.array(seat),
  byChance: z.boolean(),
});

const knockoutState = z.object({
  config: knockoutConfig,
  seats: z.array(seat),
  /** Out, first to last; those who fell together, or in the same round of duels, share a place. */
  out: z.array(z.array(seat)),
  /** How many places were taken when everyone last sat down. */
  outBefore: z.number().int(),
  gone: z.array(seat),
  /** With an odd number of duellists, one goes through. */
  resting: seat.nullable(),
  tables: z.array(table),
  phase: z.discriminatedUnion('kind', [
    /** Null for whoever isn't going to throw this time. */
    z.object({
      kind: z.literal('throw'),
      thrown: z.record(seat, hand.nullable()),
      until: z.number(),
    }),
    z.object({ kind: z.literal('reveal'), outcomes: z.array(outcome), until: z.number() }),
    z.object({ kind: z.literal('over'), outcomes: z.array(outcome) }),
  ]),
});
export type KnockoutState = z.infer<typeof knockoutState>;
type Outcome = z.infer<typeof outcome>;
type Thrown = Readonly<Record<SeatId, Hand | null>>;

const knockoutMove = z.strictObject({ kind: z.literal('throw'), hand });
export type KnockoutMove = z.infer<typeof knockoutMove>;

export type KnockoutEvent =
  | {
      readonly kind: 'tables';
      readonly tables: readonly (readonly SeatId[])[];
      readonly resting: SeatId | null;
    }
  | { readonly kind: 'thrown'; readonly seat: SeatId }
  | { readonly kind: 'revealed' }
  | { readonly kind: 'out'; readonly seats: readonly SeatId[] }
  | { readonly kind: 'left'; readonly seat: SeatId };

export interface KnockoutView {
  readonly hands: readonly Hand[];
  readonly meet: KnockoutConfig['meet'];
  readonly seats: readonly SeatId[];
  readonly out: readonly (readonly SeatId[])[];
  readonly resting: SeatId | null;
  readonly tables: readonly Table[];
  readonly phase:
    | {
        readonly kind: 'throw';
        /** Who has thrown, and nobody's hand but the viewer's own. */
        readonly thrown: readonly SeatId[];
        readonly mine: Readonly<Record<SeatId, Hand>>;
        readonly until: number;
      }
    | { readonly kind: 'reveal'; readonly outcomes: readonly Outcome[]; readonly until: number }
    | { readonly kind: 'over'; readonly outcomes: readonly Outcome[] };
}

type Told = Step<KnockoutState, KnockoutEvent>;

const handsOf = ({ hands: which }: KnockoutConfig): readonly Hand[] =>
  which === 'classic' ? hands.slice(0, 3) : hands;

const alive = (state: KnockoutState): SeatId[] =>
  state.seats.filter((id) => !state.out.flat().includes(id));

/** Who still has to throw at these tables: a duel somebody has won is over. */
const throwing = (tables: readonly Table[]): SeatId[] =>
  tables.filter((each) => !loserOf(each)).flatMap((each) => each.seats);

const loserOf = ({ seats, wins }: Table): SeatId | null =>
  seats.length === 2 && seats.some((id) => (wins[id] ?? 0) >= WINS)
    ? (seats.find((id) => (wins[id] ?? 0) < WINS) ?? null)
    : null;

/** One more place at the bottom, or the one this round of duels has already opened. */
const fall = ({ config, out, outBefore }: KnockoutState, fallen: readonly SeatId[]): SeatId[][] =>
  config.meet === 'duels' && out.length > outBefore
    ? [...out.slice(0, outBefore), [...out.slice(outBefore).flat(), ...fallen]]
    : [...out, [...fallen]];

const newTable = (seats: readonly SeatId[]): Table => ({
  seats: [...seats],
  wins: Object.fromEntries(seats.map((id) => [id, 0])),
  draws: 0,
});

/** Everyone left sits down again. */
const sitDown = (state: KnockoutState, { now, random }: Moment): Told => {
  const left = alive(state);
  const phase = { kind: 'throw' as const, thrown: {}, until: now + THROW_MS };
  if (state.config.meet === 'together') {
    return {
      state: {
        ...state,
        outBefore: state.out.length,
        resting: null,
        tables: [newTable(left)],
        phase,
      },
      events: [{ kind: 'tables', tables: [left], resting: null }],
    };
  }
  const order = random.shuffle(left);
  const resting = order.length % 2 === 1 ? (order.pop() ?? null) : null;
  const tables = Array.from({ length: order.length / 2 }, (_, index) =>
    order.slice(index * 2, index * 2 + 2),
  );
  return {
    state: { ...state, outBefore: state.out.length, resting, tables: tables.map(newTable), phase },
    events: [{ kind: 'tables', tables, resting }],
  };
};

/** Each hand meets every other: out goes whoever loses to more people than they beat. Not throwing loses to anyone. */
const losersOf = (seats: readonly SeatId[], thrown: Thrown): SeatId[] => {
  const defeats = (a: SeatId, b: SeatId): boolean => {
    const mine = thrown[a];
    const theirs = thrown[b];
    return Boolean(mine && (!theirs || beats[mine].includes(theirs)));
  };
  return seats.filter((id) => {
    const won = seats.filter((other) => defeats(id, other)).length;
    return seats.filter((other) => defeats(other, id)).length > won;
  });
};

const settle = (each: Table, thrown: Thrown, { random }: Moment): [Table, Outcome] => {
  const lost = losersOf(each.seats, thrown);
  const byChance = lost.length === 0 && each.draws + 1 >= DRAWS;
  const fallen = byChance ? [random.pick(each.seats)] : lost;
  const pair = each.seats.length === 2;
  const wins =
    pair && fallen.length > 0
      ? // Chance ends the duel; a throw gives one win.
        Object.fromEntries(
          each.seats.map((id) => [
            id,
            fallen.includes(id) ? (each.wins[id] ?? 0) : byChance ? WINS : (each.wins[id] ?? 0) + 1,
          ]),
        )
      : each.wins;
  return [
    { ...each, wins, draws: fallen.length > 0 ? 0 : each.draws + 1 },
    {
      hands: Object.fromEntries(each.seats.map((id) => [id, thrown[id] ?? null])),
      lost: fallen,
      byChance,
    },
  ];
};

/** Every hand is on the table, or the time is up. */
const reveal = (state: KnockoutState, thrown: Thrown, at: Moment): Told => {
  const settled = state.tables.map((each): [Table, Outcome] =>
    loserOf(each) ? [each, { hands: {}, lost: [], byChance: false }] : settle(each, thrown, at),
  );
  const tables = settled.map(([each]) => each);
  const outcomes = settled.map(([, each]) => each);
  // At a table for two the loser is out when the other has won enough; at a bigger one, at once.
  const out = settled.flatMap(([each, { lost }], index) => {
    const loser = loserOf(each);
    return each.seats.length > 2
      ? lost
      : loser && !loserOf(state.tables[index] as Table)
        ? [loser]
        : [];
  });
  const next: KnockoutState = {
    ...state,
    tables,
    out: out.length > 0 ? fall(state, out) : state.out,
  };
  return {
    state: {
      ...next,
      phase:
        alive(next).length < 2
          ? { kind: 'over', outcomes }
          : { kind: 'reveal', outcomes, until: at.now + REVEAL_MS },
    },
    events: [
      { kind: 'revealed' },
      ...(out.length > 0 ? [{ kind: 'out' as const, seats: out }] : []),
    ],
  };
};

const throwNow = (state: KnockoutState, thrown: Thrown, at: Moment, until: number): Told =>
  throwing(state.tables).every((id) => thrown[id] !== undefined)
    ? reveal(state, thrown, at)
    : { state: { ...state, phase: { kind: 'throw', thrown: { ...thrown }, until } }, events: [] };

const goOn = (state: KnockoutState, at: Moment): Told => {
  const same = state.tables.some(
    (each) => each.seats.length === 2 && alive(state).length >= 2 && !loserOf(each),
  );
  // A bigger table stays as it was if nobody fell, to count the draws.
  const [only] = state.tables;
  const again = only && only.seats.length > 2 && only.seats.length === alive(state).length;
  return same || again
    ? {
        state: { ...state, phase: { kind: 'throw', thrown: {}, until: at.now + THROW_MS } },
        events: [],
      }
    : sitDown(state, at);
};

export const knockout: Game<
  KnockoutConfig,
  KnockoutState,
  KnockoutMove,
  KnockoutView,
  KnockoutEvent
> = {
  id: 'knockout',
  version: 1,
  config: knockoutConfig,
  presets: [
    { id: 'classic', config: { hands: 'classic', meet: 'together' } },
    { id: 'spock', config: { hands: 'spock', meet: 'together' } },
    { id: 'duels', config: { hands: 'classic', meet: 'duels' } },
  ],
  state: knockoutState,
  move: knockoutMove,
  // Hands are secret until everyone has thrown: nobody can look over a shoulder.
  seating: () => ({ min: 2, max: 16, oneDeviceEach: true }),

  setup: (config, seats, at) =>
    sitDown(
      {
        config,
        seats: [...seats],
        out: [],
        outBefore: 0,
        gone: [],
        resting: null,
        tables: [],
        phase: { kind: 'over', outcomes: [] },
      },
      at,
    ),

  play(state, id, move, at) {
    if (state.phase.kind !== 'throw' || !throwing(state.tables).includes(id)) {
      return { refused: 'notYourTurn' };
    }
    if (state.phase.thrown[id] !== undefined) {
      return { refused: 'alreadyThrown' };
    }
    if (!handsOf(state.config).includes(move.hand)) {
      return { refused: 'notThatHand' };
    }
    const told = throwNow(state, { ...state.phase.thrown, [id]: move.hand }, at, state.phase.until);
    return { state: told.state, events: [{ kind: 'thrown', seat: id }, ...told.events] };
  },

  waiting({ phase, tables }) {
    return phase.kind === 'throw'
      ? throwing(tables).filter((id) => phase.thrown[id] === undefined)
      : [];
  },

  free: () => [],
  deadline: ({ phase }) => (phase.kind === 'over' ? null : phase.until),

  timeout(state, at) {
    switch (state.phase.kind) {
      case 'throw':
        return reveal(state, state.phase.thrown, at);
      case 'reveal':
        return goOn(state, at);
      case 'over':
        return { state, events: [] };
    }
  },

  skip(state, id, at) {
    return state.phase.kind === 'throw' &&
      throwing(state.tables).includes(id) &&
      state.phase.thrown[id] === undefined
      ? throwNow(state, { ...state.phase.thrown, [id]: null }, at, state.phase.until)
      : { state, events: [] };
  },

  leave(state, id, at) {
    if (state.phase.kind === 'over' || state.gone.includes(id)) {
      return { state, events: [] };
    }
    const events: KnockoutEvent[] = [{ kind: 'left', seat: id }];
    const gone = [...state.gone, id];
    if (!alive(state).includes(id)) {
      return { state: { ...state, gone }, events };
    }
    const next: KnockoutState = {
      ...state,
      gone,
      out: fall(state, [id]),
      resting: state.resting === id ? null : state.resting,
      // Whoever was meeting them alone goes through.
      tables: state.tables
        .map((each) => ({ ...each, seats: each.seats.filter((other) => other !== id) }))
        .filter((each) => each.seats.length > 1),
    };
    if (alive(next).length < 2) {
      const outcomes = next.phase.kind === 'throw' ? [] : next.phase.outcomes;
      return { state: { ...next, phase: { kind: 'over', outcomes } }, events };
    }
    if (next.phase.kind !== 'throw') {
      return { state: next, events };
    }
    if (next.tables.length === 0) {
      const told = sitDown(next, at);
      return { state: told.state, events: [...events, ...told.events] };
    }
    const { [id]: _, ...thrown } = next.phase.thrown;
    const told = throwNow(next, thrown, at, next.phase.until);
    return { state: told.state, events: [...events, ...told.events] };
  },

  result(state) {
    return state.phase.kind === 'over' ? [alive(state), ...state.out.toReversed()] : null;
  },

  view(state, viewer) {
    const { phase } = state;
    return {
      hands: handsOf(state.config),
      meet: state.config.meet,
      seats: state.seats,
      out: state.out,
      resting: state.resting,
      tables: state.tables,
      phase:
        phase.kind === 'throw'
          ? {
              kind: 'throw',
              thrown: state.seats.filter((id) => phase.thrown[id]),
              mine: Object.fromEntries(
                Object.entries(phase.thrown).flatMap(([id, mine]) =>
                  mine && viewer.seats.includes(id) ? [[id, mine]] : [],
                ),
              ),
              until: phase.until,
            }
          : phase,
    };
  },

  seen: (event) => event,
};
