import type { RoomView } from '@playtypus/room/view';

import type { MatchProps } from '@/games/game-ui';

export type Match = NonNullable<RoomView['match']>;

/** The match, as its game's screens want it. */
export const matchProps = (
  match: Match,
  mine: readonly { id: string }[],
  act: MatchProps['act'],
  /** When it came, on the page's own clock. */
  at: number,
): MatchProps => ({
  view: match.view,
  players: match.players,
  mine: match.players.map(({ id }) => id).filter((id) => mine.some((seat) => seat.id === id)),
  isOver: match.result !== null,
  act,
  comesAt: (moment) => (match.running ? at + moment - match.clock : null),
});
