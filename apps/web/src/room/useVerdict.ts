'use client';

import { useLocale, useTranslations } from 'next-intl';

import type { Player } from '@/games/game-ui';

/** How a match ended, in a few words, whichever game it was. */
export const useVerdict = (): ((
  places: readonly (readonly string[])[],
  players: readonly Player[],
) => string) => {
  const t = useTranslations('result');
  const locale = useLocale();
  return ([winners = []], players) => {
    const names = new Intl.ListFormat(locale).format(
      winners.map((id) => players.find((player) => player.id === id)?.name ?? ''),
    );
    if (winners.length === 0) {
      return t('nobody');
    }
    return winners.length > 1 && winners.length === players.length
      ? t('tie', { names })
      : t('title', { names, count: winners.length });
  };
};
