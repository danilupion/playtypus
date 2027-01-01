import type { SubmarineView } from '@playtypus/games/submarine/submarine';

import { useTranslations } from 'next-intl';
import { css, cx } from 'styled-system/css';

import { ReactionOn } from '@/room/Reactions';
import { useLook } from '@/themes/current';
import { hidden } from '@/ui/styles';

import type { MatchProps, Player } from '../game-ui';

import { SUBMARINE } from './picture';

/** The water inside, behind everything: at the top, they sink. */
export const Water = ({ view: { water, full } }: MatchProps<SubmarineView>) => {
  const t = useTranslations('submarine');
  return (
    <div
      role="meter"
      aria-label={t('water', { water, full })}
      aria-valuemin={0}
      aria-valuemax={full}
      aria-valuenow={water}
      style={{ transform: `translateY(${100 - (water / full) * 100}%)` }}
      className={css({
        position: 'absolute',
        inset: '0',
        transition: 'transform 1s cubic-bezier(0.3, 1.4, 0.5, 1)',
        color: '#3f9fe8',
        // There's water there already: this one is deeper.
        _pool: { color: '#0d4f9ecc' },
      })}
    >
      {water > 0 && (
        <svg
          viewBox="0 0 400 20"
          preserveAspectRatio="none"
          aria-hidden="true"
          className={css({
            position: 'absolute',
            bottom: '100%',
            display: 'block',
            w: 'full',
            h: '5',
          })}
        >
          <path
            d="M0 12c25-12 50-12 75 0s50 12 75 0 50-12 75 0 50 12 75 0 50-12 75 0 20 6 25 4v4H0Z"
            fill="currentColor"
          />
        </svg>
      )}
      <div className={css({ h: 'full', bg: 'currentColor' })} />
    </div>
  );
};

/** How deep they are, and how much they've done to go deeper. */
export const Gauge = ({ view: { depth, depths, done, goal, phase } }: { view: SubmarineView }) => {
  const t = useTranslations('submarine');
  const isWon = phase.kind === 'over' && phase.won === true;
  return (
    <div
      className={css({
        flex: '1',
        minW: '0',
        display: 'flex',
        gap: '1',
        p: '1.5',
        borderRadius: 'full',
        bg: 'page',
      })}
      role="progressbar"
      aria-label={t('progress')}
      aria-valuemin={0}
      aria-valuemax={goal}
      aria-valuenow={done}
    >
      {Array.from({ length: depths }, (_, index) => {
        const share = isWon || index + 1 < depth ? 1 : index + 1 === depth ? done / goal : 0;
        return (
          <span
            key={index}
            className={css(
              {
                flex: '1',
                h: '3',
                borderRadius: 'full',
                bg: 'soft',
                overflow: 'hidden',
                boxShadow: 'inset 0 0 0 1.5px token(colors.edge)',
              },
              index + 1 === depth && { flex: '3' },
            )}
          >
            <span
              style={{ transform: `scaleX(${share})` }}
              className={css({
                display: 'block',
                h: 'full',
                borderRadius: 'full',
                transformOrigin: 'left',
                transition: 'transform 0.3s',
                bg: 'strong',
              })}
            />
          </span>
        );
      })}
    </div>
  );
};

/** The submarine from outside: between one depth and the next, for whoever only watches, and at the end. */
export const Outside = ({ isSunk, className }: { isSunk: boolean; className: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- a drawing of ours, already the size it's shown at
  <img
    src={SUBMARINE}
    alt=""
    className={cx(
      css(
        { display: 'block', objectFit: 'contain', animation: 'bob 2.4s ease-in-out infinite' },
        isSunk && { animation: 'none', transform: 'rotate(-164deg)' },
      ),
      className,
    )}
  />
);

/** Everyone aboard. Whoever isn't there, faded. */
export const Crew = ({
  view,
  players,
  isSmall = false,
}: {
  view: SubmarineView;
  players: readonly Player[];
  /** Only their faces. */
  isSmall?: boolean;
}) => {
  const t = useTranslations('submarine');
  const { Mark } = useLook();
  return (
    <ul
      aria-label={t('crew')}
      className={css(
        { display: 'flex', justifyContent: 'center' },
        isSmall ? { gap: '0.5' } : { flexWrap: 'wrap', gap: '1 2' },
      )}
    >
      {view.players.map(({ seat, gone }) => {
        const player = players.find(({ id }) => id === seat);
        return (
          player && (
            <li
              key={seat}
              className={css(
                { position: 'relative', fontSize: 'sm', fontWeight: '800' },
                !isSmall && { w: '16', display: 'grid', justifyItems: 'center' },
                (gone || view.asleep.includes(seat)) && { opacity: '0.35' },
              )}
            >
              <Mark
                avatar={player.avatar}
                className={css({ w: isSmall ? 'clamp(1.3rem, 6cqw, 2.4rem)' : '12' })}
              />
              <span className={isSmall ? hidden : css({ maxW: 'full', truncate: true })}>
                {player.name}
              </span>
              <ReactionOn seat={seat} />
            </li>
          )
        );
      })}
    </ul>
  );
};
