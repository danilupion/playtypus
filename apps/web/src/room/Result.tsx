'use client';

import { useTranslations } from 'next-intl';
import { css, cx } from 'styled-system/css';

import type { GameUi, MatchProps } from '@/games/game-ui';

import { useLook } from '@/themes/current';
import { Mascot } from '@/themes/Mascot';
import { button, display, heading } from '@/ui/styles';

import { useRoom } from './context';
import { SitButton } from './SitButton';
import { useVerdict } from './useVerdict';

/** Who won, everybody's place, and what now. */
export const Result = ({
  ui,
  places,
  props,
  countOf,
}: {
  ui: GameUi;
  places: readonly (readonly string[])[];
  props: MatchProps;
  countOf: (seat: string) => number | undefined;
}) => {
  const t = useTranslations();
  const { Mark } = useLook();
  const { view, mine, tv, ask } = useRoom();
  const headline = useVerdict(ui)(places, props);
  const { players } = props;
  const Ending = ui.together?.Ending;
  const host = view.seats.find((seat) => seat.host);
  // Those who tie share a place, and the next one counts them all.
  const placed = places.flatMap((seats, index) => {
    const place = places.slice(0, index).flat().length + 1;
    return seats.map((id) => ({ id, place }));
  });
  return (
    <section
      aria-labelledby="result"
      className={css({
        // Not in the match's grid, whose own pieces it would push out of their places.
        position: 'absolute',
        inset: '0',
        zIndex: '6',
        display: 'grid',
        placeItems: 'center',
        overflowY: 'auto',
        bg: '#120b2e99',
        p: '4',
        animation: 'appear 0.3s',
      })}
    >
      <div
        className={css({
          display: 'grid',
          gap: '3',
          w: 'full',
          maxW: 'lg',
          bg: 'page',
          borderRadius: 'page',
          p: '4',
        })}
      >
        <div
          className={css({ display: 'grid', gridTemplateColumns: '1fr 38%', alignItems: 'center' })}
        >
          <h2 id="result" className={heading({ size: 'big' })}>
            {headline}
          </h2>
          <Mascot
            className={css({ w: 'full', h: 'auto', animation: 'bob 1.6s ease-in-out infinite' })}
          />
        </div>
        {Ending ? (
          <Ending {...props} />
        ) : (
          <ol aria-label={t('result.places')} className={css({ display: 'grid', gap: '1' })}>
            {placed.map(({ id, place }) => {
              const player = players.find((each) => each.id === id);
              const count = countOf(id);
              return (
                player && (
                  <li
                    key={id}
                    data-avatar={player.avatar}
                    className={cx(
                      css({
                        display: 'flex',
                        alignItems: 'center',
                        gap: '2',
                        px: '3',
                        py: '1',
                        borderRadius: '16px',
                      }),
                      place === 1 && css({ bg: 'soft', fontWeight: '800', fontSize: 'lg' }),
                    )}
                  >
                    <span className={css({ minW: '9' })}>{t('result.place', { place })}</span>
                    <Mark avatar={player.avatar} className={css({ w: '9' })} />
                    <span
                      className={css({
                        flex: '1',
                        minW: '0',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      })}
                    >
                      {player.name}
                    </span>
                    {count !== undefined && (
                      <span className={cx(display, css({ fontSize: 'xl' }))}>{count}</span>
                    )}
                  </li>
                )
              );
            })}
          </ol>
        )}
        {!tv &&
          (view.hosting ? (
            <>
              <button
                type="button"
                disabled={view.notYet !== null}
                className={button({ size: 'big' })}
                onClick={() => void ask({ kind: 'start' })}
              >
                {t('result.again')}
              </button>
              <button
                type="button"
                className={button({ look: 'outline' })}
                onClick={() => void ask({ kind: 'toLobby' })}
              >
                {t('result.back')}
              </button>
            </>
          ) : (
            <p className={css({ textAlign: 'center', fontWeight: '800', py: '2' })}>
              {host ? t('result.waiting', { host: host.name }) : t('room.noHost')}
            </p>
          ))}
        {!tv && mine.length === 0 && <SitButton />}
      </div>
    </section>
  );
};
