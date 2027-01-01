import type { Game, Moment, Refusal, SeatId, Step } from '@playtypus/engine/game';

import { clues } from '@playtypus/pictures/clues';
import { z } from 'zod';

import {
  limits,
  paces,
  type SubmarineConfig,
  submarineConfig,
  submarinePresets,
} from './config.js';

/** To look at one's own controls before the first order, at each depth. */
export const READY_MS = 5_000;
/** How long a panel is jammed after something nobody asked for. */
export const JAM_MS = 1_500;
/** An order that has just run out, or that somebody has just seen to, can still be obeyed: it's only late. */
const LATE_MS = 1_500;
/** They don't all begin, nor run out, at once. */
const SPREAD_MS = 2_000;
/** How much water goes out with each depth they leave behind. */
export const PUMPED = 2;
export const NUMBERS = [1, 2, 3, 4] as const;

const seat = z.string();
const control = z.object({
  /** What it's called: no two of them in the whole submarine have the same. */
  picture: z.string(),
  kind: z.enum(['button', 'lever', 'dial']),
  /** A lever is down, 0, or up, 1; a dial is at its number; a button has nowhere to be, and it's 0. */
  at: z.number().int(),
});
export type Control = z.infer<typeof control>;

const order = z.object({
  picture: z.string(),
  kind: control.shape.kind,
  to: z.number().int(),
  since: z.number(),
  until: z.number(),
});
export type Order = z.infer<typeof order>;

const submarineState = z.object({
  config: submarineConfig,
  seats: z.array(seat),
  gone: z.array(seat),
  /** From 1. */
  depth: z.number().int(),
  /** Orders they've obeyed at this depth, and how many take them to the next. */
  done: z.number().int(),
  goal: z.number().int(),
  /** The same, since the beginning. */
  obeyed: z.number().int(),
  leaks: z.number().int(),
  water: z.number().int(),
  panels: z.record(seat, z.array(control)),
  /** What each has to shout: always for somebody else. */
  orders: z.record(seat, order),
  jammed: z.array(z.object({ seat, picture: z.string(), until: z.number() })),
  late: z.array(z.object({ picture: z.string(), to: z.number().int(), until: z.number() })),
  /** Orders that ran out since each last touched anything: those they had to shout, and those they had to obey. */
  missed: z.record(seat, z.object({ shouted: z.number().int(), asked: z.number().int() })),
  /** Whoever doesn't seem to be there. Nothing is asked of them until they touch something. */
  asleep: z.array(seat),
  phase: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('ready'), until: z.number() }),
    z.object({ kind: z.literal('working') }),
    /** Null if they've left too few. */
    z.object({ kind: z.literal('over'), won: z.boolean().nullable() }),
  ]),
});
export type SubmarineState = z.infer<typeof submarineState>;

const submarineMove = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('set'), picture: z.string(), to: z.number().int() }),
  /** They're back. */
  z.strictObject({ kind: z.literal('here') }),
]);
export type SubmarineMove = z.infer<typeof submarineMove>;

/** None says which control it was: that would be telling the rest what there is on somebody else's panel. */
export type SubmarineEvent =
  | { readonly kind: 'depth'; readonly depth: number }
  | { readonly kind: 'done'; readonly by: SeatId; readonly for: SeatId }
  | { readonly kind: 'jammed'; readonly seat: SeatId }
  | { readonly kind: 'leak'; readonly for: SeatId }
  | { readonly kind: 'asleep' | 'awake' | 'left'; readonly seat: SeatId }
  | { readonly kind: 'ended'; readonly won: boolean | null };

export interface SubmarineView {
  readonly depth: number;
  readonly depths: number;
  readonly done: number;
  readonly goal: number;
  readonly obeyed: number;
  readonly leaks: number;
  readonly water: number;
  /** With so much they sink. */
  readonly full: number;
  /** The viewer's own, all three. */
  readonly panels: Readonly<Record<SeatId, readonly Control[]>>;
  readonly orders: Readonly<Record<SeatId, Order>>;
  readonly jammed: Readonly<Record<SeatId, string>>;
  readonly asleep: readonly SeatId[];
  readonly phase: SubmarineState['phase'];
  readonly players: readonly { readonly seat: SeatId; readonly gone: boolean }[];
}

type Told = Step<SubmarineState, SubmarineEvent>;

const playing = (state: SubmarineState): SeatId[] =>
  state.seats.filter((id) => !state.gone.includes(id));
const awake = (state: SubmarineState): SeatId[] =>
  playing(state).filter((id) => !state.asleep.includes(id));

/** The more of them there are, the more orders can run out at once. */
export const fullAt = (players: number): number => 4 + players;

/** Orders to obey at each depth. Not twice as many for twice the people: they can't all be heard at once. */
const goalFor = (people: number): number => 4 + 2 * people;
/** And so each order takes longer, the more of them there are shouting. */
const timeFor = (state: SubmarineState): number => {
  const { first, less } = paces[state.config.pace];
  return Math.round((first - less * (state.depth - 1)) * (1 + 0.2 * (awake(state).length - 2)));
};

const without = <T>(record: Readonly<Record<SeatId, T>>, id: SeatId): Record<SeatId, T> =>
  Object.fromEntries(Object.entries(record).filter(([key]) => key !== id));

/** Another order for this seat: something on somebody else's panel, and not what it is already. */
const ask = (state: SubmarineState, id: SeatId, { now, random }: Moment): SubmarineState => {
  if (state.asleep.includes(id)) {
    return { ...state, orders: without(state.orders, id) };
  }
  const asked = Object.values(state.orders).map(({ picture }) => picture);
  // The same again, right away, would look as if they hadn't been heard.
  const recent = state.late.map(({ picture }) => picture);
  const choices = [recent, recent.slice(-1), []].flatMap((taken) => {
    const panels = playing(state)
      .filter((other) => other !== id)
      .map((other) => ({
        isThere: !state.asleep.includes(other),
        free: (state.panels[other] ?? []).filter(
          ({ picture }) => ![...asked, ...taken].includes(picture),
        ),
      }))
      .filter(({ free }) => free.length > 0);
    return [panels.filter(({ isThere }) => isThere), panels];
  });
  // Whose, first, so that they all have as much to do.
  const panel = random.pick(choices.find(({ length }) => length > 0) ?? []);
  const { picture, kind, at } = random.pick(panel.free);
  const to =
    kind === 'dial'
      ? random.pick(NUMBERS.filter((number) => number !== at))
      : kind === 'lever'
        ? 1 - at
        : 0;
  const until = now + timeFor(state) + random.int(0, SPREAD_MS);
  return {
    ...state,
    orders: { ...state.orders, [id]: { picture, kind, to, since: now, until } },
  };
};

/** Nobody is going to touch this panel: whoever was shouting about it gets something else. */
const askAgain = (state: SubmarineState, panel: readonly Control[], at: Moment): SubmarineState => {
  const lost = Object.entries(state.orders).flatMap(([id, { picture }]) =>
    panel.some((each) => each.picture === picture) ? [id] : [],
  );
  const cleared = lost.reduce((next, id) => without(next, id), state.orders);
  return lost.reduce((next, id) => ask(next, id, at), { ...state, orders: cleared });
};

/** Other controls for everyone, and some time to look at them. */
const dive = (state: SubmarineState, { now, random }: Moment): Told => {
  const { controls, dials } = state.config;
  const names = random.shuffle(clues.map(({ id }) => id));
  const there = playing(state);
  const depth = state.depth + 1;
  const panels = Object.fromEntries(
    there.map((id, index) => [
      id,
      names.slice(index * controls, (index + 1) * controls).map((picture): Control => {
        const kind = random.pick(
          dials ? (['button', 'lever', 'dial'] as const) : (['button', 'lever'] as const),
        );
        const at = kind === 'dial' ? random.pick(NUMBERS) : kind === 'lever' ? random.int(0, 1) : 0;
        return { picture, kind, at };
      }),
    ]),
  );
  return {
    state: {
      ...state,
      depth,
      done: 0,
      goal: goalFor(awake(state).length),
      panels,
      orders: {},
      jammed: [],
      late: [],
      phase: { kind: 'ready', until: now + READY_MS },
    },
    events: [{ kind: 'depth', depth }],
  };
};

const end = (state: SubmarineState, won: boolean | null): Told => ({
  state: { ...state, orders: {}, jammed: [], late: [], phase: { kind: 'over', won } },
  events: [{ kind: 'ended', won }],
});

/** They've touched something: they're there. */
const wake = (state: SubmarineState, id: SeatId, at: Moment): Told => {
  const touched = { ...state, missed: { ...state.missed, [id]: { shouted: 0, asked: 0 } } };
  if (!state.asleep.includes(id)) {
    return { state: touched, events: [] };
  }
  const up = { ...touched, asleep: state.asleep.filter((each) => each !== id) };
  return {
    state: up.phase.kind === 'working' ? ask(up, id, at) : up,
    events: [{ kind: 'awake', seat: id }],
  };
};

/** An order nobody has obeyed in time: water comes in, and whoever seems not to be there is left alone. */
const leak = (state: SubmarineState, id: SeatId, at: Moment): Told => {
  const missed = state.orders[id];
  if (!missed) {
    return { state, events: [] };
  }
  const { picture, to } = missed;
  const owner = playing(state).find((other) =>
    state.panels[other]?.some((each) => each.picture === picture),
  );
  const count = { ...state.missed };
  const add = (who: SeatId, what: 'shouted' | 'asked'): void => {
    const before = count[who] ?? { shouted: 0, asked: 0 };
    count[who] = { ...before, [what]: before[what] + 1 };
  };
  add(id, 'shouted');
  if (owner !== undefined) {
    add(owner, 'asked');
  }
  const late = [...state.late, { picture, to, until: at.now + LATE_MS }];
  let next: SubmarineState = {
    ...state,
    missed: count,
    late,
    water: state.water + 1,
    leaks: state.leaks + 1,
  };
  const events: SubmarineEvent[] = [{ kind: 'leak', for: id }];
  if (next.water >= fullAt(state.seats.length)) {
    const over = end(next, false);
    return { state: over.state, events: [...events, ...over.events] };
  }
  next = { ...next, orders: without(next.orders, id) };
  for (const who of [id, owner]) {
    const { shouted = 0, asked: toObey = 0 } = who === undefined ? {} : (count[who] ?? {});
    // Not with so few left that there would be nobody to shout at.
    if (
      who !== undefined &&
      toObey > 0 &&
      shouted + toObey > 2 &&
      !next.asleep.includes(who) &&
      awake(next).length > 2
    ) {
      next = { ...next, asleep: [...next.asleep, who], orders: without(next.orders, who) };
      next = askAgain(next, next.panels[who] ?? [], at);
      events.push({ kind: 'asleep', seat: who });
    }
  }
  return { state: ask(next, id, at), events };
};

export const submarine: Game<
  SubmarineConfig,
  SubmarineState,
  SubmarineMove,
  SubmarineView,
  SubmarineEvent
> = {
  id: 'submarine',
  version: 1,
  config: submarineConfig,
  presets: submarinePresets,
  state: submarineState,
  move: submarineMove,
  // With somebody else's panel in sight there would be nothing to shout.
  seating: () => ({ ...limits.players, oneDeviceEach: true }),

  setup: (config, seats, at) =>
    dive(
      {
        config,
        seats: [...seats],
        gone: [],
        depth: 0,
        done: 0,
        goal: 0,
        obeyed: 0,
        leaks: 0,
        water: 0,
        panels: {},
        orders: {},
        jammed: [],
        late: [],
        missed: {},
        asleep: [],
        phase: { kind: 'ready', until: 0 },
      },
      at,
    ),

  play(state, id, move, at): Told | Refusal {
    if (!submarine.free(state).includes(id)) {
      return { refused: 'tooLate' };
    }
    const there = wake(state, id, at);
    if (move.kind === 'here') {
      return there;
    }
    const { picture, to } = move;
    const mine = state.panels[id] ?? [];
    const touched = mine.find((each) => each.picture === picture);
    // At another depth, or at the last one: they were about to press it when it went.
    if (!touched || state.phase.kind !== 'working') {
      return { refused: 'tooLate' };
    }
    const isLever = touched.kind === 'lever';
    const places: readonly number[] = touched.kind === 'dial' ? NUMBERS : isLever ? [0, 1] : [0];
    if (!places.includes(to) || (touched.kind !== 'button' && touched.at === to)) {
      return { refused: 'notAMove' };
    }
    const [reader] =
      Object.entries(state.orders).find(
        ([, asked]) => asked.picture === picture && asked.to === to,
      ) ?? [];
    if (reader === undefined) {
      if (state.late.some((each) => each.picture === picture && each.to === to)) {
        return there;
      }
      return {
        state: {
          ...there.state,
          jammed: [...state.jammed, { seat: id, picture, until: at.now + JAM_MS }],
        },
        events: [...there.events, { kind: 'jammed', seat: id }],
      };
    }
    const moved: SubmarineState = {
      ...there.state,
      done: state.done + 1,
      obeyed: state.obeyed + 1,
      panels: {
        ...state.panels,
        [id]: mine.map((each) => (each === touched ? { ...each, at: to } : each)),
      },
      orders: without(there.state.orders, reader),
      late: [...state.late, { picture, to, until: at.now + LATE_MS }],
    };
    const events: SubmarineEvent[] = [...there.events, { kind: 'done', by: id, for: reader }];
    if (moved.done < moved.goal) {
      return { state: ask(moved, reader, at), events };
    }
    const next =
      moved.depth >= moved.config.depths
        ? end(moved, true)
        : dive({ ...moved, water: Math.max(0, moved.water - PUMPED) }, at);
    return { state: next.state, events: [...events, ...next.events] };
  },

  // Whoever isn't there holds up nobody.
  waiting: () => [],
  free: (state) =>
    state.phase.kind === 'working'
      ? playing(state).filter((id) => !state.jammed.some((each) => each.seat === id))
      : [],
  deadline({ phase, orders, jammed, late }) {
    switch (phase.kind) {
      case 'ready':
        return phase.until;
      case 'working': {
        const times = [...Object.values(orders), ...jammed, ...late].map(({ until }) => until);
        return times.length > 0 ? Math.min(...times) : null;
      }
      case 'over':
        return null;
    }
  },

  timeout(state, at) {
    if (state.phase.kind === 'ready') {
      const working: SubmarineState = { ...state, phase: { kind: 'working' } };
      return {
        state: awake(working).reduce((next, id) => ask(next, id, at), working),
        events: [],
      };
    }
    const isOn = ({ until }: { until: number }): boolean => until > at.now;
    const out = Object.entries(state.orders).flatMap(([id, each]) => (isOn(each) ? [] : [id]));
    let next: SubmarineState = {
      ...state,
      jammed: state.jammed.filter(isOn),
      late: state.late.filter(isOn),
    };
    const events: SubmarineEvent[] = [];
    for (const id of out) {
      if (next.phase.kind === 'working') {
        const told = leak(next, id, at);
        next = told.state;
        events.push(...told.events);
      }
    }
    return { state: next, events };
  },

  skip: (state) => ({ state, events: [] }),

  leave(state, id, at) {
    if (state.gone.includes(id) || state.phase.kind === 'over') {
      return { state, events: [] };
    }
    const left: SubmarineState = {
      ...state,
      gone: [...state.gone, id],
      panels: without(state.panels, id),
      orders: without(state.orders, id),
      jammed: state.jammed.filter((each) => each.seat !== id),
      asleep: state.asleep.filter((each) => each !== id),
    };
    const events: SubmarineEvent[] = [{ kind: 'left', seat: id }];
    if (playing(left).length < limits.players.min) {
      const over = end(left, null);
      return { state: over.state, events: [...events, ...over.events] };
    }
    return { state: askAgain(left, state.panels[id] ?? [], at), events };
  },

  /** All together: everyone in the first place, or nobody. */
  result(state) {
    if (state.phase.kind !== 'over') {
      return null;
    }
    const there = playing(state);
    const places = state.phase.won === true ? [there] : [[], there];
    return state.gone.length > 0 ? [...places, state.gone] : places;
  },

  view(state, viewer) {
    const isMine = ([id]: readonly [SeatId, unknown]): boolean => viewer.seats.includes(id);
    return {
      depth: state.depth,
      depths: state.config.depths,
      done: state.done,
      goal: state.goal,
      obeyed: state.obeyed,
      leaks: state.leaks,
      water: state.water,
      full: fullAt(state.seats.length),
      panels: Object.fromEntries(Object.entries(state.panels).filter(isMine)),
      orders: Object.fromEntries(Object.entries(state.orders).filter(isMine)),
      jammed: Object.fromEntries(
        state.jammed.flatMap(({ seat: id, picture }) =>
          viewer.seats.includes(id) ? [[id, picture]] : [],
        ),
      ),
      asleep: state.asleep,
      phase: state.phase,
      players: state.seats.map((id) => ({ seat: id, gone: state.gone.includes(id) })),
    };
  },

  seen: (event) => event,
};
