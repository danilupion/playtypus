import { z } from 'zod';

import { guestSchema, reactions, themes } from './room.js';

const seat = z.string();

/** What a device can ask for, whoever asks. Those of the second half are the host's. */
const common = [
  /** Another name or avatar for whoever sits there. */
  guestSchema
    .omit({ id: true })
    .extend({ kind: z.literal('dress'), seat })
    .strict(),
  z.strictObject({ kind: z.literal('stand'), seat }),
  z.strictObject({ kind: z.literal('sitOut'), seat, out: z.boolean() }),
  z.strictObject({ kind: z.literal('move'), seat, move: z.unknown() }),
  z.strictObject({ kind: z.literal('react'), seat, reaction: z.enum(reactions) }),
  /** Ask for the seat of a device that isn't there: the same person, on another phone. */
  z.strictObject({ kind: z.literal('claim'), seat }),
  /** Go, with everyone on this device. */
  z.strictObject({ kind: z.literal('leave') }),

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
  z.strictObject({ kind: z.literal('newCode') }),
] as const;

/** Taking a seat for a guest. */
const sit = <Guest extends z.ZodType>(guest: Guest) =>
  z.strictObject({ kind: z.literal('sit'), guest });

export const commandSchema = z.discriminatedUnion('kind', [sit(guestSchema), ...common]);
export type Command = z.infer<typeof commandSchema>;

/** The same as a browser says it: which of its guests, and not what they're called. The server knows that. */
export const requestSchema = z.discriminatedUnion('kind', [sit(z.uuid()), ...common]);
export type Request = z.infer<typeof requestSchema>;

export const forHosts: ReadonlySet<Command['kind']> = new Set<Command['kind']>([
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
  'newCode',
] as const);
