import type { SeatId } from '@playtypus/engine/game';

/** How long everyone gets to be ready before they all begin at once. */
export const READY_MS = 3_000;
/** How long a miss stops whoever makes it, with their cards face up for everyone. */
export const STOP_MS = 2_000;

/** What somebody is at, in real time: only those who have something open, or are stopped, are at anything. */
export interface Try {
  readonly seat: SeatId;
  /** The cards they've turned over, and nobody has found. */
  readonly open: number[];
  /** They've missed, and can't go on until then. */
  readonly until: number | null;
}

export const openIn = (tries: readonly Try[]): number[] => tries.flatMap(({ open }) => open);

export const isStopped = (tries: readonly Try[], seat: SeatId): boolean =>
  tries.some((each) => each.seat === seat && each.until !== null);

export interface Turned {
  readonly tries: Try[];
  readonly kind: 'found' | 'missed' | 'open';
  /** The group, or everything they had open. */
  readonly cards: number[];
}

/**
 * `seat` turns a card over. If that leaves its whole group face up, it's theirs, whoever turned over the rest and
 * whatever they had open themselves. Otherwise it has to be like the others they have open.
 */
export const turnOver = (
  faces: readonly string[],
  tries: readonly Try[],
  seat: SeatId,
  card: number,
  now: number,
): Turned => {
  const face = faces[card];
  const group = faces.flatMap((other, index) => (other === face ? [index] : []));
  const up = [...openIn(tries), card];
  if (group.every((index) => up.includes(index))) {
    return {
      tries: tries
        .map((each) => ({ ...each, open: each.open.filter((index) => !group.includes(index)) }))
        .filter(({ open, until }) => open.length > 0 || until !== null),
      kind: 'found',
      cards: group,
    };
  }
  const open = [...(tries.find((each) => each.seat === seat)?.open ?? []), card];
  const missed = open.some((index) => faces[index] !== face);
  return {
    tries: [
      ...tries.filter((each) => each.seat !== seat),
      { seat, open, until: missed ? now + STOP_MS : null },
    ],
    kind: missed ? 'missed' : 'open',
    cards: open,
  };
};
