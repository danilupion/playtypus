import type { Order } from '@playtypus/games/submarine/submarine';

import { css, cx } from 'styled-system/css';

import { display } from '@/ui/styles';

/** A finger on a button like theirs, an arrow, or a number: what has to be done, without a word. */
export const What = ({
  kind,
  to,
  className,
}: Pick<Order, 'kind' | 'to'> & { className: string }) => {
  switch (kind) {
    case 'dial':
      return (
        <span
          className={cx(
            display,
            css({ display: 'grid', placeItems: 'center', containerType: 'size' }),
            className,
          )}
        >
          <span className={css({ fontSize: '92cqmin', lineHeight: '1' })}>{to}</span>
        </span>
      );
    case 'lever':
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
          <path
            d={to === 1 ? 'M24 42V8M8 22 24 6l16 16' : 'M24 6v34M8 26l16 16 16-16'}
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'button':
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
          <g stroke="#1a1040" strokeWidth="3" strokeLinejoin="round">
            <rect x="2" y="29" width="44" height="17" rx="8.500" fill="#d83f76" />
            <rect x="2" y="26" width="44" height="15" rx="7.500" fill="#ff6f9f" />
            <path
              d="M12 8c0-4 3-6.500 7-6.500h11c4 0 7 2.500 7 6.500v6c0 3-2 5-5 5h-4v9.500a4.700 4.700 0 0 1-9.400 0V19H17c-3 0-5-2-5-5Z"
              fill="#fff"
            />
            <path
              d="M28 19v-4M32.500 18.500V14"
              fill="none"
              strokeLinecap="round"
              strokeWidth="2"
            />
          </g>
        </svg>
      );
  }
};
