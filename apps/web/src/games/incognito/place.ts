import { cva } from 'styled-system/css';

/** Where a person goes, big; in their own colour, whoever is pointed at. */
export const place = cva({
  base: {
    display: 'block',
    containerType: 'size',
    minW: '0',
    borderRadius: '20px',
    bg: 'page',
    boxShadow: 'inset 0 0 0 2px token(colors.edge)',
  },
  variants: {
    isPointedAt: {
      true: { bg: 'var(--mark)', boxShadow: 'inset 0 0 0 4px token(colors.ink)' },
    },
  },
});
