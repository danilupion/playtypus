import { css, cx } from 'styled-system/css';

import { ReactionOn } from '@/room/Reactions';
import { useLook } from '@/themes/current';

import type { Player } from '../game-ui';

/** A player's sign, with a tick on it if they've done what everyone has to. */
export const Face = ({
  player,
  isDone = false,
  className,
}: {
  player: Player;
  isDone?: boolean;
  className?: string;
}) => {
  const { Mark } = useLook();
  return (
    <span className={cx(css({ position: 'relative', display: 'block', flex: 'none' }), className)}>
      <Mark avatar={player.avatar} className={css({ w: 'full' })} />
      {isDone && (
        <span
          className={css({
            position: 'absolute',
            right: '-6%',
            bottom: '0',
            w: '42%',
            aspectRatio: '1',
            display: 'grid',
            placeItems: 'center',
            borderRadius: 'full',
            bg: 'strong',
            color: 'onStrong',
            animation: 'pop 0.3s backwards',
          })}
        >
          <svg viewBox="0 0 24 24" width="70%" aria-hidden="true">
            <path d="M5 13l5 5 9-11" fill="none" stroke="currentColor" strokeWidth="4" />
          </svg>
        </span>
      )}
      <ReactionOn seat={player.id} />
    </span>
  );
};
