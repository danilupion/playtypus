'use client';

import type { Request } from '@playtypus/room/commands';
import type { Reaction } from '@playtypus/room/room';
import type { RoomView } from '@playtypus/room/view';

import { createContext, useContext } from 'react';

export type Seat = RoomView['seats'][number];

export interface InRoom {
  readonly view: RoomView;
  readonly mine: readonly Seat[];
  /** A screen that's only looked at: nothing on it can be pressed. */
  readonly tv: boolean;
  /** Asks for something. If it's refused, it says why on screen, and gives back false. */
  readonly ask: (what: Request) => Promise<boolean>;
  /** The same, for whoever wants to deal with the refusal. */
  readonly tryTo: (what: Request) => Promise<string | null>;
  readonly tell: (text: string) => void;
}

export const RoomContext = createContext<InRoom | null>(null);

export const useRoom = (): InRoom => {
  const room = useContext(RoomContext);
  if (!room) {
    throw new Error('Not in a room');
  }
  return room;
};

/** Whether touching this seat has anything to offer. */
export const hasOptions = (seat: Seat, room: InRoom): boolean =>
  !room.tv && (seat.mine || room.view.hosting || (seat.away && room.mine.length === 0));

/** A reaction that's on screen, for a moment. */
export interface Shown {
  readonly key: number;
  readonly seat: string;
  readonly reaction: Reaction;
}

export const ShownReactions = createContext<readonly Shown[]>([]);
