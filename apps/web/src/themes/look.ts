import type { ComponentType, PropsWithChildren } from 'react';

export interface SeatProps {
  readonly avatar: number;
  readonly name: string;
  /** Under the name: host, away… */
  readonly note?: string | undefined;
  /** What they have so far, during a match. */
  readonly count?: number | undefined;
  /** They're the one everybody's waiting for. */
  readonly active?: boolean;
  /** They're not there, or not in this one. */
  readonly faded?: boolean;
}

/**
 * How a theme draws (ADR-0007): pieces, and the surfaces they lie on. A screen puts them in their places and never asks
 * which theme it is.
 */
export interface Look {
  /** A player's own sign. */
  readonly Mark: ComponentType<{ avatar: number; className?: string }>;
  /** A player with their name, in the room. */
  readonly Seat: ComponentType<SeatProps>;
  /** The same during a match, in as little room as it takes when there are many. */
  readonly Score: ComponentType<SeatProps & { small: boolean }>;
  readonly CardBack: ComponentType;
  /**
   * A card face up: just open, or found by somebody, which shows without colour too. `settled`, if it already was
   * theirs when it was put there. `full`, if there are pictures all over it and not one in the middle.
   */
  readonly CardFront: ComponentType<
    PropsWithChildren<{
      owner: { avatar: number; name: string } | null;
      settled?: boolean;
      full?: boolean;
    }>
  >;
  readonly Platypus: ComponentType<{ className?: string }>;
  /** Classes. */
  readonly surface: {
    /** Behind everything. */
    readonly backdrop: string;
    /** The room's head: a grid of `title`, `mascot`, `qr`, `code` and `actions`. */
    readonly cover: string;
    /** The room's code, and each of its letters. */
    readonly code: string;
    readonly letter: string;
    /** Where the room's seats and settings are. */
    readonly page: string;
    readonly seats: string;
    /** People who share a device. */
    readonly together: string;
    readonly game: string;
    /** What the board lies on: it's put in the match's grid by itself. */
    readonly table: string;
  };
  /** To have before a board shows, so that no card turns over blank. */
  readonly pictures: readonly string[];
}
