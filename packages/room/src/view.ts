import type { SeatId } from '@playtypus/engine/game';

import type { Games } from './playing.js';
import type { News, Room, Theme } from './room.js';

import { clockAt, gameOf, skipAt, whyNotStart } from './playing.js';
import { emptySince, isAway, isPlaying, limits, seatsOf } from './room.js';

/** All that a device gets to know. No device's or guest's id is in it: they're what tells a person apart. */
export interface RoomView {
  readonly code: string;
  readonly name: readonly [number, number];
  readonly theme: Theme;
  readonly listed: boolean;
  readonly locked: boolean;
  readonly seats: readonly {
    readonly id: SeatId;
    readonly name: string;
    readonly avatar: number;
    readonly mine: boolean;
    readonly host: boolean;
    readonly away: boolean;
    readonly sitsOut: boolean;
    readonly wins: number;
    /** The same number for those who share a device; null for whoever has their own. */
    readonly shares: number | null;
  }[];
  readonly watching: number;
  readonly tv: boolean;
  /** Whether this device has the host's powers. */
  readonly hosting: boolean;
  /** Seats somebody is asking for: the host's to answer. */
  readonly claims: readonly SeatId[];
  /** The one this device is asking for. */
  readonly asking: SeatId | null;
  readonly game: string;
  readonly config: unknown;
  /** Why a match couldn't start now. */
  readonly notYet: string | null;
  readonly notice: Room['notice'];
  readonly match: {
    readonly game: string;
    readonly players: readonly {
      readonly id: SeatId;
      readonly name: string;
      readonly avatar: number;
    }[];
    readonly view: unknown;
    /** The match's clock, now, and whether it's running. Deadlines in `view` are on it. */
    readonly clock: number;
    readonly running: boolean;
    readonly waiting: readonly SeatId[];
    /** In how long whoever isn't there will be skipped. */
    readonly skips: readonly { readonly seat: SeatId; readonly inMs: number }[];
    readonly result: readonly (readonly SeatId[])[] | null;
  } | null;
}

const matchFor = (
  games: Games,
  room: Room,
  mine: readonly SeatId[],
  now: number,
): RoomView['match'] => {
  if (!room.playing) {
    return null;
  }
  const { match, players, clock, result } = room.playing;
  const game = gameOf(games, match.game);
  return {
    game: match.game,
    players,
    view: game.view(match.state, { seats: mine }),
    clock: clockAt(room.playing, now),
    running: clock.since !== null,
    waiting: result ? [] : game.waiting(match.state),
    skips: room.seats.flatMap((seat) => {
      const at = skipAt(games, room, seat);
      return at === null ? [] : [{ seat: seat.id, inMs: Math.max(0, at - now) }];
    }),
    result,
  };
};

export const viewFor = (games: Games, room: Room, device: string, now: number): RoomView => {
  const shared = [...new Set(room.seats.map((seat) => seat.device))].filter(
    (id) => seatsOf(room, id).length > 1,
  );
  const hosting = room.acting === device;
  return {
    code: room.code,
    name: room.name,
    theme: room.theme,
    listed: room.listed,
    locked: room.locked,
    seats: room.seats.map((seat) => ({
      id: seat.id,
      name: seat.name,
      avatar: seat.avatar,
      mine: seat.device === device,
      host: seat.device === room.acting,
      away: isAway(room.devices[seat.device]),
      sitsOut: seat.sitsOut,
      wins: seat.wins,
      shares: shared.includes(seat.device) ? shared.indexOf(seat.device) + 1 : null,
    })),
    watching: Object.entries(room.devices).filter(
      ([id, each]) => !each.tv && !isAway(each) && seatsOf(room, id).length === 0,
    ).length,
    tv: Object.values(room.devices).some((each) => each.tv && !isAway(each)),
    hosting,
    claims: hosting ? [...new Set(room.claims.map((claim) => claim.seat))] : [],
    asking: room.claims.find((claim) => claim.device === device)?.seat ?? null,
    game: room.game,
    config: room.config,
    notYet: whyNotStart(games, room),
    notice: room.notice,
    match: matchFor(
      games,
      room,
      seatsOf(room, device).map((seat) => seat.id),
      now,
    ),
  };
};

/** The news as a device may hear them, in order. */
export const newsFor = (games: Games, room: Room, device: string, news: readonly News[]): News[] =>
  news.flatMap((each): News[] => {
    if (each.kind === 'removed') {
      return each.device === device ? [each] : [];
    }
    if (each.kind !== 'game' || !room.playing) {
      return each.kind === 'game' ? [] : [each];
    }
    const game = gameOf(games, room.playing.match.game);
    const viewer = { seats: seatsOf(room, device).map((seat) => seat.id) };
    const events = each.events
      .map((event) => game.seen(event, viewer))
      .filter((event) => event !== null);
    return [{ kind: 'game', events }];
  });

/** What the public lobby says of a room that's in it. */
export interface Listing {
  readonly code: string;
  readonly name: readonly [number, number];
  readonly theme: Theme;
  readonly game: string;
  readonly config: unknown;
  readonly avatars: readonly number[];
  readonly playing: boolean;
  readonly full: boolean;
}

/** Null if it isn't in the lobby, or nobody would find anybody there. */
export const listingOf = (room: Room): Listing | null =>
  room.listed && !room.locked && emptySince(room) === null
    ? {
        code: room.code,
        name: room.name,
        theme: room.theme,
        game: room.game,
        config: room.config,
        avatars: room.seats.map((seat) => seat.avatar),
        playing: isPlaying(room),
        full: room.seats.length >= limits.seats,
      }
    : null;
