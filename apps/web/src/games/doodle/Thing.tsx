import { deckWith } from '@playtypus/pictures/decks';

import { CardPicture, Clue } from '@/ui/Sprite';

/** Anything that can be drawn: one of a deck's, or one of the other things. */
export const Thing = ({ picture, className }: { picture: string; className: string }) => {
  const deck = deckWith(picture);
  return deck ? (
    <CardPicture deck={deck.id} picture={picture} className={className} />
  ) : (
    <Clue clue={picture} className={className} />
  );
};
