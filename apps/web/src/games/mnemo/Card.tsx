import { specialOf } from '@playtypus/games/mnemo/special';
import { useState } from 'react';
import { css, cx } from 'styled-system/css';

import { useLook } from '@/themes/current';
import { CardPicture, Sign } from '@/ui/Sprite';

const side = css({ position: 'absolute', inset: '0', backfaceVisibility: 'hidden' });

/** How many there are of a card, for games where that changes from one to the next. */
const Dots = ({ size }: { size: number }) => (
  <span
    data-dots={size}
    className={css({
      position: 'absolute',
      // Clear of the frame some themes draw.
      left: 'max(6px, 6cqmin)',
      top: 'max(6px, 6cqmin)',
      display: 'grid',
      gap: 'clamp(2px, 3cqmin, 5px)',
      borderRadius: 'full',
      bg: 'page',
      boxShadow: '0 0 0 1.5px token(colors.page)',
    })}
  >
    {Array.from({ length: size }, (_, dot) => (
      <span
        key={dot}
        className={css({
          display: 'block',
          w: 'clamp(6px, 10cqmin, 14px)',
          aspectRatio: '1',
          borderRadius: 'full',
          bg: 'ink',
        })}
      />
    ))}
  </span>
);

/** As big as fits, whichever way the card is longer. */
const big = css({ w: 'min(74cqw, 74cqh)', position: 'relative' });

/** A special card's front: like no picture's. */
const special = css({
  position: 'absolute',
  inset: '0',
  display: 'grid',
  placeItems: 'center',
  borderRadius: 'card',
  bg: 'strong',
  // A light behind the picture, since some are as dark as the card.
  _before: {
    content: '""',
    position: 'absolute',
    w: 'min(84cqw, 84cqh)',
    aspectRatio: '1',
    borderRadius: 'full',
    bg: 'accent',
  },
});

/** A card that turns over. Once face down again, it still has its picture until it's finished turning. */
export const Card = ({
  deck,
  face,
  dots,
  owner,
  opener,
  isUsed,
}: {
  deck: string;
  face: string | null;
  /** None if every group has as many. */
  dots: number | null;
  owner: { avatar: number; name: string } | null;
  /** Whoever has it open, where there are no turns to tell. */
  opener: { avatar: number; name: string } | null;
  /** A special card that has done what it does. */
  isUsed: boolean;
}) => {
  const { CardBack, CardFront, Mark } = useLook();
  const [last, setLast] = useState(face);
  const [lastDots, setLastDots] = useState(dots);
  // Already somebody's when it was put here: there's nothing to celebrate.
  const [isSettled] = useState(owner !== null);
  if (face !== null && (face !== last || dots !== lastDots)) {
    setLast(face);
    setLastDots(dots);
  }
  const sign = specialOf(last);
  return (
    <span
      className={cx(
        css({
          position: 'absolute',
          inset: '0',
          transformStyle: 'preserve-3d',
          transition: 'transform 0.45s cubic-bezier(0.3, 1.5, 0.5, 1)',
        }),
        face !== null && css({ transform: 'rotateY(180deg)' }),
      )}
    >
      <span className={side}>
        <CardBack />
      </span>
      <span
        className={cx(
          side,
          css({ transform: 'rotateY(180deg)', transition: 'filter 0.4s, opacity 0.4s' }),
          isUsed && css({ filter: 'grayscale(1)', opacity: '0.35' }),
        )}
      >
        <CardFront owner={owner} settled={isSettled}>
          {sign !== null ? (
            <span className={special}>
              <Sign sign={sign} className={css({ w: 'min(62cqw, 62cqh)', position: 'relative' })} />
            </span>
          ) : (
            last !== null && <CardPicture deck={deck} picture={last} className={big} />
          )}
          {lastDots !== null && owner === null && <Dots size={lastDots} />}
          {opener && owner === null && (
            <Mark
              avatar={opener.avatar}
              className={css({ position: 'absolute', right: '0', bottom: '0', w: '42cqmin' })}
            />
          )}
        </CardFront>
      </span>
    </span>
  );
};
