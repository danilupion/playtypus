import { clues } from '@playtypus/pictures/clues';
import { deckWith } from '@playtypus/pictures/decks';
import { useLocale } from 'next-intl';
import { useCallback } from 'react';

/** What a picture is called: one of a deck's, or a clue. */
export const usePictureName = () => {
  const locale = useLocale();
  return useCallback(
    (picture: string): string =>
      (deckWith(picture)?.pictures ?? clues).find(({ id }) => id === picture)?.name[locale] ?? '',
    [locale],
  );
};
