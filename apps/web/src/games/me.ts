import type { SeatId } from '@playtypus/engine/game';

/** The one who plays with this device, if they're still in it: for games where each has their own. */
export const meIn = (
  { players }: { readonly players: readonly { readonly seat: SeatId; readonly gone: boolean }[] },
  mine: readonly SeatId[],
): SeatId | null => players.find(({ seat, gone }) => !gone && mine.includes(seat))?.seat ?? null;
