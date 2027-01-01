import type { PropsWithChildren, ReactNode } from 'react';

import { css } from 'styled-system/css';

/** What everyone looks at, and under it, or beside it if there's more room there, what to do about it. */
export const Stage = ({ aside, children }: PropsWithChildren<{ aside: ReactNode }>) => (
  <div
    className={css({
      w: '100cqw',
      h: '100cqh',
      display: 'flex',
      flexDirection: 'column',
      gap: '3',
      '@container (min-aspect-ratio: 1/1)': { flexDirection: 'row', gap: '5' },
    })}
  >
    <div
      className={css({
        flex: '1',
        minW: '0',
        minH: '0',
        // What's inside is as big as fits here, and not on the whole board.
        containerType: 'size',
        display: 'grid',
        gridTemplate: 'minmax(0, 1fr) / minmax(0, 1fr)',
        // Safe: what doesn't fit is still reached from its beginning.
        placeItems: 'safe center',
        overflowY: 'auto',
      })}
    >
      {children}
    </div>
    <div
      className={css({
        flex: 'none',
        display: 'flex',
        flexDirection: 'column',
        gap: '3',
        '&:empty': { display: 'none' },
        '@container (min-aspect-ratio: 1/1)': {
          w: 'clamp(11rem, 34cqw, 22rem)',
          justifyContent: 'safe center',
          overflowY: 'auto',
        },
      })}
    >
      {aside}
    </div>
  </div>
);

export const Say = ({ children }: PropsWithChildren) => (
  <p
    className={css({
      textAlign: 'center',
      textWrap: 'balance',
      fontWeight: '600',
      fontSize: { base: 'md', _wide: 'xl', _low: 'sm' },
      lineHeight: '1.35',
      px: '3',
      py: '1',
      borderRadius: 'control',
      bg: 'page',
    })}
  >
    {children}
  </p>
);

/** Buttons side by side, each at least as wide as what it says. */
export const Buttons = ({ children }: PropsWithChildren) => (
  <div
    className={css({
      display: 'flex',
      flexWrap: 'wrap',
      gap: '2',
      '& > *': { flex: '1 1 auto', minH: '14' },
    })}
  >
    {children}
  </div>
);
