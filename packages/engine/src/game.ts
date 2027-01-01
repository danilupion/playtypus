import type { ZodType } from 'zod';

import type { Random } from './random.js';

/** A guest's place in a match. Games compare them and nothing else. */
export type SeatId = string;

/** Now, on the match's own clock (milliseconds since it began, stopped while it's paused), and chance. */
export interface Moment {
  readonly now: number;
  readonly random: Random;
}

/** Whoever is looking: the seats they hold. Several on a shared phone, none for the TV and for who's watching. */
export interface Viewer {
  readonly seats: readonly SeatId[];
}

export interface Step<State, Event> {
  readonly state: State;
  /** What just happened, in order, for the screen to animate. */
  readonly events: readonly Event[];
}

/** A move that can't be made, and a key for the reason. It never says more than the view does. */
export interface Refusal {
  readonly refused: string;
}

/** Everyone who started, best first. Those in the same place share it. */
export type Ranking = readonly (readonly SeatId[])[];

export interface Seating {
  readonly min: number;
  readonly max: number;
  /** Whether every seat needs a device to itself: nobody can pass a phone around. */
  readonly oneDeviceEach: boolean;
}

/**
 * A game, as data and functions (ADR-0002). No clock, no chance and no outside world of its own; a state is plain JSON,
 * never changed in place.
 *
 * These are methods, not properties, so that a game of any type fits where `AnyGame` is asked for: whoever holds one
 * checks what comes in with the schemas.
 */
export interface Game<Config, State, Move, View, Event> {
  readonly id: string;
  /** Goes up when a state already saved would mean something else. */
  readonly version: number;
  /** Refuses the settings that can't be played, or that nobody would enjoy, each with a key for the reason. */
  readonly config: ZodType<Config>;
  /** The first is the default. */
  readonly presets: readonly { readonly id: string; readonly config: Config }[];
  readonly state: ZodType<State>;
  readonly move: ZodType<Move>;
  /** People make something in it that the others see, and nobody looks at it first: it's not for rooms open to anyone. */
  readonly amongFriends?: boolean;

  seating(config: Config): Seating;
  setup(config: Config, seats: readonly SeatId[], at: Moment): Step<State, Event>;
  play(state: State, seat: SeatId, move: Move, at: Moment): Step<State, Event> | Refusal;

  /** Who the game can't go on without. */
  waiting(state: State): readonly SeatId[];
  /** Who else can play now, though it goes on without them: where there are no turns, everyone. */
  free(state: State): readonly SeatId[];
  /** When the game wants to be woken, on the match's clock. */
  deadline(state: State): number | null;
  /** That moment has come. */
  timeout(state: State, at: Moment): Step<State, Event>;
  /** Go on without what this seat is being waited for: it isn't coming, this time. */
  skip(state: State, seat: SeatId, at: Moment): Step<State, Event>;
  /** This seat is out of the match for good. */
  leave(state: State, seat: SeatId, at: Moment): Step<State, Event>;
  /** Null while it's being played. */
  result(state: State): Ranking | null;

  /** The only way out: everything this viewer may know, and nothing else. */
  view(state: State, viewer: Viewer): View;
  /** An event as this viewer may see it; null if they may not. */
  seen(event: Event, viewer: Viewer): Event | null;
}

export type AnyGame = Game<unknown, unknown, unknown, unknown, unknown>;

export const isRefusal = (outcome: object): outcome is Refusal => 'refused' in outcome;

/** Next to `items[index]`, going round: the first after it that passes. Null if none does, itself included. */
export const nextInTurn = <T>(
  items: readonly T[],
  index: number,
  passes: (item: T) => boolean,
): T | null => {
  for (let step = 1; step <= items.length; step += 1) {
    const item = items[(index + step) % items.length] as T;
    if (passes(item)) {
      return item;
    }
  }
  return null;
};

/** A ranking from the best score down, with the same score in the same place. */
export const rank = (
  seats: readonly SeatId[],
  compare: (a: SeatId, b: SeatId) => number,
): SeatId[][] => {
  const places: SeatId[][] = [];
  for (const seat of [...seats].sort(compare)) {
    const last = places.at(-1);
    if (last?.[0] !== undefined && compare(last[0], seat) === 0) {
      last.push(seat);
    } else {
      places.push([seat]);
    }
  }
  return places;
};
