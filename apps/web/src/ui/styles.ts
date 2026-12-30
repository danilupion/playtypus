import { css, cva } from 'styled-system/css';

/** At least 44 px high, all of them. */
export const button = cva({
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '2',
    minH: '11',
    px: '4',
    py: '2',
    borderRadius: 'control',
    fontWeight: '800',
    lineHeight: '1.15',
    textAlign: 'center',
    transition: 'transform 0.12s',
    _active: { transform: 'scale(0.97)' },
    _disabled: { opacity: '0.55', transform: 'none' },
  },
  variants: {
    look: {
      strong: { bg: 'strong', color: 'onStrong' },
      accent: { bg: 'accent', color: 'ink' },
      plain: { bg: 'page', color: 'ink' },
      outline: { bg: 'page', color: 'ink', boxShadow: 'inset 0 0 0 2px token(colors.edge)' },
      link: { px: '0', textDecoration: 'underline', textUnderlineOffset: '3px' },
    },
    size: {
      normal: {},
      big: {
        minH: '16',
        px: '5',
        fontFamily: 'display',
        fontWeight: 'display',
        letterSpacing: 'display',
        fontSize: 'calc(1.65rem * token(sizes.displayScale))',
        borderRadius: '22px',
        w: 'full',
      },
      square: { w: '11', px: '0' },
    },
  },
  defaultVariants: { look: 'strong', size: 'normal' },
});

export const display = css({
  fontFamily: 'display',
  fontWeight: 'display',
  letterSpacing: 'display',
  lineHeight: '1.04',
});

export const heading = cva({
  base: {
    fontFamily: 'display',
    fontWeight: 'display',
    letterSpacing: 'display',
    lineHeight: '1.1',
    textWrap: 'balance',
  },
  variants: {
    size: {
      big: { fontSize: 'calc(2.3rem * token(sizes.displayScale))' },
      middle: { fontSize: 'calc(1.6rem * token(sizes.displayScale))' },
      small: { fontSize: 'calc(1.15rem * token(sizes.displayScale))' },
    },
  },
  defaultVariants: { size: 'middle' },
});

export const link = css({
  fontWeight: '800',
  textDecoration: 'underline',
  textUnderlineOffset: '3px',
});
export const hidden = css({ srOnly: true });
export const quiet = css({ fontSize: 'sm' });
export const card = css({
  bg: 'page',
  borderRadius: 'page',
  p: { base: '4', md: '6' },
});
export const field = css({
  w: 'full',
  minH: '12',
  px: '3.5',
  bg: 'page',
  color: 'ink',
  fontSize: 'lg',
  fontWeight: '700',
  borderRadius: 'control',
  boxShadow: 'inset 0 0 0 2px token(colors.edge)',
  _placeholder: { color: 'ink', opacity: '0.7' },
});
