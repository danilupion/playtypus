/** How much anybody can do (ADR-0004 §5). */
export const limits = {
  connections: { perDevice: 5, perAddress: 40, inAll: 2_500 },
  /** To say which room, once connected. */
  joinWithinMs: 10_000,
  /** Messages of a connection: so many at once, and then so many each second. */
  messages: { burst: 20, perSecond: 10 },
  messageBytes: 4 * 1024,
  /** Waiting to be read by a browser that doesn't. */
  unreadBytes: 256 * 1024,
  reactionEveryMs: 1_000,
  rooms: { open: 500, perDevice: 3, perAddressAnHour: 10 },
  wrongCodes: { count: 10, withinMs: 10 * 60_000 },
  guestsPerDevice: 12,
  newDevicesAnHour: 100,
  /** Calls to anything that writes, for each device. */
  writesAMinute: 60,
} as const;

const HOUR = 60 * 60_000;

/** How long things are kept (ADR-0005 §5). */
export const keep = {
  /** A room without anybody, in memory. */
  emptyRoom: 10 * 60_000,
  room: 48 * HOUR,
  device: 90 * 24 * HOUR,
} as const;
