import { css } from 'styled-system/css';

import type { Look } from '../look';

import { CardBack, CardFront, Mark, Platypus, Score, Seat } from './pieces';

export const album: Look = {
  Mark,
  Seat,
  Score,
  CardBack,
  CardFront,
  Platypus,
  surface: {
    backdrop: css({
      bg: 'backdrop',
      backgroundImage: 'radial-gradient(circle, token(colors.pattern) 30%, transparent 33%)',
      backgroundSize: '16px 16px',
    }),
    cover: css({
      gridTemplateAreas: '"title mascot" "qr mascot" "code code" "actions actions"',
      gridTemplateColumns: 'minmax(0, 1fr) 44%',
      '&[data-long]': {
        gridTemplateAreas: '"title title" "qr mascot" "code code" "actions actions"',
      },
    }),
    code: css({ gridTemplateColumns: 'repeat(3, 1fr) 6px repeat(3, 1fr)' }),
    letter: css({
      bg: 'accent',
      border: '4px solid #fff',
      borderRadius: 'card',
      filter: 'drop-shadow(0 3px 2px #1a104044)',
      '&:nth-child(2), &:nth-child(6)': { bg: '#c9f23a', transform: 'rotate(4deg)' },
      '&:nth-child(3), &:nth-child(7)': { bg: '#6cbcff', transform: 'rotate(-4deg)' },
    }),
    page: css({
      bg: 'page',
      borderTopRadius: 'page',
      _wide: { borderRadius: '0', borderLeftRadius: 'page' },
    }),
    seats: css({ gap: '2 1' }),
    together: css({ bg: 'soft', borderRadius: '20px', pb: '1.5' }),
    game: css({ borderTop: '3px solid token(colors.soft)', pt: '3' }),
    table: css({
      bg: 'page',
      borderTopRadius: 'page',
      gridRow: '2 / 4',
      gridColumn: '1',
      // To the edges of the screen, whatever the match leaves around it.
      mx: { base: '-3', _wide: '0' },
      mb: { base: '-10', _wide: '0' },
      _low: {
        gridRow: '1',
        gridColumn: '2 / 4',
        m: '0',
        mr: '-24',
        borderRadius: '0',
        borderLeftRadius: 'page',
      },
      _wide: {
        gridRow: '1',
        gridColumn: '2 / 4',
        borderRadius: '0',
        borderLeftRadius: '56px',
      },
    }),
  },
  pictures: ['/themes/album/back.svg'],
};
