import { useState } from 'react';
import { css, cx } from 'styled-system/css';

import { useLook } from '@/themes/current';
import { CardPicture } from '@/ui/Sprite';

const side = css({ position: 'absolute', inset: '0', backfaceVisibility: 'hidden' });

/** A card that turns over. Once face down again, it still has its picture until it's finished turning. */
export const Card = ({
  deck,
  face,
  owner,
}: {
  deck: string;
  face: string | null;
  owner: { avatar: number; name: string } | null;
}) => {
  const { CardBack, CardFront } = useLook();
  const [last, setLast] = useState(face);
  if (face !== null && face !== last) {
    setLast(face);
  }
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
      <span className={cx(side, css({ transform: 'rotateY(180deg)' }))}>
        <CardFront owner={owner}>
          {last !== null && (
            <CardPicture
              deck={deck}
              picture={last}
              className={css({
                // As big as fits, whichever way the card is longer.
                w: 'min(74cqw, 74cqh)',
                position: 'relative',
              })}
            />
          )}
        </CardFront>
      </span>
    </span>
  );
};
