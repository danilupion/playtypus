import type { Game, Moment, Refusal, SeatId, Step } from '@playtypus/engine/game';

import { rank } from '@playtypus/engine/game';
import { z } from 'zod';

import {
  type DoodleConfig,
  doodleConfig,
  doodlePresets,
  kindIds,
  kinds,
  limits,
} from './config.js';

/** To choose which of the three to draw: after that, chance does. */
export const CHOOSE_MS = 20_000;
/** To draw the first line. Without one there's nobody there, and it's somebody else's turn. */
export const BLANK_MS = 20_000;
export const TOLD_MS = 7_000;
export const OFFER = 3;
/** How many they can get wrong at each drawing: with more, it'd be a matter of tapping them all. */
export const TRIES = 3;
/** For the first to guess it, the second, and the rest. */
const GAINS = [3, 2, 1] as const;
/** Whoever draws has one for each that guesses it, up to as many as the first of those. */
const MOST = 3;

/** The sheet is a square of a thousand by a thousand. */
export const SHEET = 1000;
export const COLOURS = 6;
/** What fits in a message, and in a drawing: a busy one has a tenth of that. Both numbers of each point count. */
export const ink = { inAMessage: 160, inAll: 8_000, strokes: 300 } as const;

const seat = z.string();
const along = z
  .number()
  .int()
  .min(0)
  .max(SHEET - 1);
const stroke = z.object({
  /** Each more than the one before. */
  id: z.number().int().positive(),
  colour: z
    .number()
    .int()
    .min(0)
    .max(COLOURS - 1),
  thick: z.boolean(),
  /** Across and down, one after the other. */
  points: z.array(along),
});
export type Stroke = z.infer<typeof stroke>;

const doodleState = z.object({
  config: doodleConfig,
  seats: z.array(seat),
  gone: z.array(seat),
  /** From 1. */
  turn: z.number().int(),
  artist: seat,
  /** Who draws after this one, in order. */
  next: z.array(seat),
  /** What the rest choose from, and it's one of these. */
  options: z.array(z.string()),
  /** What has been drawn already. */
  used: z.array(z.string()),
  strokes: z.array(stroke),
  /** What each has tapped at this drawing, and it wasn't. */
  wrong: z.record(seat, z.array(z.string())),
  /** Who has guessed it, in order, and for how much. */
  right: z.array(z.object({ seat, points: z.number().int() })),
  points: z.record(seat, z.number().int()),
  phase: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('choosing'), offer: z.array(z.string()), until: z.number() }),
    /** Until the first line, `until` is for that; then, for the drawing. */
    z.object({
      kind: z.literal('drawing'),
      picture: z.string(),
      begun: z.boolean(),
      until: z.number(),
    }),
    z.object({ kind: z.literal('told'), picture: z.string(), until: z.number() }),
    z.object({ kind: z.literal('over') }),
  ]),
});
export type DoodleState = z.infer<typeof doodleState>;

const doodleMove = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('choose'), picture: z.string() }),
  /** They'd rather not draw. */
  z.strictObject({ kind: z.literal('pass') }),
  /** The points of a stroke from one on: a new one, or how the last goes on. Said twice, it's the same. */
  z.strictObject({
    kind: z.literal('ink'),
    stroke: stroke.shape.id,
    colour: stroke.shape.colour,
    thick: stroke.shape.thick,
    from: z.number().int().min(0).multipleOf(2),
    points: z
      .array(along)
      .min(2)
      .max(ink.inAMessage)
      .refine(({ length }) => length % 2 === 0),
  }),
  /** Only the first strokes stay. */
  z.strictObject({ kind: z.literal('erase'), keep: z.number().int().min(0) }),
  /** With its turn, so that one for the drawing before is never wrong for this one. */
  z.strictObject({ kind: z.literal('guess'), picture: z.string(), turn: z.number().int() }),
]);
export type DoodleMove = z.infer<typeof doodleMove>;

/** None says what somebody else has tapped: that it isn't that one is already a clue. */
export type DoodleEvent =
  | { readonly kind: 'turn'; readonly turn: number; readonly artist: SeatId }
  | { readonly kind: 'drawing'; readonly artist: SeatId }
  | { readonly kind: 'right'; readonly seat: SeatId; readonly points: number }
  | { readonly kind: 'wrong'; readonly seat: SeatId; readonly left: number }
  | { readonly kind: 'told'; readonly artist: SeatId; readonly picture: string }
  | { readonly kind: 'passed' | 'left'; readonly seat: SeatId };

export interface DoodleView {
  readonly turn: number;
  readonly turns: number;
  readonly artist: SeatId;
  /** For whoever is choosing what to draw; for the rest, none. */
  readonly offer: readonly string[];
  /** For whoever draws it or has guessed it, and for all once it's told. */
  readonly picture: string | null;
  readonly options: readonly string[];
  readonly strokes: readonly Stroke[];
  /** The viewer's own. */
  readonly wrong: readonly string[];
  readonly phase: {
    readonly kind: DoodleState['phase']['kind'];
    readonly begun: boolean;
    readonly until: number | null;
  };
  readonly players: readonly {
    readonly seat: SeatId;
    readonly points: number;
    /** What they've got for this drawing; null if they haven't guessed it. */
    readonly got: number | null;
    /** How many more they can get wrong. */
    readonly tries: number;
    readonly gone: boolean;
  }[];
}

type Told = Step<DoodleState, DoodleEvent>;

const playing = (state: DoodleState): SeatId[] =>
  state.seats.filter((id) => !state.gone.includes(id));
const triesOf = ({ wrong }: DoodleState, id: SeatId): number => TRIES - (wrong[id]?.length ?? 0);
/** Who can still guess it. */
const guessing = (state: DoodleState): SeatId[] =>
  playing(state).filter(
    (id) =>
      id !== state.artist &&
      triesOf(state, id) > 0 &&
      !state.right.some((each) => each.seat === id),
  );

/** Somebody else draws, or that was the last. */
const turnOver = (state: DoodleState, { now, random }: Moment): Told => {
  const [artist, ...next] = state.next;
  const clean: DoodleState = { ...state, strokes: [], wrong: {}, right: [] };
  if (artist === undefined || playing(state).length < limits.players.min) {
    // The last one stays on the sheet, behind how it ended.
    return { state: { ...state, options: [], phase: { kind: 'over' } }, events: [] };
  }
  const { from, options: count } = state.config;
  const all = kinds[from === 'all' ? random.pick(kindIds) : from].map(({ id }) => id);
  // First those it could be, and out of them those to draw: nothing about the first says which it is.
  const fresh = random.shuffle(all.filter((id) => !state.used.includes(id)));
  const old = random.shuffle(all.filter((id) => state.used.includes(id)));
  const options = random.shuffle([...fresh, ...old].slice(0, count));
  const offer = random.shuffle(options.filter((id) => fresh.includes(id))).slice(0, OFFER);
  const turn = state.turn + 1;
  return {
    state: {
      ...clean,
      turn,
      artist,
      next,
      options,
      phase: {
        kind: 'choosing',
        offer: offer.length > 0 ? offer : random.shuffle(options).slice(0, OFFER),
        until: now + CHOOSE_MS,
      },
    },
    events: [{ kind: 'turn', turn, artist }],
  };
};

const draw = (state: DoodleState, picture: string, { now }: Moment): Told => ({
  state: {
    ...state,
    used: [...state.used, picture],
    phase: { kind: 'drawing', picture, begun: false, until: now + BLANK_MS },
  },
  events: [{ kind: 'drawing', artist: state.artist }],
});

const passed = (state: DoodleState, at: Moment): Told => {
  const after = turnOver(state, at);
  return {
    state: after.state,
    events: [{ kind: 'passed', seat: state.artist }, ...after.events],
  };
};

/** What it was, for everyone. */
const tell = (state: DoodleState, picture: string, { now }: Moment): Told => {
  const gain = Math.min(MOST, state.right.length);
  return {
    state: {
      ...state,
      points: {
        ...state.points,
        [state.artist]: (state.points[state.artist] ?? 0) + gain,
      },
      phase: { kind: 'told', picture, until: now + TOLD_MS },
    },
    events: [{ kind: 'told', artist: state.artist, picture }],
  };
};

/** Nobody has anything left to guess. */
const settle = ({ state, events }: Told, at: Moment): Told => {
  if (state.phase.kind !== 'drawing' || guessing(state).length > 0) {
    return { state, events };
  }
  const told = tell(state, state.phase.picture, at);
  return { state: told.state, events: [...events, ...told.events] };
};

/** The strokes with these points from one on; null if it can't be. */
export const withInk = (
  strokes: readonly Stroke[],
  { stroke: id, colour, thick, from, points }: Extract<DoodleMove, { kind: 'ink' }>,
): Stroke[] | null => {
  const last = strokes.at(-1);
  if (last?.id === id) {
    return from <= last.points.length
      ? [...strokes.slice(0, -1), { ...last, points: [...last.points.slice(0, from), ...points] }]
      : null;
  }
  return id > (last?.id ?? 0) && from === 0
    ? [...strokes, { id, colour, thick, points: [...points] }]
    : null;
};

const artistMoves = (state: DoodleState, move: DoodleMove, at: Moment): Told | Refusal => {
  const { phase } = state;
  if (phase.kind === 'choosing') {
    if (move.kind === 'pass') {
      return passed(state, at);
    }
    return move.kind === 'choose' && phase.offer.includes(move.picture)
      ? draw(state, move.picture, at)
      : { refused: 'tooLate' };
  }
  if (phase.kind !== 'drawing') {
    return { refused: 'tooLate' };
  }
  if (move.kind === 'erase') {
    return { state: { ...state, strokes: state.strokes.slice(0, move.keep) }, events: [] };
  }
  const strokes = move.kind === 'ink' ? withInk(state.strokes, move) : null;
  if (!strokes) {
    return { refused: 'tooLate' };
  }
  const used = strokes.reduce((sum, { points }) => sum + points.length, 0);
  if (used > ink.inAll || strokes.length > ink.strokes) {
    return { refused: 'noMoreInk' };
  }
  return {
    state: {
      ...state,
      strokes,
      phase: phase.begun
        ? phase
        : { ...phase, begun: true, until: at.now + state.config.seconds * 1000 },
    },
    events: [],
  };
};

const guess = (state: DoodleState, id: SeatId, move: DoodleMove, at: Moment): Told | Refusal => {
  const { phase } = state;
  if (
    move.kind !== 'guess' ||
    move.turn !== state.turn ||
    phase.kind !== 'drawing' ||
    !guessing(state).includes(id) ||
    !state.options.includes(move.picture) ||
    (state.wrong[id] ?? []).includes(move.picture)
  ) {
    return { refused: 'tooLate' };
  }
  if (move.picture !== phase.picture) {
    const wrong = { ...state.wrong, [id]: [...(state.wrong[id] ?? []), move.picture] };
    const after = { ...state, wrong };
    return settle(
      { state: after, events: [{ kind: 'wrong', seat: id, left: triesOf(after, id) }] },
      at,
    );
  }
  const points = GAINS[Math.min(state.right.length, GAINS.length - 1)] as number;
  return settle(
    {
      state: {
        ...state,
        right: [...state.right, { seat: id, points }],
        points: { ...state.points, [id]: (state.points[id] ?? 0) + points },
      },
      events: [{ kind: 'right', seat: id, points }],
    },
    at,
  );
};

export const doodle: Game<DoodleConfig, DoodleState, DoodleMove, DoodleView, DoodleEvent> = {
  id: 'doodle',
  version: 1,
  config: doodleConfig,
  presets: doodlePresets,
  state: doodleState,
  move: doodleMove,
  // What's drawn can be anything, and nobody looks at it first.
  amongFriends: true,
  seating: () => ({ ...limits.players, oneDeviceEach: true }),

  setup(config, seats, at) {
    const order = at.random.shuffle(seats);
    return turnOver(
      {
        config,
        seats: [...seats],
        gone: [],
        turn: 0,
        artist: order[0] ?? '',
        next: Array.from({ length: config.laps }, () => order).flat(),
        options: [],
        used: [],
        strokes: [],
        wrong: {},
        right: [],
        points: {},
        phase: { kind: 'over' },
      },
      at,
    );
  },

  play(state, id, move, at) {
    if (state.gone.includes(id)) {
      return { refused: 'tooLate' };
    }
    return id === state.artist ? artistMoves(state, move, at) : guess(state, id, move, at);
  },

  // Once there's something on the sheet, it goes on without them.
  waiting: ({ phase, artist }) =>
    phase.kind === 'choosing' || (phase.kind === 'drawing' && !phase.begun) ? [artist] : [],
  free: (state) =>
    state.phase.kind === 'drawing'
      ? [...(state.phase.begun ? [state.artist] : []), ...guessing(state)]
      : [],
  deadline: ({ phase }) => (phase.kind === 'over' ? null : phase.until),

  timeout(state, at) {
    const { phase } = state;
    switch (phase.kind) {
      case 'choosing':
        return draw(state, at.random.pick(phase.offer), at);
      case 'drawing':
        return phase.begun ? tell(state, phase.picture, at) : passed(state, at);
      case 'told':
        return turnOver(state, at);
      case 'over':
        return { state, events: [] };
    }
  },

  skip: (state, id, at) =>
    doodle.waiting(state).includes(id) ? passed(state, at) : { state, events: [] },

  leave(state, id, at) {
    if (state.gone.includes(id) || state.phase.kind === 'over') {
      return { state, events: [] };
    }
    const left: DoodleState = {
      ...state,
      gone: [...state.gone, id],
      next: state.next.filter((each) => each !== id),
    };
    const event: DoodleEvent = { kind: 'left', seat: id };
    // What there was on the sheet goes with whoever was drawing it. What had been told can be looked at.
    const isLost = id === state.artist && state.phase.kind !== 'told';
    const after =
      isLost || playing(left).length < limits.players.min
        ? turnOver(left, at)
        : settle({ state: left, events: [] }, at);
    return { state: after.state, events: [event, ...after.events] };
  },

  result(state) {
    if (state.phase.kind !== 'over') {
      return null;
    }
    const of = (id: SeatId): number => state.points[id] ?? 0;
    const places = rank(playing(state), (a, b) => of(b) - of(a));
    return state.gone.length > 0 ? [...places, state.gone] : places;
  },

  view(state, viewer) {
    const { phase, artist, right } = state;
    const has = (id: SeatId): boolean => viewer.seats.includes(id);
    const knows = has(artist) || right.some((each) => has(each.seat));
    return {
      turn: state.turn,
      turns: state.turn + state.next.length,
      artist,
      offer: phase.kind === 'choosing' && has(artist) ? phase.offer : [],
      picture: phase.kind === 'told' || (phase.kind === 'drawing' && knows) ? phase.picture : null,
      // While one of them is being chosen, they'd be something to rule out from before there's a drawing.
      options: phase.kind === 'choosing' ? [] : state.options,
      strokes: state.strokes,
      wrong: viewer.seats.flatMap((id) => state.wrong[id] ?? []),
      phase: {
        kind: phase.kind,
        begun: phase.kind === 'drawing' && phase.begun,
        until: phase.kind === 'over' ? null : phase.until,
      },
      players: state.seats.map((id) => ({
        seat: id,
        points: state.points[id] ?? 0,
        got: right.find((each) => each.seat === id)?.points ?? null,
        tries: triesOf(state, id),
        gone: state.gone.includes(id),
      })),
    };
  },

  seen: (event) => event,
};
