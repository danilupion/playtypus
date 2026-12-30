import type { Listing } from '@playtypus/room/view';

import { guestSchema } from '@playtypus/room/room';
import { z } from 'zod';

/** What a guest says of themselves. Their id is the server's. */
export const guestInput = guestSchema.omit({ id: true });
export type GuestInput = z.infer<typeof guestInput>;

export interface Guest extends GuestInput {
  readonly id: string;
}

/** `POST /api/me`: this device's guests, the last one used first. The device gets its cookie here. */
export interface Me {
  readonly guests: readonly Guest[];
}

/** `POST /api/rooms`. */
export interface NewRoom {
  readonly code: string;
}

/** `GET /api/rooms`: the public lobby. */
export interface Lobby {
  readonly rooms: readonly Listing[];
}

/** Why the API says no; the app has a text for each. */
export type HttpRefusal = 'invalid' | 'notFound' | 'tooMuch' | 'full' | 'busy' | 'unexpected';
