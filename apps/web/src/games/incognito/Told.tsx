import type { IncognitoView, Outcome } from '@playtypus/games/incognito/incognito';

import { gainOf } from '@playtypus/games/incognito/incognito';
import { useTranslations } from 'next-intl';
import { css, cx } from 'styled-system/css';

import { display } from '@/ui/styles';
import { usePictureName } from '@/ui/usePictureName';

import type { MatchProps } from '../game-ui';

import { DISGUISE } from './disguise';
import { Face } from './Face';
import { Secret } from './Secret';
import { Say, Stage } from './Stage';

/** What it was, who didn't know it, and everybody's points. */
export const Told = ({
  outcome,
  guess,
  props: { view, players },
}: {
  outcome: Outcome;
  guess: string | null;
  props: MatchProps<IncognitoView>;
}) => {
  const t = useTranslations('incognito');
  const nameOf = usePictureName();
  const one = players.find(({ id }) => id === view.incognito);
  return (
    <Stage
      aside={
        <>
          {guess !== null && one && outcome === 'failed' && (
            <Say>{t('theirGuess', { name: one.name, picture: nameOf(guess) })}</Say>
          )}
          <ul
            aria-label={t('points')}
            className={css({
              display: 'grid',
              gap: { base: '1.5', _low: '1' },
              gridTemplateColumns: 'repeat(auto-fit, minmax(9.5rem, 1fr))',
            })}
          >
            {view.players
              .filter(({ gone }) => !gone)
              .map(({ seat, points }) => {
                const player = players.find(({ id }) => id === seat);
                const isIt = seat === view.incognito;
                const gain = gainOf(outcome, isIt);
                return (
                  player && (
                    <li
                      key={seat}
                      data-avatar={player.avatar}
                      className={css(
                        {
                          display: 'flex',
                          alignItems: 'center',
                          gap: '1.5',
                          pr: '3',
                          minW: '0',
                          borderRadius: '16px',
                          bg: 'soft',
                          fontWeight: '800',
                        },
                        gain > 0 && {
                          bg: 'var(--mark)',
                          boxShadow: 'inset 0 0 0 3px token(colors.ink)',
                        },
                      )}
                    >
                      <Face player={player} className={css({ w: { base: '10', _low: '7' } })} />
                      <span className={css({ flex: '1', minW: '0', truncate: true })}>
                        {player.name}
                      </span>
                      {gain > 0 && (
                        <span
                          className={css({
                            px: '1.5',
                            borderRadius: 'full',
                            bg: 'strong',
                            color: 'onStrong',
                            fontSize: 'sm',
                          })}
                        >
                          +{gain}
                        </span>
                      )}
                      <b className={cx(display, css({ fontSize: 'lg' }))}>{points}</b>
                    </li>
                  )
                );
              })}
          </ul>
        </>
      }
    >
      <span className={css({ position: 'relative', display: 'block' })}>
        {view.secret !== null && <Secret secret={view.secret} deck={view.deck} isTold />}
        {one && (
          <span
            className={css({
              position: 'absolute',
              right: '-9%',
              bottom: '-11%',
              w: '40%',
              animation: 'land 0.45s 0.3s backwards',
            })}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a drawing of ours, already the size it's shown at */}
            <img src={DISGUISE} alt="" className={css({ w: 'full', h: 'auto' })} />
            <Face
              player={one}
              className={css({ position: 'absolute', left: '-34%', bottom: '2%', w: '56%' })}
            />
          </span>
        )}
      </span>
    </Stage>
  );
};
