import { z } from 'zod';

export const limits = { players: { min: 2, max: 8 } } as const;

/** How long two have for each order: at first, and how much less each time they go deeper. */
export const paces = {
  calm: { first: 21_000, less: 1_000 },
  brisk: { first: 14_500, less: 750 },
  wild: { first: 10_500, less: 500 },
} as const;
export const paceIds = ['calm', 'brisk', 'wild'] as const satisfies readonly (keyof typeof paces)[];

export const submarineConfig = z.strictObject({
  /** How many controls each has in front. */
  controls: z.literal([3, 4, 6]),
  /** Whether some of them have numbers; if not, there are only buttons and levers. */
  dials: z.boolean(),
  pace: z.enum(paceIds),
  /** How many times they go deeper, each with other controls. */
  depths: z.literal([3, 5, 8]),
});
export type SubmarineConfig = z.infer<typeof submarineConfig>;

const crew: SubmarineConfig = { controls: 4, dials: true, pace: 'brisk', depths: 5 };

export const submarinePresets: readonly {
  readonly id: string;
  readonly config: SubmarineConfig;
}[] = [
  { id: 'crew', config: crew },
  { id: 'little', config: { controls: 3, dials: false, pace: 'calm', depths: 3 } },
  { id: 'storm', config: { controls: 6, dials: true, pace: 'wild', depths: 5 } },
];
