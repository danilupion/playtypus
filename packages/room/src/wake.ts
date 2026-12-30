import type { AnyGame } from '@playtypus/engine/game';

import type { World } from './happen.js';
import type { Games, Match } from './playing.js';
import type { Outcome, Playing, Room } from './room.js';

import { tick } from './happen.js';
import { clockAt, gameOf } from './playing.js';
import { roomSchema } from './room.js';

/** Whether today's rules can go on with a match that was saved. */
const canGoOn = (game: AnyGame | null, match: Match): boolean =>
  game !== null && game.version === match.version && game.state.safeParse(match.state).success;

/** Its rules may have changed while it was away: then the match can't go on, and perhaps not even the settings. */
const checked = (games: Games, room: Room, standard: string): Room => {
  const game = games(room.game);
  const id = game ? room.game : standard;
  const config = game?.config.safeParse(room.config);
  const { playing } = room;
  const lost = playing !== null && !canGoOn(games(playing.match.game), playing.match);
  return {
    ...room,
    game: id,
    config: config?.success ? config.data : gameOf(games, id).presets[0]?.config,
    playing: lost ? null : playing,
    notice: lost && playing.result === null ? 'gameChanged' : room.notice,
  };
};

const held = (playing: Playing, stoppedAt: number): Playing =>
  playing.clock.since === null
    ? playing
    : {
        ...playing,
        clock: { elapsed: clockAt(playing, Math.max(stoppedAt, playing.clock.since)), since: null },
        hold: { until: null },
      };

export interface Restart {
  /** When the server that saved it was last heard of. */
  readonly stoppedAt: number;
  readonly startedAt: number;
  /** The game of a room whose own isn't here any more. */
  readonly standard: string;
}

/**
 * A room as it was saved by a server that isn't there any more. The time between the two servers counts for nothing:
 * every clock goes on from where it was, and those who were here lost their connection when this one started. Null if
 * it isn't a room as rooms are today.
 */
export const wake = (
  saved: unknown,
  { stoppedAt, startedAt, standard }: Restart,
  world: World,
): Outcome | null => {
  const read = roomSchema.safeParse(saved);
  if (!read.success) {
    return null;
  }
  const room = checked(world.games, read.data, standard);
  const gap = Math.max(0, startedAt - stoppedAt);
  const devices = Object.fromEntries(
    Object.entries(room.devices).map(([id, device]) => [
      id,
      {
        ...device,
        connections: 0,
        lostAt: device.lostAt === null ? startedAt : device.lostAt + gap,
      },
    ]),
  );
  return tick({ ...room, devices, playing: room.playing && held(room.playing, stoppedAt) }, world);
};
