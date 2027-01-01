import type { Order } from '@playtypus/games/submarine/submarine';

/** Which text says an order aloud. */
export const wordOf = ({
  kind,
  to,
}: Pick<Order, 'kind' | 'to'>): 'button' | 'dial' | 'down' | 'up' =>
  kind === 'lever' ? (to === 1 ? 'up' : 'down') : kind;
