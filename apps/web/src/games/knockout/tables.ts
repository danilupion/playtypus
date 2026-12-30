import type { KnockoutView } from '@playtypus/games/knockout/knockout';

export const isOut = (view: KnockoutView, seat: string): boolean => view.out.flat().includes(seat);
export const tableOf = (view: KnockoutView, seat: string) =>
  view.tables.find(({ seats }) => seats.includes(seat));
