import type { Tokens } from '../tokens';

const WHITE = '#ffffff';

/** A towel's weave: a square that repeats, of so many pixels on a phone. */
const weave = (size: number, ground: string, body: (thread: string) => string, thread = WHITE) => ({
  '--mark': ground,
  '--towel': `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path fill="${ground}" d="M0 0h24v24H0z"/>${body(thread)}</svg>`,
  )}")`,
  '--towel-size': `${size}px`,
});

const fill =
  (d: string) =>
  (thread: string): string =>
    `<path fill="${thread}" d="${d}"/>`;
const line =
  (d: string, width: number) =>
  (thread: string): string =>
    `<path fill="none" stroke="${thread}" stroke-width="${width}" d="${d}"/>`;

/** Told apart by their weave, whatever their colour. */
const towels = [
  weave(24, '#ff5b4d', fill('M12 0h12v24H12z'), '#ffd3c9'),
  weave(17, '#ffc814', fill('M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0')),
  weave(
    24,
    '#ff8cc6',
    (thread) =>
      `<g fill="${thread}" fill-opacity=".6"><path d="M0 0h12v24H0z"/><path d="M0 0h24v12H0z"/></g>`,
  ),
  weave(14, '#7d63f5', fill('M0 24V12L12 0l12 12v12L12 12z'), '#d9d0ff'),
  weave(22, '#1fa866', fill('M0 0h24v12H0z'), '#d3f7df'),
  weave(20, '#ff8a1f', fill('M0 12 12 0h12L0 24zM12 24 24 12v12z'), '#ffe6c7'),
  weave(22, '#2f7de0', fill('M0 0h12v12H0zM12 12h12v12H12z'), '#dcebff'),
  weave(20, '#8fce1c', fill('M12 1 21 12 12 23 3 12z'), '#f6ffd9'),
  weave(
    22,
    '#123f8c',
    line('M-6 8c6-9 12-9 18 0s12 9 18 0M-6 20c6-9 12-9 18 0s12 9 18 0', 4),
    '#9ecbff',
  ),
  weave(20, '#a8623a', fill('M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'), '#ffe3cf'),
  weave(18, '#58d8b0', fill('M12 3 23 21H1z'), '#0f6b55'),
  weave(22, '#e0359c', line('M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0', 4.5), '#ffd6ee'),
  weave(16, '#0f8f9e', line('M0 12h24M12 0v24', 4), '#c5f4f7'),
  weave(
    20,
    '#ff9d87',
    line('M0 1a12 11 0 0 0 24 0M-12 13a12 11 0 0 0 24 0M12 13a12 11 0 0 0 24 0', 3),
    '#a5331d',
  ),
  weave(
    22,
    '#5a2c91',
    fill('M12 2l3 7 7 .6-5.400 4.800 1.700 7.100L12 17.800 5.700 21.500l1.700-7.100L2 9.600 9 9z'),
    '#ffd84d',
  ),
  weave(24, '#7d8899', line('M0 1.500h24M0 13.500h24M6 1.500v12M18 13.500v12', 3), '#f0f3f7'),
];

export const pool: Tokens = {
  colors: {
    backdrop: '#ffc3b0',
    pattern: '#ffd9cc',
    page: '#ffffff',
    soft: '#fff1ec',
    ink: '#0d2a5c',
    strong: '#0d2a5c',
    onStrong: '#ffffff',
    accent: '#ffc814',
    edge: '#6d7a97',
    cardBack: '#1c4fa8',
    frame: '#ffffff',
  },
  fonts: {
    display: "'Bagel Fat One', Impact, sans-serif",
    body: "'Figtree Variable', 'Trebuchet MS', sans-serif",
  },
  display: { weight: '400', spacing: '0', scale: '1.12' },
  radii: { control: '16px', card: '14px', page: '22px' },
  shadow: '0 4px 0 #0b6f8f66',
  marks: towels,
};
