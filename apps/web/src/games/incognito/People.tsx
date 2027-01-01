import type { CSSProperties, PropsWithChildren, ReactNode } from 'react';

import { css } from 'styled-system/css';

import type { Player } from '../game-ui';

import { Face } from './Face';

/** Somebody, as big as fits in their place, and what there is to say of them; in little height, side by side. */
export const Person = ({
  player,
  isDone = false,
  under,
}: {
  player: Player;
  isDone?: boolean;
  under?: ReactNode;
}) => (
  <span
    className={css({
      w: 'full',
      h: 'full',
      p: '2',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '1 2',
      '@container (max-height: 8rem)': { flexDirection: 'row' },
    })}
  >
    <Face
      player={player}
      isDone={isDone}
      className={css({
        w: 'min(58cqw, 100cqh - 6.25rem, 9rem)',
        '@container (max-height: 8rem)': { w: 'min(38cqw, 70cqh)' },
      })}
    />
    <span
      className={css({
        maxW: 'full',
        minW: '0',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '1',
      })}
    >
      <b
        className={css({
          maxW: 'full',
          truncate: true,
          fontWeight: '800',
          fontSize: { base: 'md', _wide: 'xl' },
          lineHeight: '1.25',
        })}
      >
        {player.name}
      </b>
      {under !== undefined && (
        <span
          className={css({
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '0.5',
            px: '2',
            borderRadius: '14px',
            bg: 'soft',
            '&:empty': { display: 'none' },
          })}
        >
          {under}
        </span>
      )}
    </span>
  </span>
);

/** Everyone, or everyone else: two by two, or in two rows if it's wide. */
export const Everyone = ({
  label,
  count,
  children,
}: PropsWithChildren<{ label: string; count: number }>) => (
  <div
    role="group"
    aria-label={label}
    style={{ '--wide': count <= 3 ? count : Math.ceil(count / 2) } as CSSProperties}
    className={css({
      w: 'full',
      h: 'full',
      display: 'grid',
      gap: '2',
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      gridAutoRows: 'minmax(4rem, 15rem)',
      alignContent: 'safe center',
      '@container (min-aspect-ratio: 1/1)': {
        gridTemplateColumns: 'repeat(var(--wide), minmax(0, 1fr))',
      },
    })}
  >
    {children}
  </div>
);
