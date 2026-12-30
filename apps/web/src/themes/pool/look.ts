import { css, cx } from 'styled-system/css';

import type { Look } from '../look';

import { CardBack, CardFront, Mark, Platypus, Score, Seat } from './pieces';

const water = css({
  backgroundColor: '#26bed0',
  backgroundImage: 'url(/themes/pool/water.webp)',
  backgroundPosition: 'center',
  backgroundSize: { base: '1100px 620px', _wide: '1920px 1080px' },
  border: '8px solid #fff',
  boxShadow: 'inset 0 0 0 4px #1c6fb8, inset 0 16px 0 2px #0d7fa866, 0 5px 0 #e08f78',
});

export const pool: Look = {
  Mark,
  Seat,
  Score,
  CardBack,
  CardFront,
  Platypus,
  surface: {
    backdrop: css({
      bg: 'backdrop',
      backgroundImage:
        'linear-gradient(token(colors.pattern) 2px, transparent 2px), linear-gradient(90deg, token(colors.pattern) 2px, transparent 2px)',
      backgroundSize: '44px 44px',
    }),
    cover: cx(
      water,
      css({
        borderInlineWidth: { base: '0', _wide: '8px' },
        gridTemplateAreas: '"title title mascot" "qr code code" "actions actions actions"',
        gridTemplateColumns: 'var(--qr) minmax(0, 1fr) 36%',
        '&[data-long]': {
          gridTemplateAreas: '"title title title" "qr code mascot" "actions actions actions"',
        },
      }),
    ),
    code: css({ gridTemplateColumns: 'repeat(3, 1fr)', '& > i': { display: 'none' } }),
    letter: css({ bg: 'page', borderRadius: '8px', boxShadow: '0 5px 0 #0b6f8f66' }),
    page: css({}),
    seats: css({ gap: '3 2.5' }),
    together: css({}),
    game: css({ bg: 'page', borderRadius: 'page', p: '3.5' }),
    table: cx(
      water,
      css({
        gridRow: '2',
        gridColumn: '1',
        mx: { base: '-3', _wide: '0' },
        _low: { gridRow: '1', gridColumn: '2', mx: '0' },
        _wide: { gridRow: '1', gridColumn: '2', my: '4' },
      }),
    ),
  },
  pictures: ['/themes/pool/back.svg', '/themes/pool/water.webp'],
};
