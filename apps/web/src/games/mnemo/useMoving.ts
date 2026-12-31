import type { MnemoView } from '@playtypus/games/mnemo/mnemo';

import { pathsOf } from '@playtypus/games/mnemo/living';
import { type CSSProperties, useState } from 'react';

export interface Moving {
  /** Where the card in a place is going, in columns and rows; null if it stays. */
  readonly styleOf: (index: number) => CSSProperties | null;
  /** Whether it goes over the others: it's the one that crosses the board, or its row. */
  readonly isOver: (index: number) => boolean;
  /**
   * Changes when a place gets a card from elsewhere. To whoever draws them it's another card, and not the one that was
   * there turning over.
   */
  readonly cardIn: (index: number) => number;
}

/** A living board on the move. Until it's done the cards are where they were, and each is drawn on its way. */
export const useMoving = ({ phase, columns }: MnemoView): Moving => {
  const move = phase.kind === 'moving' ? phase.move : null;
  // The same movement comes again with each thing that happens in the room meanwhile.
  const now = JSON.stringify(move);
  const [last, setLast] = useState({ move, key: now });
  const [came, setCame] = useState<ReadonlyMap<number, number>>(new Map());
  if (now !== last.key) {
    setLast({ move, key: now });
    if (last.move) {
      const next = new Map(came);
      for (const place of pathsOf(last.move, columns).values()) {
        next.set(place, (next.get(place) ?? 0) + 1);
      }
      setCame(next);
    }
  }

  const paths = move ? pathsOf(move, columns) : new Map<number, number>();
  const away = (index: number): [across: number, down: number] | null => {
    const to = paths.get(index);
    return to === undefined
      ? null
      : [
          (to % columns) - (index % columns),
          Math.floor(to / columns) - Math.floor(index / columns),
        ];
  };
  return {
    styleOf: (index) => {
      const path = away(index);
      return path && ({ '--across': path[0], '--down': path[1] } as CSSProperties);
    },
    isOver: (index) =>
      move?.kind === 'swap' ? move.cards[0] === index : Math.abs(away(index)?.[0] ?? 0) > 1,
    cardIn: (index) => came.get(index) ?? 0,
  };
};
