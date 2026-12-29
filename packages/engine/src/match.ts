import { z } from 'zod';

import type { AnyGame, Moment, Ranking, Refusal, SeatId, Step } from './game.js';
import type { RandomState } from './random.js';

import { isRefusal } from './game.js';
import { openRandom, randomStateSchema } from './random.js';

/** A match as it's saved: everything needed to go on with it, somewhere else and later. */
export const matchSchema = z.object({
  game: z.string(),
  version: z.number().int(),
  config: z.unknown(),
  seats: z.array(z.string()),
  state: z.unknown(),
  random: randomStateSchema,
});
export type Match = z.infer<typeof matchSchema>;

export interface Advance {
  readonly match: Match;
  readonly events: readonly unknown[];
}

const run = (
  match: Match,
  now: number,
  act: (at: Moment) => Step<unknown, unknown> | Refusal,
): Advance | Refusal => {
  const random = openRandom(match.random);
  const outcome = act({ now, random });
  return isRefusal(outcome)
    ? outcome
    : { match: { ...match, state: outcome.state, random: random.state() }, events: outcome.events };
};

/** For what a game can't refuse. */
const always = (outcome: Advance | Refusal): Advance => {
  if (isRefusal(outcome)) {
    throw new Error(`Refused: ${outcome.refused}`);
  }
  return outcome;
};

export const startMatch = (
  game: AnyGame,
  config: unknown,
  seats: readonly SeatId[],
  seed: RandomState,
): Advance => {
  const checked = game.config.parse(config);
  const { min, max } = game.seating(checked);
  if (seats.length < min || seats.length > max || new Set(seats).size !== seats.length) {
    throw new RangeError(`${game.id} is for ${min} to ${max} players, not ${seats.length}`);
  }
  const match: Match = {
    game: game.id,
    version: game.version,
    config: checked,
    seats: [...seats],
    state: null,
    random: seed,
  };
  return always(run(match, 0, (at) => game.setup(checked, seats, at)));
};

/** A move, as it came: it's checked here. */
export const playMove = (
  game: AnyGame,
  match: Match,
  seat: SeatId,
  move: unknown,
  now: number,
): Advance | Refusal => {
  const checked = game.move.safeParse(move);
  if (!checked.success) {
    return { refused: 'notAMove' };
  }
  if (!match.seats.includes(seat) || game.result(match.state) !== null) {
    return { refused: 'notPlaying' };
  }
  return run(match, now, (at) => game.play(match.state, seat, checked.data, at));
};

export const timeoutMatch = (game: AnyGame, match: Match, now: number): Advance =>
  always(run(match, now, (at) => game.timeout(match.state, at)));

export const skipSeat = (game: AnyGame, match: Match, seat: SeatId, now: number): Advance =>
  always(run(match, now, (at) => game.skip(match.state, seat, at)));

export const leaveMatch = (game: AnyGame, match: Match, seat: SeatId, now: number): Advance =>
  always(run(match, now, (at) => game.leave(match.state, seat, at)));

export const resultOf = (game: AnyGame, match: Match): Ranking | null => game.result(match.state);
