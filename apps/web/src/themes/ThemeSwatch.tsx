import type { Theme } from '@playtypus/room/room';

import { css, cx } from 'styled-system/css';

const swatches: Readonly<Record<Theme, string>> = {
  album: css({
    backgroundImage: 'conic-gradient(#ffa9d3 25%, #5b3df0 0 50%, #ffd21f 0 75%, #c9f23a 0)',
  }),
  pool: css({
    backgroundColor: '#26bed0',
    backgroundImage: 'url(/themes/pool/water.webp)',
    backgroundSize: '160px',
  }),
};

/** A sample of a theme, next to its name. */
export const ThemeSwatch = ({ theme }: { theme: Theme }) => (
  <span
    aria-hidden="true"
    className={cx(
      css({
        w: '7',
        h: '7',
        borderRadius: 'full',
        border: '2px solid #fff',
        boxShadow: '0 0 0 1px #0003',
      }),
      swatches[theme],
    )}
  />
);
