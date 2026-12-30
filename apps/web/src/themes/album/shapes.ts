/** A player's sticker, in a square of 100: its outline, and where its face goes (centre, and size against 1). */
export interface Shape {
  readonly path: string;
  readonly face: readonly [x: number, y: number, size: number];
}

const circle = (x: number, y: number, r: number): string =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

const around = (
  count: number,
  from: number,
  at: (angle: number, index: number) => string,
): string =>
  Array.from({ length: count }, (_, index) =>
    at(((from + (360 * index) / count) * Math.PI) / 180, index),
  ).join('');

const round = (value: number): number => Math.round(value * 10) / 10;

const flower =
  around(6, 0, (angle) =>
    circle(round(50 + 24 * Math.cos(angle)), round(50 + 24 * Math.sin(angle)), 16),
  ) + circle(50, 50, 24);

const sun = `${around(24, -90, (angle, index) => {
  const reach = index % 2 === 0 ? 45 : 33;
  return `${index === 0 ? 'M' : 'L'}${round(50 + reach * Math.cos(angle))} ${round(50 + reach * Math.sin(angle))}`;
})}Z`;

export const shapes: readonly Shape[] = [
  { path: 'M50 10l12 25 28 4-20 20 5 28-25-13-25 13 5-28-20-20 28-4Z', face: [50, 52, 1] },
  {
    path: 'M50 88C24 68 10 54 10 36c0-24 30-30 40-10 10-20 40-14 40 10 0 18-14 32-40 52Z',
    face: [50, 48, 1],
  },
  { path: flower, face: [50, 50, 1] },
  {
    path: 'M31 79C11 79 10 55 27 51c0-23 30-30 41-12 19-4 26 17 16 26 3 9-4 14-12 14Z',
    face: [52, 60, 0.95],
  },
  { path: sun, face: [50, 51, 1] },
  { path: 'M50 7c12 21 32 37 32 57a32 29 0 0 1-64 0c0-20 20-36 32-57Z', face: [50, 62, 1] },
  { path: 'M64 8a42 42 0 1 0 28 56A36 36 0 0 1 64 8Z', face: [36, 60, 0.85] },
  { path: 'M29 14h42l21 27-42 48L8 41Z', face: [50, 44, 1] },
  { path: 'M13 87C5 40 33 9 89 11c4 53-26 84-76 76Z', face: [51, 52, 1] },
  {
    path: 'M50 8c24 0 36 18 36 40v42l-12-9-12 9-12-9-12 9-12-9-12 9V48C14 26 26 8 50 8Z',
    face: [50, 44, 1.1],
  },
  {
    path: 'M26 13h48a13 13 0 0 1 13 13v48a13 13 0 0 1-13 13H26a13 13 0 0 1-13-13V26a13 13 0 0 1 13-13Z',
    face: [50, 50, 1.1],
  },
  { path: 'M50 12 92 84H8Z', face: [50, 62, 0.9] },
  { path: 'M35 9h30v26h26v30H65v26H35V65H9V35h26Z', face: [50, 50, 1] },
  { path: 'M9 24l22 20L50 12l19 32 22-20-9 62H18Z', face: [50, 64, 1] },
  { path: 'M62 5 17 57h24l-7 38 49-56H57Z', face: [49, 48, 0.72] },
  { path: circle(50, 50, 40), face: [50, 50, 1.1] },
];
