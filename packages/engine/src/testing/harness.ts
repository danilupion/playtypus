import type { AnyGame, Game, SeatId, Viewer } from '../game.js';
import type { Advance, Match } from '../match.js';
import type { Random, RandomState } from '../random.js';

import { isRefusal } from '../game.js';
import { leaveMatch, playMove, resultOf, skipSeat, startMatch, timeoutMatch } from '../match.js';
import { openRandom } from '../random.js';

/**
 * What a game says about itself for the tests every game gets (ADR-0002). The players here see the whole state: they
 * only have to play, now and then well enough to finish.
 */
export interface Trial<Config, State, Move, View, Event> {
  readonly game: Game<Config, State, Move, View, Event>;
  /** Any settings that can be played. */
  config(random: Random): Config;
  /** A move this seat can make now. */
  move(state: State, seat: SeatId, random: Random): Move;
  /** More steps than a match with these settings can take. */
  bound(config: Config): number;
  /**
   * `before`, with everything this viewer couldn't tell dealt again: whatever they see neither in it nor in `after`,
   * where it's going. For them, both have to look the same.
   */
  redeal(before: State, after: State, viewer: Viewer, random: Random): State;
  /** Another move somebody else could have made instead, if this viewer couldn't tell them apart. */
  otherMove?(move: Move, seat: SeatId, after: State, viewer: Viewer, random: Random): Move;
}

export type AnyTrial = Trial<unknown, unknown, unknown, unknown, unknown>;

export class HarnessError extends Error {}

const fail = (message: string): never => {
  throw new HarnessError(message);
};

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** A state changed in place would throw. */
const freeze = <T>(value: T): T => {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
};

export type Action =
  | { readonly kind: 'move'; readonly seat: SeatId; readonly move: unknown }
  | { readonly kind: 'timeout' }
  | { readonly kind: 'skip' | 'leave'; readonly seat: SeatId };

const act = (game: AnyGame, match: Match, action: Action, now: number): Advance => {
  switch (action.kind) {
    case 'move': {
      const outcome = playMove(game, match, action.seat, action.move, now);
      return isRefusal(outcome)
        ? fail(`${game.id} refused ${JSON.stringify(action.move)}: ${outcome.refused}`)
        : outcome;
    }
    case 'timeout':
      return timeoutMatch(game, match, now);
    case 'skip':
      return skipSeat(game, match, action.seat, now);
    case 'leave':
      return leaveMatch(game, match, action.seat, now);
  }
};

/** The state survives being saved: through JSON and its schema, it comes back the same. */
const checkSaved = (game: AnyGame, { state }: Match): void => {
  if (!same(game.state.parse(JSON.parse(JSON.stringify(state))), state)) {
    fail(`${game.id}: a saved state comes back different`);
  }
};

/** Deals again what a viewer can't know, and looks for a difference in what they get. */
const checkLeaks = (
  trial: AnyTrial,
  before: Match,
  action: Action | null,
  now: number,
  after: Advance,
  viewer: Viewer,
  random: Random,
): void => {
  const { game } = trial;
  const who = viewer.seats.length === 0 ? 'who only watches' : viewer.seats.join(' and ');
  const hidden = trial.redeal(after.match.state, after.match.state, viewer, random);
  if (!same(game.view(hidden, viewer), game.view(after.match.state, viewer))) {
    fail(`${game.id}: the view tells ${who} something they shouldn't know`);
  }
  if (!action) {
    return;
  }
  const disguised =
    action.kind === 'move' && trial.otherMove && !viewer.seats.includes(action.seat)
      ? {
          ...action,
          move: trial.otherMove(action.move, action.seat, after.match.state, viewer, random),
        }
      : action;
  const other = act(
    game,
    { ...before, state: trial.redeal(before.state, after.match.state, viewer, random) },
    disguised,
    now,
  );
  const told = (events: readonly unknown[]): unknown[] =>
    events.map((event) => game.seen(event, viewer));
  if (!same(told(other.events), told(after.events))) {
    fail(
      `${game.id}: an event tells ${who} something they shouldn't know, after ${JSON.stringify(action)}`,
    );
  }
  if (!same(game.view(other.match.state, viewer), game.view(after.match.state, viewer))) {
    fail(
      `${game.id}: the next view tells ${who} something they shouldn't know, after ${JSON.stringify(action)}`,
    );
  }
};

/** However it's going, if everyone leaves it's over, with everyone in the ranking. */
const checkDesertion = (
  game: AnyGame,
  match: Match,
  seats: readonly SeatId[],
  now: number,
): void => {
  let left = match;
  for (const seat of seats) {
    left = leaveMatch(game, left, seat, now).match;
  }
  checkRanking(game, left, seats);
};

const checkRanking = (game: AnyGame, match: Match, seats: readonly SeatId[]): void => {
  const placed = (resultOf(game, match) ?? fail(`${game.id} goes on without anyone`)).flat();
  if (placed.length !== seats.length || seats.some((seat) => !placed.includes(seat))) {
    fail(`${game.id}: the ranking doesn't have everyone once: ${JSON.stringify(placed)}`);
  }
};

/** A step of a match: what was done, when, and how it left it. */
export interface Played extends Advance {
  /** Null for the first: it had just been dealt. */
  readonly action: Action | null;
  readonly now: number;
}

/** A match somebody already played, played again with today's rules. */
export const replay = (
  { game }: AnyTrial,
  {
    config,
    seats,
    seed,
    played,
  }: {
    readonly config: unknown;
    readonly seats: readonly SeatId[];
    readonly seed: RandomState;
    readonly played: readonly { readonly now: number; readonly action: Action }[];
  },
): Match[] => {
  const matches = [startMatch(game, config, seats, seed).match];
  for (const { now, action } of played) {
    matches.push(act(game, matches.at(-1) as Match, action, now).match);
  }
  return matches;
};

export interface PlayOptions {
  /** Now and then somebody runs out of time, is skipped, or leaves. */
  readonly mishaps?: boolean;
  readonly leaks?: boolean;
  /** Called with every state, the first one included. */
  readonly visit?: (played: Played) => void;
}

/** A whole match between players who choose at random, checked at every step. The same seed gives the same match. */
export const playThrough = (
  trial: AnyTrial,
  config: unknown,
  seats: readonly SeatId[],
  seed: RandomState,
  { mishaps = true, leaks = true, visit }: PlayOptions = {},
): { match: Match; steps: number } => {
  const { game } = trial;
  // The players' choices don't come out of the match's own chance: that would change what it deals.
  const chance = openRandom({ seed: seed.seed.split('').toReversed().join(''), used: 1_000_000 });
  let now = 0;
  let steps = 0;
  let advance = startMatch(game, config, seats, seed);

  const check = (before: Match, action: Action | null): void => {
    freeze(advance);
    checkSaved(game, advance.match);
    if (leaks) {
      for (const viewer of [[], [chance.pick(seats)], chance.shuffle(seats).slice(0, 2)]) {
        checkLeaks(trial, before, action, now, advance, { seats: viewer }, chance);
      }
    }
    if (chance.int(1, 10) === 1) {
      checkDesertion(game, advance.match, chance.shuffle(seats), now);
    }
    visit?.({ ...advance, action, now });
  };
  check(advance.match, null);

  while (resultOf(game, advance.match) === null) {
    steps += 1;
    if (steps > trial.bound(config)) {
      fail(`${game.id} hasn't ended after ${steps} steps: ${JSON.stringify(config)}`);
    }
    const before = advance.match;
    const { state } = before;
    const waiting = game.waiting(state);
    const movers = [...waiting, ...game.free(state)];
    const deadline = game.deadline(state);
    if (deadline !== null && deadline < now) {
      fail(`${game.id}: a deadline in the past`);
    }
    const mishap = mishaps ? chance.int(1, 100) : 100;

    let action: Action;
    if (mishap === 1) {
      action = { kind: 'leave', seat: chance.pick(seats) };
    } else if (waiting.length > 0 && mishap <= 4) {
      action = { kind: 'skip', seat: chance.pick(waiting) };
    } else if (movers.length > 0 && (deadline === null || (now < deadline && mishap > 8))) {
      // Once it's time, that comes first, as in a room.
      const seat = chance.pick(movers);
      action = { kind: 'move', seat, move: trial.move(state, seat, chance) };
    } else if (deadline === null) {
      return fail(`${game.id} is stuck: it waits for nobody and for no time`);
    } else {
      action = { kind: 'timeout' };
    }

    const idle = chance.int(0, 3_000);
    now =
      action.kind === 'timeout' && deadline !== null
        ? deadline
        : Math.min(now + idle, deadline ?? Infinity);

    // Somebody who isn't being waited for, nor free to play, has nothing to say.
    const other = seats.find((seat) => !movers.includes(seat));
    if (action.kind === 'move' && other !== undefined) {
      if (!isRefusal(playMove(game, before, other, action.move, now))) {
        fail(`${game.id} let ${other} play out of turn`);
      }
    }
    advance = act(game, before, action, now);
    check(before, action);
  }

  checkRanking(game, advance.match, seats);
  const { state: last } = advance.match;
  if (game.waiting(last).length > 0 || game.free(last).length > 0 || game.deadline(last) !== null) {
    fail(`${game.id}: it's over and it's still waiting`);
  }
  return { match: advance.match, steps };
};

/** `s1`, `s2`… as many as these settings take, from the fewest to the most. */
export const someSeats = ({ game }: AnyTrial, config: unknown, random: Random): SeatId[] => {
  const { min, max } = game.seating(config);
  return Array.from({ length: random.int(min, max) }, (_, index) => `s${index + 1}`);
};
