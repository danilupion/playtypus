import type { Sticker } from '@playtypus/games/zas/zas';
import type { CSSProperties } from 'react';

import { deckWith } from '@playtypus/pictures/decks';
import { css, cx } from 'styled-system/css';

import { useLook } from '@/themes/current';
import { CardPicture } from '@/ui/Sprite';
import { usePictureName } from '@/ui/usePictureName';

import type { Player } from '../game-ui';

/** Across and down, for so many pictures, on a card that's wider than tall. */
const across = (size: number): number => (size > 4 ? 3 : 2);

const cell = css({
  // A hair less than its share, so that rounding never leaves the last one out of its row.
  w: 'calc(99.9% / var(--across))',
  h: 'calc(100% / var(--down))',
  containerType: 'size',
  '@container (max-aspect-ratio: 1/1)': {
    w: 'calc(99.9% / 2)',
    h: 'calc(100% / var(--tall-down))',
  },
});
const place = css({
  position: 'relative',
  display: 'grid',
  placeItems: 'center',
  w: 'full',
  h: 'full',
  borderRadius: 'card',
  transition: 'opacity 0.15s',
});
const ring = css({
  position: 'absolute',
  inset: '0',
  m: 'auto',
  w: 'min(98cqw, 98cqh)',
  aspectRatio: '1',
  borderRadius: 'full',
  bg: 'page',
  boxShadow: 'inset 0 0 0 4px token(colors.strong)',
});

const Cross = () => (
  <svg
    viewBox="0 0 40 40"
    aria-hidden="true"
    className={css({ position: 'absolute', right: '6%', bottom: '4%', w: 'min(34cqw, 34cqh)' })}
  >
    <circle
      cx="20"
      cy="20"
      r="18"
      className={css({ fill: 'strong', stroke: 'page', strokeWidth: '3' })}
    />
    <path
      d="M13.5 13.5l13 13M26.5 13.5l-13 13"
      className={css({ stroke: 'onStrong', strokeWidth: '4', strokeLinecap: 'round' })}
    />
  </svg>
);

/** A card with its pictures, to look at or to choose from. */
export const Sheet = ({
  stickers,
  owner = null,
  found = null,
  wrong = null,
  isReady = true,
  onTap,
}: {
  stickers: readonly Sticker[];
  /** Whoever has just won it. */
  owner?: Player | null;
  /** The picture it was won with. */
  found?: string | null;
  /** One that isn't in the middle, by mistake. */
  wrong?: string | null;
  /** Whether a tap does anything now. */
  isReady?: boolean;
  /** Without it, it's only to look at. */
  onTap?: (picture: string) => void;
}) => {
  const { CardFront } = useLook();
  const nameOf = usePictureName();
  const pointed = found ?? wrong;
  return (
    <div
      style={
        {
          '--across': across(stickers.length),
          '--down': Math.ceil(stickers.length / across(stickers.length)),
          '--tall-down': Math.ceil(stickers.length / 2),
        } as CSSProperties
      }
      className={css({ w: 'full', h: 'full', containerType: 'size' })}
    >
      <CardFront full owner={owner}>
        <ul
          className={css({
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            w: 'full',
            h: 'full',
            p: '1.5',
          })}
        >
          {stickers.map(({ picture, size, turn }) => {
            const deck = deckWith(picture);
            const isPointed = pointed === picture;
            const drawn = (
              <>
                {isPointed && <span className={ring} />}
                {deck && (
                  <span
                    style={
                      { '--size': size / 100, transform: `rotate(${turn}deg)` } as CSSProperties
                    }
                    className={css({ position: 'relative' })}
                  >
                    <CardPicture
                      deck={deck.id}
                      picture={picture}
                      className={css({ w: 'calc(min(80cqw, 80cqh) * var(--size))' })}
                    />
                  </span>
                )}
                {isPointed && wrong !== null && <Cross />}
              </>
            );
            const look = cx(place, pointed !== null && !isPointed && css({ opacity: '0.35' }));
            return (
              <li key={picture} className={cell}>
                {onTap ? (
                  <button
                    type="button"
                    data-picture={picture}
                    aria-label={nameOf(picture)}
                    aria-disabled={!isReady}
                    onClick={() => {
                      if (isReady) {
                        onTap(picture);
                      }
                    }}
                    className={cx(
                      look,
                      isReady
                        ? css({
                            transition: 'transform 0.1s',
                            _hover: { transform: 'scale(1.06)' },
                            _active: { transform: 'scale(0.88)' },
                          })
                        : css({ cursor: 'default' }),
                      isPointed && wrong !== null && css({ animation: 'shake 0.4s' }),
                    )}
                  >
                    {drawn}
                  </button>
                ) : (
                  <span role="img" aria-label={nameOf(picture)} className={look}>
                    {drawn}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </CardFront>
    </div>
  );
};
