import { type CSSProperties, type ReactNode, useState } from 'react';
import { css } from 'styled-system/css';

import { CardPicture, Clue } from '@/ui/Sprite';
import { button } from '@/ui/styles';
import { usePictureName } from '@/ui/usePictureName';

import { Buttons, Stage } from './Stage';

const place = css.raw({
  containerType: 'size',
  display: 'grid',
  placeItems: 'center',
  borderRadius: '18px',
  bg: 'page',
  boxShadow: 'inset 0 0 0 2px token(colors.edge)',
});
const fits = css({ w: 'min(82cqw, 82cqh)' });

/** One of several pictures, and then a button: a finger that slips decides nothing. */
export const Choose = ({
  kind,
  label,
  pictures,
  above,
  beside,
  confirm,
  onChoose,
}: {
  /** A clue, or a card of that deck. */
  kind: string;
  label: string;
  pictures: readonly string[];
  above?: ReactNode;
  beside?: ReactNode;
  confirm: (picture: string | null) => string;
  /** None for whoever only sees what there is. */
  onChoose?: (picture: string) => void;
}) => {
  const nameOf = usePictureName();
  const [chosen, setChosen] = useState<string | null>(null);
  const many = pictures.length > 8;
  const drawn = (picture: string): ReactNode =>
    kind === 'clue' ? (
      <Clue clue={picture} className={fits} />
    ) : (
      <CardPicture deck={kind} picture={picture} className={fits} />
    );
  return (
    <Stage
      aside={
        onChoose ? (
          <>
            {above}
            <Buttons>
              {beside}
              <button
                type="button"
                className={button()}
                disabled={chosen === null}
                onClick={() => {
                  if (chosen !== null) {
                    onChoose(chosen);
                  }
                }}
              >
                {confirm(chosen)}
              </button>
            </Buttons>
          </>
        ) : (
          above
        )
      }
    >
      <div
        role="group"
        aria-label={label}
        style={{ '--tall': many ? 3 : 2, '--wide': 4 } as CSSProperties}
        className={css({
          w: 'full',
          h: 'full',
          maxW: '4xl',
          maxH: 'min(56rem, 175cqw)',
          display: 'grid',
          gap: '2',
          gridAutoRows: 'minmax(2.75rem, 1fr)',
          gridTemplateColumns: 'repeat(var(--tall), minmax(0, 1fr))',
          '@container (min-aspect-ratio: 1/1)': {
            gridTemplateColumns: 'repeat(var(--wide), minmax(0, 1fr))',
          },
        })}
      >
        {pictures.map((picture) =>
          onChoose ? (
            <button
              key={picture}
              type="button"
              data-picture={picture}
              aria-label={nameOf(picture)}
              aria-pressed={chosen === picture}
              onClick={() => {
                setChosen(picture);
              }}
              className={css(
                place,
                { transition: 'transform 0.12s', _active: { transform: 'scale(0.95)' } },
                chosen === picture && {
                  bg: 'accent',
                  boxShadow: 'inset 0 0 0 4px token(colors.ink)',
                },
              )}
            >
              {drawn(picture)}
            </button>
          ) : (
            <span key={picture} role="img" aria-label={nameOf(picture)} className={css(place)}>
              {drawn(picture)}
            </span>
          ),
        )}
      </div>
    </Stage>
  );
};
