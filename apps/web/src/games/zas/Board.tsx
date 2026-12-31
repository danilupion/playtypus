import type { ZasView } from '@playtypus/games/zas/zas';

import { decksIn } from '@playtypus/games/zas/config';
import { useTranslations } from 'next-intl';
import { type PropsWithChildren, useEffect } from 'react';
import { css, cx } from 'styled-system/css';

import { useLook } from '@/themes/current';
import { sheetOf } from '@/ui/sheets';

import type { MatchProps } from '../game-ui';

import { Sheet } from './Sheet';

/** One of the two cards, with what it is on top. */
const Place = ({ name, note, children }: PropsWithChildren<{ name: string; note?: string }>) => (
  <section
    aria-label={name}
    className={css({
      flex: '1',
      minW: '0',
      minH: '0',
      display: 'grid',
      gridTemplateRows: 'auto minmax(0, 1fr)',
      justifyItems: 'start',
      gap: '1',
      w: 'full',
      // Neither too long nor too wide, in whatever room there is.
      maxW: '95cqh',
      maxH: '115cqw',
      '@container (min-aspect-ratio: 9/10)': { maxW: 'none', h: 'full', maxH: '100cqw' },
    })}
  >
    <p
      aria-hidden="true"
      className={css({
        px: '2',
        borderRadius: 'full',
        bg: 'page',
        fontWeight: '600',
        fontSize: { base: 'sm', _wide: 'lg' },
        lineHeight: '1.3',
      })}
    >
      <b className={css({ fontWeight: '800' })}>{name}</b>
      {note !== undefined && ` · ${note}`}
    </p>
    {children}
  </section>
);

/** A new card falls on top of the one before. */
const falls = css({ w: 'full', h: 'full', minH: '0', animation: 'land 0.35s ease-out backwards' });
/** One's own lies on their colour. */
const own = css({ p: '1.5', borderRadius: 'calc(token(radii.card) + 6px)', bg: 'var(--mark)' });

/** The card in the middle, the same for everyone, and one's own: what's on both? */
export const Board = ({ view, players, mine, act }: MatchProps<ZasView>) => {
  const t = useTranslations('zas');
  const { CardBack } = useLook();
  const { deck, middle, phase, turn, cards } = view;
  useEffect(() => {
    // Every picture before the first card, for it to be the same race for everyone.
    for (const id of decksIn(deck)) {
      new Image().src = sheetOf(id);
    }
  }, [deck]);

  const [me] = mine;
  const hand = me === undefined ? undefined : view.hands[me];
  const caught = phase.kind === 'won' ? phase : phase.kind === 'over' ? phase.last : null;
  const stopped =
    phase.kind === 'looking' ? phase.stopped.find(({ seat }) => seat === me) : undefined;
  return (
    <div
      className={css({
        w: '100cqw',
        h: '100cqh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '3',
        '@container (min-aspect-ratio: 9/10)': { flexDirection: 'row', gap: '4' },
      })}
    >
      <Place name={t('middle')} note={t('left', { count: cards - Math.max(turn, 1) + 1 })}>
        <div key={turn} data-turn={turn} className={falls}>
          {middle ? (
            <Sheet
              stickers={middle}
              owner={players.find(({ id }) => id === caught?.seat) ?? null}
              found={caught?.picture ?? null}
            />
          ) : (
            <CardBack />
          )}
        </div>
      </Place>
      {me !== undefined && hand && (
        <Place name={t('yours')}>
          <div
            key={hand.map(({ picture }) => picture).join(' ')}
            data-avatar={players.find(({ id }) => id === me)?.avatar}
            className={cx(falls, own)}
          >
            <Sheet
              stickers={hand}
              found={caught?.seat === me ? caught.picture : null}
              wrong={stopped?.picture ?? null}
              isReady={phase.kind === 'looking' && !stopped}
              onTap={(picture) => {
                act(me, { kind: 'tap', picture, turn });
              }}
            />
          </div>
        </Place>
      )}
    </div>
  );
};
