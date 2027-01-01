import type { AnyGame } from '@playtypus/engine/game';
import type { Advance, Match } from '@playtypus/engine/match';
import type { RandomState } from '@playtypus/engine/random';

import { leaveMatch, resultOf, skipSeat, startMatch, timeoutMatch } from '@playtypus/engine/match';

import type { Outcome, Playing, Room, Seat } from './room.js';

import { awayFrom, done, isAway, isPlaying, limits, refuse, seatById, times } from './room.js';

export type { Match };
export type Games = (id: string) => AnyGame | null;

export const gameOf = (games: Games, id: string): AnyGame => {
  const game = games(id);
  if (!game) {
    throw new Error(`There's no game ${id}`);
  }
  return game;
};

type InMatch = Room & { playing: Playing };

export const clockAt = ({ clock }: Playing, now: number): number =>
  clock.elapsed + (clock.since === null ? 0 : now - clock.since);

const waiting = (games: Games, { match, result }: Playing): readonly string[] =>
  result === null ? gameOf(games, match.game).waiting(match.state) : [];

/** The match has moved. `answered` is the seat that made it, if one did: it's no longer owed an answer. */
export const moveOn = (
  games: Games,
  room: InMatch,
  { match, events }: Advance,
  now: number,
  answered: string | null,
): Outcome => {
  const before = room.playing;
  const result = resultOf(gameOf(games, match.game), match);
  const next: Playing = {
    ...before,
    match,
    result: result?.map((place) => [...place]) ?? null,
    clock: result ? { elapsed: clockAt(before, now), since: null } : before.clock,
  };
  const asked = Object.fromEntries(
    waiting(games, next).map((seat) => [
      seat,
      seat === answered ? now : (before.asked[seat] ?? now),
    ]),
  );
  const winners = result?.[0] ?? [];
  return done(
    {
      ...room,
      playing: { ...next, asked },
      seats: room.seats.map((seat) =>
        winners.includes(seat.id) ? { ...seat, wins: seat.wins + 1 } : seat,
      ),
    },
    { kind: 'game', events },
  );
};

/** Why a match can't start with these seats and settings, or null. */
export const whyNotStart = (games: Games, room: Room): string | null => {
  const game = gameOf(games, room.game);
  const { min, max, oneDeviceEach } = game.seating(room.config);
  const seats = room.seats.filter((seat) => !seat.sitsOut);
  if (room.listed && game.amongFriends) {
    return 'amongFriends';
  }
  if (seats.length < min) {
    return 'tooFewPlayers';
  }
  if (seats.length > max) {
    return 'tooManyPlayers';
  }
  return oneDeviceEach && new Set(seats.map((seat) => seat.device)).size < seats.length
    ? 'oneDeviceEach'
    : null;
};

export const start = (games: Games, room: Room, seed: RandomState, now: number): Outcome => {
  const reason = isPlaying(room) ? 'alreadyPlaying' : whyNotStart(games, room);
  if (reason) {
    return refuse(room, reason);
  }
  const players = room.seats.filter((seat) => !seat.sitsOut);
  const advance = startMatch(
    gameOf(games, room.game),
    room.config,
    players.map((seat) => seat.id),
    seed,
  );
  const playing: Playing = {
    match: advance.match,
    players: players.map(({ id, name, avatar }) => ({ id, name, avatar })),
    clock: { elapsed: 0, since: now },
    hold: null,
    asked: {},
    missed: {},
    result: null,
  };
  return moveOn(games, { ...room, playing, notice: null }, advance, now, null);
};

/** The seats of this match that somebody still holds. */
const players = (room: InMatch): Seat[] =>
  room.playing.match.seats.flatMap((id) => {
    const seat = seatById(room, id);
    return seat ? [seat] : [];
  });

const missATurn = (room: InMatch, seats: readonly string[]): InMatch => ({
  ...room,
  playing: {
    ...room.playing,
    missed: {
      ...room.playing.missed,
      ...Object.fromEntries(seats.map((seat) => [seat, (room.playing.missed[seat] ?? 0) + 1])),
    },
  },
});

export const skip = (games: Games, room: InMatch, seat: string, now: number): Outcome => {
  const { match } = room.playing;
  const advance = skipSeat(gameOf(games, match.game), match, seat, clockAt(room.playing, now));
  // Somebody who's here and was hurried hasn't gone anywhere.
  const missed = isAway(room.devices[seatById(room, seat)?.device ?? '']) ? [seat] : [];
  return moveOn(games, missATurn(room, missed), advance, now, seat);
};

/** A seat leaves for good: the game goes on without it. */
export const leave = (games: Games, room: Room, seat: string, now: number): Outcome => {
  if (!isPlaying(room) || !room.playing.match.seats.includes(seat)) {
    return done(room);
  }
  const { match } = room.playing;
  const advance = leaveMatch(gameOf(games, match.game), match, seat, clockAt(room.playing, now));
  return moveOn(games, room, advance, now, null);
};

/** The clock runs again, and nobody pays for the time it didn't. */
const run = (games: Games, room: InMatch, now: number): InMatch => ({
  ...room,
  playing: {
    ...room.playing,
    clock: { elapsed: room.playing.clock.elapsed, since: now },
    hold: null,
    asked: Object.fromEntries(waiting(games, room.playing).map((seat) => [seat, now])),
  },
});

/** Somebody who plays is back. */
export const resume = (games: Games, room: Room, device: string, now: number): Room => {
  if (!isPlaying(room)) {
    return room;
  }
  const back = players(room).filter((seat) => seat.device === device);
  if (back.length === 0) {
    return room;
  }
  const forgiven: InMatch = {
    ...room,
    playing: {
      ...room.playing,
      missed: { ...room.playing.missed, ...Object.fromEntries(back.map((seat) => [seat.id, 0])) },
    },
  };
  const { clock, hold } = room.playing;
  if (clock.since !== null) {
    return forgiven;
  }
  const isHere = (id: string): boolean =>
    room.devices[seatById(room, id)?.device ?? '']?.lostAt === null;
  // If it's nobody's turn in particular, whoever came back first would have the board to themselves.
  const awaited = waiting(games, room.playing);
  const wanted = awaited.length > 0 ? awaited : players(room).map(({ id }) => id);
  return hold && !wanted.every(isHere)
    ? {
        ...forgiven,
        playing: { ...forgiven.playing, hold: { until: hold.until ?? now + times.hold } },
      }
    : run(games, forgiven, now);
};

/** When a seat that isn't there will be skipped, if it comes to that. A game with a clock looks after itself. */
export const skipAt = (games: Games, room: Room, seat: Seat): number | null => {
  if (!isPlaying(room) || room.playing.clock.since === null) {
    return null;
  }
  const { match, asked, missed } = room.playing;
  const since = asked[seat.id];
  const device = room.devices[seat.device];
  const away = awayFrom(device);
  if (since === undefined || away === null) {
    return null;
  }
  if ((missed[seat.id] ?? 0) >= limits.missed) {
    return Math.max(since, away);
  }
  return gameOf(games, match.game).deadline(match.state) === null
    ? Math.max(since, device?.lostAt ?? since) + times.skip
    : null;
};

export interface Due {
  readonly at: number;
  readonly act: (now: number) => Outcome;
}

/** What time will do to the match. */
export const matchDue = (games: Games, room: Room): Due[] => {
  if (!isPlaying(room)) {
    return [];
  }
  const { playing } = room;
  if (playing.clock.since === null) {
    const until = playing.hold?.until ?? null;
    return until === null ? [] : [{ at: until, act: (now) => done(run(games, room, now)) }];
  }
  const { elapsed, since } = playing.clock;
  const game = gameOf(games, playing.match.game);
  const list: Due[] = [];

  const deadline = game.deadline(playing.match.state);
  if (deadline !== null) {
    list.push({
      at: since + deadline - elapsed + (waiting(games, playing).length > 0 ? times.grace : 0),
      act: (now) => {
        const late = waiting(games, playing).filter((id) =>
          isAway(room.devices[seatById(room, id)?.device ?? '']),
        );
        const advance = timeoutMatch(game, playing.match, clockAt(playing, now));
        return moveOn(games, missATurn(room, late), advance, now, null);
      },
    });
  }

  const aways = players(room).map((seat) => awayFrom(room.devices[seat.device]));
  if (aways.every((from) => from !== null)) {
    list.push({
      at: Math.max(...aways.map((from) => from ?? 0)),
      // Everyone's away: the match waits, its clock too.
      act: (now) =>
        done({
          ...room,
          playing: { ...playing, clock: { elapsed: clockAt(playing, now), since: null } },
        }),
    });
    return list;
  }

  for (const seat of players(room)) {
    const at = skipAt(games, room, seat);
    if (at !== null) {
      list.push({ at, act: (now) => skip(games, room, seat.id, now) });
    }
  }
  return list;
};
