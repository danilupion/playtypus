import type { News } from '@playtypus/room/room';
import type { RoomView } from '@playtypus/room/view';

import { requestSchema } from '@playtypus/room/commands';
import { z } from 'zod';

/** Goes up when an open page and the server would no longer understand each other: the page is told to reload. */
export const PROTOCOL = 8;

export const LIVE_PATH = '/api/live';

/** Milliseconds between one thing and the next (ADR-0004). */
export const beats = {
  /** The server says something at least this often. */
  server: 15_000,
  /** With nothing for this long, the browser asks if anyone's there… */
  silence: 25_000,
  /** …and takes this for a no. */
  answer: 1_500,
} as const;

/** Everything a browser can say (ADR-0004). */
export const fromBrowser = z.discriminatedUnion('kind', [
  /** The first message: which room, and as what. The code isn't checked here: a wrong one gets its own answer. */
  z.strictObject({
    kind: z.literal('join'),
    protocol: z.number().int(),
    code: z.string().max(20),
    tv: z.boolean(),
  }),
  /** `id` is the browser's, for the answer, and for sending it again without it happening twice. */
  z.strictObject({ kind: z.literal('do'), id: z.string().min(1).max(40), what: requestSchema }),
  z.strictObject({ kind: z.literal('ping') }),
]);
export type FromBrowser = z.infer<typeof fromBrowser>;

/** Why the server hangs up. */
export type Bye =
  | 'noSuchRoom'
  | 'locked'
  | 'full'
  | 'removed'
  | 'left'
  /** Come back in a moment. */
  | 'restarting'
  /** Too many messages, connections or wrong codes. */
  | 'tooMuch'
  /** The page is older than the server. */
  | 'reload'
  | 'nonsense';

export type FromServer =
  /** The room as this device may see it, whole, and what has just happened. `seq` goes up by one each time. */
  | {
      readonly kind: 'room';
      /** Another one is another server: whatever happened in between isn't known. */
      readonly epoch: number;
      readonly seq: number;
      readonly view: RoomView;
      readonly news: readonly News[];
    }
  | { readonly kind: 'done'; readonly id: string; readonly refused: string | null }
  | { readonly kind: 'pong' }
  | { readonly kind: 'bye'; readonly why: Bye };
