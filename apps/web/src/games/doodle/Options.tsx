import { useTranslations } from 'next-intl';
import { type CSSProperties } from 'react';
import { css, cx } from 'styled-system/css';

import { usePictureName } from '@/ui/usePictureName';

import { Thing } from './Thing';

const tile = css.raw({
  position: 'relative',
  containerType: 'size',
  display: 'grid',
  placeItems: 'center',
  minW: '0',
  minH: '0',
  borderRadius: '16px',
  bg: 'page',
  boxShadow: 'inset 0 0 0 2px token(colors.edge)',
  transition: 'transform 0.1s',
});
const fits = css({ w: 'min(84cqw, 84cqh)' });
/** How many in each row, so that they're as big as can be: with little height, with more, and beside the sheet. */
const across = { 6: [3, 3, 2], 9: [5, 3, 3], 12: [6, 4, 3] } as const;

const Mark = ({ isRight }: { isRight: boolean }) => (
  <svg
    viewBox="0 0 40 40"
    aria-hidden="true"
    className={css({
      position: 'absolute',
      inset: '0',
      m: 'auto',
      w: 'min(70cqw, 70cqh)',
      animation: 'pop 0.25s backwards',
    })}
  >
    {isRight ? (
      <>
        <circle cx="31" cy="31" r="8.500" fill="#0c7a3d" />
        <path d="M27 31l3 3 5-6" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      </>
    ) : (
      <path d="M7 7l26 26M33 7 7 33" stroke="#e8243f" strokeWidth="6" strokeLinecap="round" />
    )}
  </svg>
);

/** What it could be: a tap says it, since it's a race. */
export const Options = ({
  options,
  wrong,
  right,
  onGuess,
}: {
  options: readonly string[];
  wrong: readonly string[];
  /** Once they know. */
  right: string | null;
  /** None for whoever can't guess, or can't any more. */
  onGuess?: (picture: string) => void;
}) => {
  const t = useTranslations('doodle');
  const nameOf = usePictureName();
  const [low, tall, wide] = across[options.length as keyof typeof across];
  return (
    <div
      role="group"
      aria-label={t('options')}
      style={{ '--low': low, '--tall': tall, '--wide': wide } as CSSProperties}
      className={css({
        w: 'full',
        h: 'full',
        display: 'grid',
        gap: '1.5',
        gridAutoRows: 'minmax(0, 1fr)',
        gridTemplateColumns: 'repeat(var(--low), minmax(0, 1fr))',
        '@container (min-height: 32rem)': {
          gridTemplateColumns: 'repeat(var(--tall), minmax(0, 1fr))',
        },
        '@container (min-aspect-ratio: 1/1)': {
          gridTemplateColumns: 'repeat(var(--wide), minmax(0, 1fr))',
        },
      })}
    >
      {options.map((picture) => {
        const isWrong = wrong.includes(picture);
        const isRight = picture === right;
        const canTap = onGuess !== undefined && !isWrong;
        return (
          <button
            key={picture}
            type="button"
            data-option={picture}
            aria-label={t(isRight ? 'right' : isWrong ? 'wrong' : 'option', {
              picture: nameOf(picture),
            })}
            aria-disabled={!canTap}
            className={css(
              tile,
              canTap && { _active: { transform: 'scale(0.94)' } },
              isWrong && { animation: 'shake 0.4s' },
              isRight && { bg: 'accent', boxShadow: 'inset 0 0 0 4px #0c7a3d' },
            )}
            onClick={() => {
              if (canTap) {
                onGuess(picture);
              }
            }}
          >
            <Thing
              picture={picture}
              className={cx(
                fits,
                // Once it's known, or there's no more to try, what's left is only to look at.
                !isRight && (isWrong || !onGuess) && css({ opacity: '0.35' }),
              )}
            />
            {(isRight || isWrong) && <Mark isRight={isRight} />}
          </button>
        );
      })}
    </div>
  );
};
