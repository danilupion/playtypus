import type { SeatId } from '@playtypus/engine/game';
import type { IncognitoView } from '@playtypus/games/incognito/incognito';

type Clue = Extract<IncognitoView['phase'], { kind: 'clue' }>;

/** Those of `mine` who are still in the match: on a shared phone, several. */
export const still = (view: IncognitoView, mine: readonly SeatId[]): SeatId[] =>
  view.order.filter(
    (id) => mine.includes(id) && view.players.some(({ seat, gone }) => seat === id && !gone),
  );

export const everyone = (view: IncognitoView): SeatId[] => still(view, view.order);

/** Who has to look now with this device, and who after them. */
export const lookers = (view: IncognitoView, mine: readonly SeatId[]): SeatId[] => {
  const { phase } = view;
  return phase.kind === 'looking'
    ? still(view, mine).filter((seat) => !phase.seen.includes(seat))
    : [];
};

/** Who gives a clue after whoever's giving theirs. */
export const nextOf = (view: IncognitoView, { seat, lap }: Clue): SeatId | null => {
  const after = view.order.slice(view.order.indexOf(seat) + 1);
  const there = everyone(view);
  return (
    after.find((id) => there.includes(id)) ??
    (lap < view.laps ? (there.find((id) => id !== seat) ?? null) : null)
  );
};
