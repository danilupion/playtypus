import { deckWith } from '@playtypus/pictures/decks';
import { useLocale } from 'next-intl';
import { useCallback } from 'react';

/** What a picture is called. */
export const usePictureName = () => {
  const locale = useLocale();
  return useCallback(
    (picture: string): string =>
      deckWith(picture)?.pictures.find(({ id }) => id === picture)?.name[locale] ?? '',
    [locale],
  );
};
