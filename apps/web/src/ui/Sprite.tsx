import type { DeckId } from '@playtypus/pictures/decks';

import { clues } from '@playtypus/pictures/clues';
import { decks } from '@playtypus/pictures/decks';
import { type SignId, signs } from '@playtypus/pictures/signs';
import { css, cx } from 'styled-system/css';

import { clueSheetUrl, sheetOf, signSheetUrl } from './sheets';

const picture = css({
  display: 'block',
  aspectRatio: '1',
  backgroundRepeat: 'no-repeat',
  flex: 'none',
});

/** One of the pictures of a sheet, which is always whole: nothing is asked for that says which (ADR-0006). */
const Cut = ({
  sheet,
  place,
  of,
  className,
}: {
  sheet: string;
  place: number;
  of: number;
  className?: string | undefined;
}) => (
  <span
    aria-hidden="true"
    className={cx(picture, className)}
    style={{
      backgroundImage: `url(${sheet})`,
      backgroundSize: `${of * 100}% 100%`,
      backgroundPosition: `${(place / (of - 1)) * 100}% 0`,
    }}
  />
);

export const CardPicture = ({
  deck,
  picture: id,
  className,
}: {
  deck: string;
  picture: string;
  className?: string;
}) => {
  const { pictures } = decks[deck as DeckId];
  return (
    <Cut
      sheet={sheetOf(deck)}
      place={pictures.findIndex((each) => each.id === id)}
      of={pictures.length}
      className={className}
    />
  );
};

export const Sign = ({ sign, className }: { sign: SignId; className?: string }) => (
  <Cut
    sheet={signSheetUrl}
    place={signs.findIndex((each) => each.id === sign)}
    of={signs.length}
    className={className}
  />
);

export const Clue = ({ clue, className }: { clue: string; className?: string }) => (
  <Cut
    sheet={clueSheetUrl}
    place={clues.findIndex((each) => each.id === clue)}
    of={clues.length}
    className={className}
  />
);
