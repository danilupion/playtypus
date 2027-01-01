import type { IncognitoConfig } from '@playtypus/games/incognito/config';

import { useTranslations } from 'next-intl';
import { css, cx } from 'styled-system/css';

import { useLook } from '@/themes/current';
import { CardPicture } from '@/ui/Sprite';
import { button, display } from '@/ui/styles';
import { usePictureName } from '@/ui/usePictureName';

import { DISGUISE } from './disguise';
import { useHold } from './useHold';

const size = css({
  position: 'relative',
  display: 'block',
  aspectRatio: '3 / 4',
  containerType: 'size',
});
const full = css({ w: 'min(86cqw, 72cqh, 26rem)' });
const words = cx(
  display,
  css({
    textAlign: 'center',
    textWrap: 'balance',
    overflowWrap: 'anywhere',
    px: '3',
    // In a deck they're words, and here it's a title.
    '&::first-letter': { textTransform: 'uppercase' },
  }),
);

/**
 * The secret, or that they don't know it. Both are the same card with the same colours: from across the table, and by
 * the light on their face, nobody can tell which one it is.
 */
export const Secret = ({
  secret,
  deck,
  isTold = false,
}: {
  secret: string | null;
  deck: IncognitoConfig['deck'];
  /** Nobody has to guess it any more: a little smaller, for what goes over its edge. */
  isTold?: boolean;
}) => {
  const t = useTranslations('incognito');
  const { CardFront } = useLook();
  const nameOf = usePictureName();
  return (
    <span
      data-secret={secret ?? 'incognito'}
      className={cx(size, isTold ? css({ w: 'min(74cqw, 60cqh, 24rem)' }) : full)}
    >
      <CardFront owner={null}>
        <span className={css({ display: 'grid', justifyItems: 'center', gap: '1' })}>
          {secret === null ? (
            // eslint-disable-next-line @next/next/no-img-element -- a drawing of ours, already the size it's shown at
            <img
              src={DISGUISE}
              alt=""
              className={css({ w: '64cqw', h: '64cqw', objectFit: 'contain' })}
            />
          ) : (
            <CardPicture deck={deck} picture={secret} className={css({ w: '64cqw' })} />
          )}
          <b className={cx(words, css({ fontSize: '9.5cqw' }))}>
            {secret === null ? t('undercover') : nameOf(secret)}
          </b>
          <span className={css({ minH: '1.4em', fontWeight: '800', fontSize: '6.5cqw' })}>
            {!isTold && t(`kinds.${deck}`)}
          </span>
        </span>
      </CardFront>
    </span>
  );
};

/** Face down, and it turns only while somebody holds it. */
export const HoldCard = ({
  secret,
  deck,
  held: { isHeld, hold },
}: {
  secret: string | null;
  deck: IncognitoConfig['deck'];
  held: ReturnType<typeof useHold>;
}) => {
  const t = useTranslations('incognito');
  const { CardBack } = useLook();
  return (
    <button
      type="button"
      aria-label={isHeld ? undefined : t('hold')}
      {...hold}
      className={css({
        display: 'block',
        touchAction: 'none',
        userSelect: 'none',
        WebkitTouchCallout: 'none',
        borderRadius: 'card',
      })}
    >
      {isHeld ? (
        <Secret secret={secret} deck={deck} />
      ) : (
        <span className={cx(size, full)}>
          <CardBack />
          <span
            className={cx(
              words,
              css({
                position: 'absolute',
                insetX: '8%',
                bottom: '7%',
                py: '2',
                borderRadius: 'full',
                bg: 'page',
                color: 'ink',
                fontSize: '8cqw',
              }),
            )}
          >
            {t('hold')}
          </span>
        </span>
      )}
    </button>
  );
};

/** For whoever forgets it, or can't believe it. */
export const LookAgain = ({
  secret,
  deck,
}: {
  secret: string | null;
  deck: IncognitoConfig['deck'];
}) => {
  const t = useTranslations('incognito');
  const { isHeld, hold } = useHold();
  return (
    <button
      type="button"
      {...hold}
      className={css(button.raw({ look: 'outline' }), {
        touchAction: 'none',
        userSelect: 'none',
        WebkitTouchCallout: 'none',
        // Pressed, it would be what the card measures itself by.
        _active: { transform: 'none' },
      })}
    >
      {t('lookAgain')}
      {isHeld && (
        <span
          className={css({
            position: 'absolute',
            inset: '0',
            zIndex: '4',
            display: 'grid',
            placeItems: 'center',
            bg: 'page',
            // Whatever is under the finger doesn't matter: it's let go anywhere.
            pointerEvents: 'none',
          })}
        >
          <Secret secret={secret} deck={deck} />
        </span>
      )}
    </button>
  );
};
