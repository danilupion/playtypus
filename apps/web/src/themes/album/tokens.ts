import type { Tokens } from '../tokens';

import { outlineOf } from '../colour';

/** One for each shape in `shapes.ts`. The ink is read on all of them. */
export const colours = [
  '#ffd21f', // star
  '#ff7a66', // heart
  '#6cbcff', // flower
  '#c9f23a', // cloud
  '#ffa53d', // sun
  '#5ee0d0', // drop
  '#c5b0ff', // moon
  '#ff9bdc', // gem
  '#74dc7f', // leaf
  '#d3dae8', // ghost
  '#f0bb8e', // square
  '#e3a6ff', // triangle
  '#86e6ff', // cross
  '#ffc3b3', // crown
  '#e6ec7c', // bolt
  '#b6c9ff', // ball
] as const;

export const album: Tokens = {
  colors: {
    backdrop: '#ffa9d3',
    pattern: '#ff93c6',
    page: '#ffffff',
    soft: '#efeaff',
    ink: '#1a1040',
    strong: '#1a1040',
    onStrong: '#ffffff',
    accent: '#ffd21f',
    edge: '#7c7499',
    cardBack: '#5b3df0',
    frame: '#1a1040',
  },
  fonts: {
    display: "'Unbounded Variable', Verdana, sans-serif",
    body: "'Onest Variable', 'Trebuchet MS', sans-serif",
  },
  display: { weight: '900', spacing: '-0.03em', scale: '0.86' },
  radii: { control: '14px', card: '12px', page: '28px' },
  shadow: '0 3px 3px #1a104044',
  marks: colours.map((colour) => ({ '--mark': colour, '--mark-line': outlineOf(colour) })),
};
