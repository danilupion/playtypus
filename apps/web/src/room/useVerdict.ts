'use client';

import { useLocale, useTranslations } from 'next-intl';

import type { GameUi, MatchProps } from '@/games/game-ui';

/** Nothing of its own to say: it's a hook all the same, so that it's always called. */
const useNone = (): null => null;

/** How a match ended, in a few words: the same ones for any game with a winner. */
export const useVerdict = ({
  together,
}: GameUi): ((places: readonly (readonly string[])[], props: MatchProps) => string) => {
  const t = useTranslations('result');
  const locale = useLocale();
  // A game's screens have its id as their key: it's always the same hook.
  const ofAll = (together?.useVerdict ?? useNone)();
  return ([winners = []], props) => {
    if (ofAll) {
      return ofAll(props);
    }
    const { players } = props;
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
