import type { Order } from '@playtypus/games/submarine/submarine';

import { useTranslations } from 'next-intl';
import { type CSSProperties } from 'react';
import { css, cx } from 'styled-system/css';

import { useRemaining } from '@/room/useRemaining';
import { Clue } from '@/ui/Sprite';
import { display } from '@/ui/styles';
import { usePictureName } from '@/ui/usePictureName';

import type { MatchProps } from '../game-ui';

import { What } from './glyphs';
import { wordOf } from './word';

/** What there's left of an order, as a bar that runs out. */
const Left = ({ order, comesAt }: { order: Order; comesAt: MatchProps['comesAt'] }) => {
  const left = useRemaining(comesAt(order.until));
  const share = left === null ? 1 : Math.min(1, left / (order.until - order.since));
  return (
    <span
      aria-hidden="true"
      className={css({
        gridColumn: '1 / -1',
        w: 'full',
        h: 'clamp(0.5rem, calc(var(--tall) * 0.06), 1rem)',
        borderRadius: 'full',
        bg: '#fff',
        overflow: 'hidden',
      })}
    >
      <span
        style={{ transform: `scaleX(${share})` }}
        className={css(
          {
            display: 'block',
            h: 'full',
            borderRadius: 'full',
            transformOrigin: 'left',
            transition: 'transform 0.2s linear',
            bg: 'ink',
          },
          share < 0.35 && { bg: '#e0264f' },
        )}
      />
    </span>
  );
};

/** What they have to shout: as big as its place lets it be, since they'll be looking at their own controls too. */
export const Shout = ({ order, comesAt }: { order: Order; comesAt: MatchProps['comesAt'] }) => {
  const t = useTranslations('submarine');
  const nameOf = usePictureName();
  const said = t(wordOf(order), { name: nameOf(order.picture), to: order.to });
  return (
    <section
      aria-label={t('order')}
      data-order={`${order.picture} ${order.to}`}
      style={{ '--letters': said.length } as CSSProperties}
      className={css({
        '--tall': 'min(100cqh, 80cqw)',
        w: 'full',
        h: 'var(--tall)',
        display: 'grid',
        gridTemplate: 'minmax(0, 1fr) auto auto / 1fr 1fr',
        alignItems: 'center',
        justifyItems: 'center',
        gap: 'calc(var(--tall) * 0.03)',
        p: 'max(0.75rem, calc(var(--tall) * 0.06))',
        borderRadius: '24px',
        bg: 'accent',
        color: 'ink',
        boxShadow: 'inset 0 0 0 4px token(colors.ink)',
        animation: 'land 0.3s backwards',
      })}
    >
      <span
        className={css({
          p: 'calc(var(--tall) * 0.03)',
          borderRadius: '20%',
          // Some of them are as yellow as this.
          bg: '#fff',
        })}
      >
        <Clue
          clue={order.picture}
          className={css({ display: 'block', w: 'min(34cqw, calc(var(--tall) * 0.44))' })}
        />
      </span>
      <What
        kind={order.kind}
        to={order.to}
        className={css({
          w: 'min(34cqw, calc(var(--tall) * 0.44))',
          h: 'min(34cqw, calc(var(--tall) * 0.44))',
        })}
      />
      <p
        aria-live="assertive"
        className={cx(
          display,
          css({
            gridColumn: '1 / -1',
            display: 'inline-block',
            textAlign: 'center',
            textWrap: 'balance',
            '--fits': 'calc((100cqw - 2rem) / var(--letters) / 0.72)',
            fontSize:
              'calc(clamp(0.95rem, min(var(--fits), calc(var(--tall) * 0.13)), 2.6rem) * token(sizes.displayScale))',
            '&::first-letter': { textTransform: 'uppercase' },
          }),
        )}
      >
        {said}
      </p>
      <Left order={order} comesAt={comesAt} />
    </section>
  );
};
