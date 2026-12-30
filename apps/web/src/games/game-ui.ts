import type { SeatId } from '@playtypus/engine/game';
import type { ComponentType } from 'react';

import type { Tune } from '@/sound/sounds';

export interface Player {
  readonly id: SeatId;
  readonly name: string;
  readonly avatar: number;
}

/** What a game's screen gets: the match as this device may see it, and a way to play. */
export interface MatchProps<View = unknown> {
  readonly view: View;
  readonly players: readonly Player[];
  /** This device's seats. */
  readonly mine: readonly SeatId[];
  readonly isOver: boolean;
  readonly act: (seat: SeatId, move: unknown) => void;
}

export interface Standing {
  readonly count?: number | undefined;
  readonly note?: string | undefined;
  readonly active?: boolean;
  readonly faded?: boolean;
}

/** What's going on, in words and numbers: the room's screen puts them where they go. */
export interface Telling {
  /** Whose mark goes next to the headline. */
  readonly who: SeatId | null;
  readonly headline: string;
  readonly hint: string;
  /** What's being counted down to, on the match's clock. */
  readonly until: number | null;
  readonly standings: Readonly<Record<SeatId, Standing>>;
}

/** What just happened, for whoever listens. */
export interface Said {
  readonly text?: string | undefined;
  readonly tune?: Tune | undefined;
}

/** A game's screens: what `packages/games` is for the server, this is for the browser. */
export interface GameUi {
  readonly useSummary: () => (config: unknown) => string;
  readonly Settings: ComponentType<{
    config: unknown;
    onChange: (config: unknown) => void;
  }>;
  readonly useTelling: () => (props: MatchProps) => Telling;
  readonly useSaid: () => (event: unknown, props: MatchProps) => Said;
  readonly Board: ComponentType<MatchProps>;
  /** Under the board, instead of the scores. */
  readonly Foot?: ComponentType<MatchProps>;
}
