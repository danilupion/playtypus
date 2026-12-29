import type { RandomState } from '@playtypus/engine/random';

import { isRefusal } from '@playtypus/engine/game';
import { playMove } from '@playtypus/engine/match';
import { z } from 'zod';

import type { Due, Games } from './playing.js';
import type { Guest, Outcome, Room, Seat } from './room.js';

import { clockAt, gameOf, leave, matchDue, moveOn, resume, skip, start } from './playing.js';
import {
  done,
  guestSchema,
  isAway,
  isPlaying,
  limits,
  reactions,
  refuse,
  seatById,
  seatsOf,
  themes,
  times,
} from './room.js';

/** Everything a room needs from outside: the games, the time, and chance for a new match. */
export interface World {
  readonly games: Games;
  readonly now: number;
  readonly seed: () => RandomState;
}

const seat = z.string();

/** What a device can ask for. Those of the second half are the host's. */
export const commandSchema = z.discriminatedUnion('kind', [
  /** Take a seat for one of the device's guests: whose details aren't the browser's to give. */
  z.strictObject({ kind: z.literal('sit'), guest: guestSchema }),
  z.strictObject({ kind: z.literal('stand'), seat }),
  z.strictObject({ kind: z.literal('sitOut'), seat, out: z.boolean() }),
  z.strictObject({ kind: z.literal('move'), seat, move: z.unknown() }),
  z.strictObject({ kind: z.literal('react'), seat, reaction: z.enum(reactions) }),
  /** Ask for the seat of a device that isn't there: the same person, on another phone. */
  z.strictObject({ kind: z.literal('claim'), seat }),

  z.strictObject({ kind: z.literal('answer'), seat, give: z.boolean() }),
  z.strictObject({ kind: z.literal('settings'), game: z.string(), config: z.unknown() }),
  z.strictObject({ kind: z.literal('start') }),
  z.strictObject({ kind: z.literal('toLobby') }),
  z.strictObject({ kind: z.literal('skip'), seat }),
  z.strictObject({ kind: z.literal('nudge'), seat }),
  z.strictObject({ kind: z.literal('remove'), seat }),
  z.strictObject({ kind: z.literal('theme'), theme: z.enum(themes) }),
  z.strictObject({ kind: z.literal('list'), listed: z.boolean() }),
  z.strictObject({ kind: z.literal('lock'), locked: z.boolean() }),
]);
export type Command = z.infer<typeof commandSchema>;

const forHosts: ReadonlySet<Command['kind']> = new Set<Command['kind']>([
  'answer',
  'settings',
  'start',
  'toLobby',
  'skip',
  'nudge',
  'remove',
  'theme',
  'list',
  'lock',
] as const);

/** Whoever has the host's powers at a given moment: the host, unless they've been away for too long. */
const actingAt = (room: Room, now: number): string => {
  const { lostAt } = room.devices[room.host] ?? { lostAt: -Infinity };
  if (lostAt === null || now < lostAt + times.standIn) {
    return room.host;
  }
  const here = room.seats
    .filter(({ device }) => !isAway(room.devices[device]))
    .toSorted((a, b) => a.joinedAt - b.joinedAt);
  return here[0]?.device ?? room.host;
};

/** Every change ends here: who's acting as host may have changed with it. */
const settle = (outcome: Outcome, now: number): Outcome => {
  const { room } = outcome;
  // A host who left on purpose doesn't come back to it.
  const host = room.devices[room.host] ? room.host : actingAt(room, now);
  const acting = actingAt({ ...room, host }, now);
  return host === room.host && acting === room.acting
    ? outcome
    : { ...outcome, room: { ...room, host, acting } };
};

export const openRoom = (
  {
    code,
    name,
    device,
    game,
  }: { code: string; name: [number, number]; device: string; game: string },
  { games, now }: World,
): Room => ({
  code,
  name,
  theme: 'album',
  listed: false,
  locked: false,
  host: device,
  acting: device,
  devices: {
    [device]: { joinedAt: now, connections: 0, lostAt: now, away: false, tv: false, answers: [] },
  },
  banned: [],
  seats: [],
  nextSeat: 1,
  claims: [],
  game,
  config: gameOf(games, game).presets[0]?.config,
  playing: null,
});

const enter = (
  room: Room,
  device: string,
  { tv }: { tv: boolean },
  { games, now }: World,
): Outcome => {
  const known = room.devices[device];
  if (room.banned.includes(device)) {
    return refuse(room, 'removed');
  }
  if (!known && room.locked) {
    return refuse(room, 'locked');
  }
  if (!known && Object.keys(room.devices).length >= limits.devices) {
    return refuse(room, 'full');
  }
  const here = {
    ...(known ?? { joinedAt: now, connections: 0, answers: [] }),
    connections: (known?.connections ?? 0) + 1,
    lostAt: null,
    away: false,
    // Somebody plays on it: it isn't a TV, whatever it says.
    tv: tv && seatsOf(room, device).length === 0,
  };
  const joined: Room = {
    ...room,
    devices: { ...room.devices, [device]: here },
    // They're back: their seats aren't up for grabs.
    claims: room.claims.filter((claim) => seatById(room, claim.seat)?.device !== device),
  };
  return settle(done(resume(games, joined, device, now)), now);
};

const drop = (room: Room, device: string, { now }: World): Outcome => {
  const known = room.devices[device];
  if (!known || known.connections === 0) {
    return done(room);
  }
  const connections = known.connections - 1;
  const left = { ...known, connections, lostAt: connections === 0 ? now : null };
  return settle(done({ ...room, devices: { ...room.devices, [device]: left } }), now);
};

/** The avatar they like, or the next one nobody has. */
const freeAvatar = (room: Room, liked: number): number => {
  const order = Array.from(
    { length: limits.avatars },
    (_, step) => ((liked - 1 + step) % limits.avatars) + 1,
  );
  return order.find((avatar) => room.seats.every((each) => each.avatar !== avatar)) ?? liked;
};

const sit = (room: Room, device: string, guest: Guest, now: number): Outcome => {
  if (room.devices[device]?.tv) {
    return refuse(room, 'tvDoesNotPlay');
  }
  if (room.seats.some((each) => each.guest === guest.id)) {
    return refuse(room, 'alreadyHere');
  }
  if (room.seats.length >= limits.seats) {
    return refuse(room, 'full');
  }
  const taken: Seat = {
    id: `s${room.nextSeat}`,
    guest: guest.id,
    name: guest.name,
    avatar: freeAvatar(room, guest.avatar),
    device,
    joinedAt: now,
    sitsOut: false,
    wins: 0,
  };
  return done({ ...room, seats: [...room.seats, taken], nextSeat: room.nextSeat + 1 });
};

/** Out of the match first, and then out of the room. */
const stand = (games: Games, room: Room, seats: readonly string[], now: number): Outcome => {
  let left = done(room);
  for (const each of seats) {
    const next = leave(games, left.room, each, now);
    left = { ...next, news: [...left.news, ...next.news] };
  }
  return {
    ...left,
    room: {
      ...left.room,
      seats: left.room.seats.filter((each) => !seats.includes(each.id)),
      claims: left.room.claims.filter((claim) => !seats.includes(claim.seat)),
    },
  };
};

const forget = (room: Room, device: string): Room => {
  const { [device]: _, ...devices } = room.devices;
  return { ...room, devices, claims: room.claims.filter((claim) => claim.device !== device) };
};

const remove = (games: Games, room: Room, target: Seat, now: number): Outcome => {
  // Whoever stands in has the same powers, but not over the one they stand in for.
  if (target.device === room.host && room.host !== room.acting) {
    return refuse(room, 'theHost');
  }
  if (target.device === room.acting) {
    return stand(games, room, [target.id], now);
  }
  const ids = seatsOf(room, target.device).map((each) => each.id);
  const left = stand(games, room, ids, now);
  return {
    ...left,
    room: { ...forget(left.room, target.device), banned: [...room.banned, target.device] },
    news: [...left.news, { kind: 'removed', device: target.device }],
  };
};

/** Somebody else's phone takes over a seat, and the clock isn't against them. */
const answerClaim = (
  games: Games,
  room: Room,
  target: Seat,
  give: boolean,
  now: number,
): Outcome => {
  const claim = room.claims.find((each) => each.seat === target.id);
  if (!claim) {
    return refuse(room, 'nobodyAsked');
  }
  const answered: Room = { ...room, claims: room.claims.filter((each) => each !== claim) };
  if (!give) {
    return done(answered);
  }
  const seats = room.seats.map((each) =>
    each.id === target.id ? { ...each, device: claim.device } : each,
  );
  const given: Room = {
    ...answered,
    seats,
    claims: answered.claims.filter((each) => each.seat !== target.id),
  };
  const here = room.devices[claim.device]?.lostAt === null;
  return done(here ? resume(games, given, claim.device, now) : given);
};

const settings = (games: Games, room: Room, id: string, config: unknown): Outcome => {
  const game = games(id);
  if (!game) {
    return refuse(room, 'noSuchGame');
  }
  if (isPlaying(room)) {
    return refuse(room, 'alreadyPlaying');
  }
  const checked = game.config.safeParse(config);
  if (checked.success) {
    return done({ ...room, game: id, config: checked.data });
  }
  // Only a game's own reasons are keys, and the first is enough: the form shows each as it's being filled in.
  const reason = checked.error.issues.find((issue) => issue.code === 'custom');
  return refuse(room, reason?.message ?? 'badSettings');
};

const move = (games: Games, room: Room, mine: Seat, what: unknown, now: number): Outcome => {
  if (!isPlaying(room)) {
    return refuse(room, 'notPlaying');
  }
  const { match } = room.playing;
  const advance = playMove(
    gameOf(games, match.game),
    match,
    mine.id,
    what,
    clockAt(room.playing, now),
  );
  return isRefusal(advance)
    ? refuse(room, advance.refused)
    : moveOn(games, room, advance, now, mine.id);
};

/** The host's hurry, a word or a skip: at once for whoever is away, after a while for whoever isn't. */
const hurry = (
  games: Games,
  room: Room,
  target: Seat,
  how: 'nudge' | 'skip',
  now: number,
): Outcome => {
  const since = isPlaying(room) ? room.playing.asked[target.id] : undefined;
  if (!isPlaying(room) || since === undefined) {
    return refuse(room, 'notTheirTurn');
  }
  if (!isAway(room.devices[target.device]) && now < since + times.skip) {
    return refuse(room, 'tooSoon');
  }
  return how === 'skip'
    ? skip(games, room, target.id, now)
    : done(room, { kind: 'nudge', seat: target.id });
};

const run = (
  room: Room,
  device: string,
  command: Command,
  { games, now, seed }: World,
): Outcome => {
  if (forHosts.has(command.kind) && room.acting !== device) {
    return refuse(room, 'onlyTheHost');
  }
  const target = 'seat' in command ? seatById(room, command.seat) : undefined;
  if ('seat' in command && !target) {
    return refuse(room, 'noSuchSeat');
  }
  if (target) {
    switch (command.kind) {
      case 'claim':
        if (room.devices[device]?.tv) {
          return refuse(room, 'tvDoesNotPlay');
        }
        if (!isAway(room.devices[target.device])) {
          return refuse(room, 'theyAreHere');
        }
        return room.claims.some((claim) => claim.device === device)
          ? refuse(room, 'alreadyAsked')
          : done({ ...room, claims: [...room.claims, { seat: target.id, device }] });
      case 'answer':
        return answerClaim(games, room, target, command.give, now);
      case 'skip':
      case 'nudge':
        return hurry(games, room, target, command.kind, now);
      case 'remove':
        return remove(games, room, target, now);
      default:
    }
    if (target.device !== device) {
      return refuse(room, 'notYourSeat');
    }
  }
  const mine = target as Seat;
  switch (command.kind) {
    case 'sit':
      return sit(room, device, command.guest, now);
    case 'stand':
      return stand(games, room, [mine.id], now);
    case 'sitOut':
      return done({
        ...room,
        seats: room.seats.map((each) => (each === mine ? { ...each, sitsOut: command.out } : each)),
      });
    case 'move':
      return move(games, room, mine, command.move, now);
    case 'react':
      return done(room, { kind: 'reaction', seat: mine.id, reaction: command.reaction });
    case 'settings':
      return settings(games, room, command.game, command.config);
    case 'start':
      return start(games, room, seed(), now);
    case 'toLobby':
      return done({ ...room, playing: null });
    case 'theme':
      return done({ ...room, theme: command.theme });
    case 'list':
      return done({ ...room, listed: command.listed });
    case 'lock':
      return done({ ...room, locked: command.locked });
    default:
      return refuse(room, 'notACommand');
  }
};

const answerTo = (
  room: Room,
  device: string,
  id: string,
  command: Command,
  world: World,
): Outcome => {
  const known = room.devices[device];
  if (!known) {
    return refuse(room, 'notInTheRoom');
  }
  const before = known.answers.find((answer) => answer.id === id);
  if (before) {
    return { room, news: [], refused: before.refused };
  }
  const outcome = run(room, device, command, world);
  const still = outcome.room.devices[device];
  const answers = [...known.answers, { id, refused: outcome.refused }].slice(-limits.remembered);
  const answered = still
    ? { ...outcome.room, devices: { ...outcome.room.devices, [device]: { ...still, answers } } }
    : outcome.room;
  return settle({ ...outcome, room: answered }, world.now);
};

const goAway = (room: Room, device: string, { games, now }: World): Outcome => {
  const ids = seatsOf(room, device).map((each) => each.id);
  const left = stand(games, room, ids, now);
  return settle({ ...left, room: forget(left.room, device) }, now);
};

/** What time will do to whoever isn't there. */
const absenceDue = (games: Games, room: Room): Due[] => {
  const list: Due[] = [];
  for (const [id, device] of Object.entries(room.devices)) {
    const { lostAt } = device;
    if (lostAt !== null) {
      if (!device.away) {
        const away = { ...room, devices: { ...room.devices, [id]: { ...device, away: true } } };
        list.push({ at: lostAt + times.away, act: () => done(away) });
      }
      // During a match, a seat is kept until it ends.
      const plays =
        isPlaying(room) &&
        seatsOf(room, id).some((each) => room.playing?.match.seats.includes(each.id));
      const sits = seatsOf(room, id).map((each) => each.id);
      if (!plays && (sits.length > 0 || id !== room.host)) {
        list.push({
          at: lostAt + times.freeSeat,
          act: (now) => {
            const left = stand(games, room, sits, now);
            return id === room.host ? left : { ...left, room: forget(left.room, id) };
          },
        });
      }
    }
  }
  const host = room.devices[room.host];
  if (host?.lostAt !== null && host?.lostAt !== undefined) {
    const { lostAt } = host;
    if (actingAt(room, lostAt + times.standIn) !== room.acting) {
      list.push({ at: lostAt + times.standIn, act: () => done(room) });
    }
    if (room.acting !== room.host) {
      list.push({ at: lostAt + times.hostGone, act: () => done({ ...room, host: room.acting }) });
    }
  }
  return list;
};

const nextDue = (games: Games, room: Room): Due | null =>
  [...matchDue(games, room), ...absenceDue(games, room)].reduce<Due | null>(
    (first, due) => (first && first.at <= due.at ? first : due),
    null,
  );

/** When this room wants to be woken. */
export const wakeAt = (games: Games, room: Room): number | null => nextDue(games, room)?.at ?? null;

/** Time goes by: everything that was due happens, in order and as of its own moment. */
export const tick = (room: Room, { games, now }: World): Outcome => {
  let outcome = done(room);
  let at = -Infinity;
  for (let step = 0; step < 10_000; step += 1) {
    const due = nextDue(games, outcome.room);
    if (!due || due.at > now) {
      return outcome;
    }
    // Something overdue happens now, and never before what has already happened.
    at = Math.max(at, due.at);
    const next = settle(due.act(at), at);
    outcome = { ...next, news: [...outcome.news, ...next.news] };
  }
  throw new Error(`Room ${room.code} doesn't settle`);
};

/** Whatever was due before this comes first, even if nobody woke the room in time. */
const onTime = (room: Room, world: World, act: (room: Room) => Outcome): Outcome => {
  const before = tick(room, world);
  const next = act(before.room);
  return { ...next, news: [...before.news, ...next.news] };
};

export const connect = (room: Room, device: string, as: { tv: boolean }, world: World): Outcome =>
  onTime(room, world, (now) => enter(now, device, as, world));

export const disconnect = (room: Room, device: string, world: World): Outcome =>
  onTime(room, world, (now) => drop(now, device, world));

/**
 * A device asks for something. `id` is the message's own: if it comes again, because the answer got lost, it gets the
 * same answer and nothing happens twice.
 */
export const perform = (
  room: Room,
  device: string,
  id: string,
  command: Command,
  world: World,
): Outcome => onTime(room, world, (now) => answerTo(now, device, id, command, world));

/** A device goes on purpose, with everyone on it. */
export const quit = (room: Room, device: string, world: World): Outcome =>
  onTime(room, world, (now) => goAway(now, device, world));
