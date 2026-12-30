import { matchSchema } from '@playtypus/engine/match';
import { z } from 'zod';

/** How long things wait, in milliseconds (ADR-0003). To tune after playing. */
export const times = {
  /** Without a connection for this long, a device is away: a reload doesn't show. */
  away: 5_000,
  /** A turn without a clock waits this long for whoever is away, and before the host can skip whoever isn't. */
  skip: 45_000,
  /** Then another player stands in for the host… */
  standIn: 60_000,
  /** …and then stays. */
  hostGone: 30 * 60_000,
  /** A turn's clock runs this much longer than it says: what's sent just in time may arrive just late. */
  grace: 300,
  /** After a restart, a match waits this long for whoever is to play, from when the first player is back. */
  hold: 10_000,
  /** Out of a match, a seat is free again. */
  freeSeat: 10 * 60_000,
} as const;

export const limits = {
  seats: 16,
  /** Of each kind, to name rooms with: "Sleepy Otter". */
  nameWords: 32,
  devices: 50,
  avatars: 16,
  /** A resent message is recognised among this many of its device's last ones. */
  remembered: 64,
  /** After missing this many turns in a row while away, a seat isn't waited for. */
  missed: 2,
} as const;

export const themes = ['album', 'pool'] as const;
export const reactions = ['laugh', 'wow', 'cry', 'clap', 'heart', 'think'] as const;

const id = z.string().min(1);
const instant = z.number();
const count = z.number().int().min(0);

export const guestSchema = z.object({
  id,
  /** Nothing that can't be seen, but for what joins two emojis into one. */
  name: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .regex(/^(?:[^\p{C}\p{Zl}\p{Zp}]|\u200D)+$/u),
  avatar: z.number().int().min(1).max(limits.avatars),
});

const deviceSchema = z.object({
  joinedAt: instant,
  /** Tabs, more or less. */
  connections: count,
  /** Since when it has none. */
  lostAt: instant.nullable(),
  /** It's been without them for long enough: time turns it on, and coming back turns it off. */
  away: z.boolean(),
  tv: z.boolean(),
  /** What was answered to its last messages, for when they come again. */
  answers: z.array(z.object({ id, refused: z.string().nullable() })),
});

const seatSchema = guestSchema.extend({
  /** Of the seat: it names it in games, and to everyone. */
  id,
  /** Whose it is. Nobody else is told. */
  guest: id,
  device: id,
  joinedAt: instant,
  sitsOut: z.boolean(),
  /** Matches won in this room. */
  wins: count,
});

const playingSchema = z.object({
  match: matchSchema,
  /** As they were when it began: someone who leaves still has a name. */
  players: z.array(z.object({ id, name: z.string(), avatar: z.number() })),
  /** The match's clock: what it had counted, and since when it runs. Null while it's stopped. */
  clock: z.object({ elapsed: instant, since: instant.nullable() }),
  /** The server went away in the middle: the clock waits for whoever is to play, until then at most. */
  hold: z.object({ until: instant.nullable() }).nullable(),
  /** Since when each seat is being waited for. */
  asked: z.record(id, instant),
  /** Turns missed in a row while away. */
  missed: z.record(id, count),
  result: z.array(z.array(id)).nullable(),
});

/** A room, whole, as it's kept in memory and saved. It has devices' and guests' ids: `viewFor` is what gets out. */
export const roomSchema = z.object({
  code: id,
  /** Two words, drawn: their place in the lists of each language. */
  name: z.tuple([count, count]),
  theme: z.enum(themes),
  listed: z.boolean(),
  locked: z.boolean(),
  /** Whoever opened it, or has stayed with it. */
  host: id,
  /** Whoever has the host's powers now: a player stands in when the host isn't there. */
  acting: id,
  devices: z.record(id, deviceSchema),
  banned: z.array(id),
  seats: z.array(seatSchema),
  nextSeat: count,
  /** Devices asking for a seat whose own isn't there. */
  claims: z.array(z.object({ seat: id, device: id })),
  game: id,
  config: z.unknown(),
  playing: playingSchema.nullable(),
  /** Something everyone should know, until the next match: its rules changed, so the last one couldn't go on. */
  notice: z.enum(['gameChanged']).nullable(),
});

export type Device = z.infer<typeof deviceSchema>;
export type Guest = z.infer<typeof guestSchema>;
export type Playing = z.infer<typeof playingSchema>;
export type Reaction = (typeof reactions)[number];
export type Room = z.infer<typeof roomSchema>;
export type Seat = z.infer<typeof seatSchema>;
export type Theme = (typeof themes)[number];

/** What happened, for those who are looking. `newsFor` says what each of them gets. */
export type News =
  | { readonly kind: 'game'; readonly events: readonly unknown[] }
  | { readonly kind: 'reaction'; readonly seat: string; readonly reaction: Reaction }
  | { readonly kind: 'nudge'; readonly seat: string }
  | { readonly kind: 'removed'; readonly device: string };

export interface Outcome {
  readonly room: Room;
  readonly news: readonly News[];
  /** A key for the reason, when nothing was done. */
  readonly refused: string | null;
}

export const done = (room: Room, ...news: News[]): Outcome => ({ room, news, refused: null });
export const refuse = (room: Room, refused: string): Outcome => ({ room, news: [], refused });

export const seatsOf = (room: Room, device: string): Seat[] =>
  room.seats.filter((seat) => seat.device === device);
export const seatById = (room: Room, seat: string): Seat | undefined =>
  room.seats.find((each) => each.id === seat);

/** When a device without connections counts as away, which may be yet to come; null if it has any. */
export const awayFrom = (device: Device | undefined): number | null =>
  !device ? -Infinity : device.lostAt === null ? null : device.lostAt + times.away;

/** Whoever went without a trace is away too. */
export const isAway = (device: Device | undefined): boolean => device?.away ?? true;

/** Since when nobody has it open; null if somebody does, and -Infinity if they all left for good. */
export const emptySince = (room: Room): number | null => {
  const left = Object.values(room.devices).map((device) => device.lostAt);
  return left.includes(null) ? null : Math.max(...left.map((at) => at ?? 0));
};

export const isPlaying = (room: Room): room is Room & { playing: Playing } =>
  room.playing !== null && room.playing.result === null;
