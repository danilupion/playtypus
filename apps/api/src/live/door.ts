import type { Bye } from '@playtypus/protocol/live';

import type { Caller } from './socket.js';

export type Entered =
  { readonly refused: null; readonly leave: () => void } | { readonly refused: Bye };

/** Counts who's connected: from each device, from each address and in all. One too many isn't let in. */
export const createDoor = (most: {
  readonly perDevice: number;
  readonly perAddress: number;
  readonly inAll: number;
}): ((caller: Caller) => Entered) => {
  const open = new Map<string, number>();
  const count = (key: string, change: 1 | -1): void => {
    const now = (open.get(key) ?? 0) + change;
    if (now > 0) {
      open.set(key, now);
    } else {
      open.delete(key);
    }
  };
  return ({ device, network }) => {
    const counted: readonly (readonly [key: string, most: number, why: Bye])[] = [
      [`d ${device}`, most.perDevice, 'tooMuch'],
      [`a ${network}`, most.perAddress, 'tooMuch'],
      // It isn't their doing: their page tries again by itself, each time a bit later.
      ['all', most.inAll, 'restarting'],
    ];
    const over = counted.find(([key, limit]) => (open.get(key) ?? 0) >= limit);
    if (over) {
      return { refused: over[2] };
    }
    for (const [key] of counted) {
      count(key, 1);
    }
    return {
      refused: null,
      leave: () => {
        for (const [key] of counted) {
          count(key, -1);
        }
      },
    };
  };
};
