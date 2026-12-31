import { defineConfig } from '@pandacss/dev';

import type { Tokens } from './src/themes/tokens';

import { album } from './src/themes/album/tokens';
import { pool } from './src/themes/pool/tokens';

const themes: Readonly<Record<string, Tokens>> = { pool };

/** The album's value, and each other theme's under its own `data-theme`. */
const themed = (pick: (tokens: Tokens) => string) => ({
  value: {
    base: pick(album),
    ...Object.fromEntries(Object.entries(themes).map(([id, tokens]) => [`_${id}`, pick(tokens)])),
  },
});
const each = <Group extends 'colors' | 'fonts' | 'radii'>(group: Group) =>
  Object.fromEntries(
    Object.keys(album[group]).map((key) => [
      key,
      themed((tokens) => (tokens[group] as Record<string, string>)[key] ?? ''),
    ]),
  );

/** A player's colours and pattern, for whatever says `data-avatar`. */
const marks = Object.fromEntries(
  Object.entries({ album, ...themes }).flatMap(([id, tokens]) =>
    tokens.marks.map((variables, index) => [
      `[data-theme=${id}] [data-avatar="${index + 1}"]`,
      variables,
    ]),
  ),
);

/**
 * The look (ADR-0007). What changes with the room's theme is a semantic token, and its values are the theme's, in
 * `src/themes`; what's here is the same in all of them.
 */
export default defineConfig({
  preflight: true,
  include: ['./src/**/*.{ts,tsx}'],
  jsxFramework: 'react',
  outdir: 'styled-system',
  presets: ['@pandacss/preset-base', '@pandacss/preset-panda'],
  conditions: {
    extend: {
      ...Object.fromEntries(Object.keys(themes).map((id) => [id, `[data-theme=${id}] &`])),
      /** Wider than tall, and big: the board in the middle and the rest at its sides. */
      wide: '@media (min-width: 60rem) and (min-aspect-ratio: 5/4)',
      /** A phone lying down. */
      low: '@media (max-width: 59.99rem) and (max-height: 30rem) and (min-aspect-ratio: 5/4)',
    },
  },
  globalCss: {
    html: { fontFamily: 'body', WebkitTapHighlightColor: 'transparent', colorScheme: 'light' },
    body: { fontSize: 'md', fontWeight: '600', lineHeight: '1.35' },
    ':focus-visible': {
      outline: '4px solid token(colors.ink)',
      outlineOffset: '3px',
      boxShadow: '0 0 0 3px #ffffff',
    },
    'button, a, input, select': { touchAction: 'manipulation' },
    button: { cursor: 'pointer' },
    ':disabled': { cursor: 'default' },
    ...marks,
    '@media (prefers-reduced-motion: reduce)': {
      '*, *::before, *::after, *::backdrop': {
        animationDuration: '1ms !important',
        animationDelay: '0ms !important',
        animationIterationCount: '1 !important',
        transitionDuration: '1ms !important',
        transitionDelay: '0ms !important',
      },
    },
  },
  theme: {
    extend: {
      semanticTokens: {
        colors: each('colors'),
        fonts: each('fonts'),
        radii: each('radii'),
        fontWeights: { display: themed(({ display }) => display.weight) },
        letterSpacings: { display: themed(({ display }) => display.spacing) },
        // The two display faces take very different room: this evens them out.
        sizes: { displayScale: themed(({ display }) => display.scale) },
        shadows: { raised: themed(({ shadow }) => shadow) },
      },
      keyframes: {
        pop: { '0%': { transform: 'scale(0)' }, '70%': { transform: 'scale(1.25)' } },
        land: {
          '0%': { transform: 'translateY(-60%) rotate(-14deg)', opacity: '0' },
          '60%': { transform: 'translateY(4%) rotate(4deg)', opacity: '1' },
        },
        shake: {
          '20%, 60%': { transform: 'translateX(-5%) rotate(-2deg)' },
          '40%, 80%': { transform: 'translateX(5%) rotate(2deg)' },
        },
        rise: {
          '0%': { transform: 'translateY(40%) scale(0.4)', opacity: '0' },
          '18%, 75%': { transform: 'none', opacity: '1' },
          '100%': { transform: 'translateY(-60%)', opacity: '0' },
        },
        bob: { '50%': { transform: 'translateY(-4%) rotate(2deg)' } },
        appear: { from: { opacity: '0' } },
        // To another place of a board, so many across and so many down.
        glide: {
          to: {
            translate:
              'calc(var(--across) * (100% + var(--gap))) calc(var(--down) * (100% + var(--gap)))',
          },
        },
        gather: {
          '45%, 55%': {
            translate:
              'calc(var(--across) * (100% + var(--gap))) calc(var(--down) * (100% + var(--gap)))',
            scale: '0.9',
            rotate: '180deg',
          },
          to: { rotate: '360deg' },
        },
        lift: { '25%, 75%': { scale: '1.12' } },
        dip: { '25%, 75%': { scale: '0.92' } },
      },
    },
  },
});
