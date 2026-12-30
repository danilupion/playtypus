import type { KnockoutView } from '@playtypus/games/knockout/knockout';

import { useTranslations } from 'next-intl';
import { css, cx } from 'styled-system/css';

import { ReactionOn } from '@/room/Reactions';
import { useLook } from '@/themes/current';
import { Sign } from '@/ui/Sprite';

import type { MatchProps } from '../game-ui';

import { aroundOne, arranged, inPairs } from './arrange';
import { isOut, tableOf } from './tables';

type Knockout = MatchProps<KnockoutView>;

/** One player: their mark and, when everyone shows it, their hand. */
const Hero = ({ seat, props }: { seat: string; props: Knockout }) => {
  const { view, players } = props;
  const t = useTranslations('knockout');
  const { Mark } = useLook();
  const player = players.find(({ id }) => id === seat);
  if (!player) {
    return null;
  }
  const { phase } = view;
  const outcome =
    phase.kind === 'throw' ? undefined : phase.outcomes.find(({ hands }) => seat in hands);
  const hand = outcome?.hands[seat];
  const lost = outcome?.lost.includes(seat) ?? false;
  const isGone = isOut(view, seat) && !lost;
  const table = tableOf(view, seat);
  const wins = table?.seats.length === 2 ? (table.wins[seat] ?? 0) : null;
  const hasThrown = phase.kind === 'throw' && phase.thrown.includes(seat);
  const note = isGone
    ? t('isOut')
    : outcome
      ? hand
        ? t(`hands.${hand}`)
        : t('nothing')
      : phase.kind === 'throw' && table
        ? t(hasThrown ? 'thrown' : 'thinking')
        : '';
  return (
    <li
      className={css({
        position: 'relative',
        display: 'grid',
        justifyItems: 'center',
        alignContent: 'start',
        textAlign: 'center',
        // The board says how big, so that few are big and many fit.
        w: 'var(--hero)',
      })}
    >
      <span
        className={cx(
          css({ position: 'relative', w: '70%', transition: 'opacity 0.3s 0.8s' }),
          (isGone || lost) && css({ opacity: '0.4' }),
        )}
      >
        <Mark avatar={player.avatar} className={css({ w: 'full' })} />
        {hand && (
          <span
            className={css({
              position: 'absolute',
              right: '-34%',
              bottom: '-12%',
              w: '78%',
              animation: 'land 0.45s backwards',
              filter: 'drop-shadow(0 2px 2px #0006)',
            })}
          >
            <Sign sign={hand} className={css({ w: 'full' })} />
          </span>
        )}
        {hasThrown && (
          <span
            className={css({
              position: 'absolute',
              right: '-6%',
              bottom: '0',
              w: '38%',
              aspectRatio: '1',
              display: 'grid',
              placeItems: 'center',
              borderRadius: 'full',
              bg: 'strong',
              color: 'onStrong',
              animation: 'pop 0.3s backwards',
            })}
          >
            <svg viewBox="0 0 24 24" width="70%" aria-hidden="true">
              <path d="M5 13l5 5 9-11" fill="none" stroke="currentColor" strokeWidth="4" />
            </svg>
          </span>
        )}
      </span>
      <b
        className={css({
          maxW: 'full',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          lineHeight: '1.2',
          fontSize: 'clamp(0.95rem, calc(var(--hero) * 0.13), 1.6rem)',
        })}
      >
        {player.name}
        {wins !== null && ` · ${wins}`}
      </b>
      <span className={css({ fontSize: 'xs', minH: '1.3em' })}>{note}</span>
      <ReactionOn seat={seat} />
    </li>
  );
};

/** Everyone, where they are: at one table, or two by two; then whoever goes through, and whoever's out. */
export const Board = (props: Knockout) => {
  const { view } = props;
  const t = useTranslations('knockout');
  const seated = view.tables.flatMap(({ seats }) => seats);
  const others = view.seats.filter((seat) => !seated.includes(seat));
  const pairs = view.meet === 'duels' || view.tables.some(({ seats }) => seats.length === 2);
  const count = pairs ? view.tables.length : seated.length;
  return (
    <div
      style={arranged(count, (pairs ? inPairs : aroundOne)(count))}
      className={cx(
        css({
          '--across': 'var(--tall)',
          '--down': 'var(--tall-rows)',
          '@container (min-aspect-ratio: 1/1)': {
            '--across': 'var(--wide)',
            '--down': 'var(--wide-rows)',
          },
          w: 'full',
          maxH: 'full',
          overflowY: 'auto',
          display: 'grid',
          gap: '4',
          justifyItems: 'center',
          bg: 'page',
          borderRadius: 'page',
          p: '3',
        }),
        others.length > 0 ? css({ '--room': '86cqh - 7rem' }) : css({ '--room': '94cqh' }),
        pairs
          ? css({
              '--hero':
                'max(3.5rem, min(13rem, 46cqw / var(--across) - 1.75rem, (var(--room)) / var(--down) - 5.5rem))',
            })
          : css({
              '--hero':
                'max(3.5rem, min(14rem, 94cqw / var(--across) - 1rem, (var(--room)) / var(--down) - 4rem))',
            }),
      )}
    >
      <ul
        aria-label={t('tables')}
        className={css({
          display: 'grid',
          gap: '3',
          gridTemplateColumns: pairs ? 'repeat(var(--across), auto)' : 'auto',
        })}
      >
        {view.tables.map(({ seats }) => (
          <li key={seats.join()}>
            <ul
              className={cx(
                css({
                  display: 'grid',
                  justifyContent: 'center',
                  gap: '3',
                  gridTemplateColumns: pairs ? 'auto auto' : 'repeat(var(--across), auto)',
                }),
                pairs && css({ bg: 'soft', borderRadius: '20px', p: '3' }),
              )}
            >
              {seats.map((seat) => (
                <Hero key={seat} seat={seat} props={props} />
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {others.length > 0 && (
        <ul
          className={css({
            '--hero': '4.5rem',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '3',
          })}
        >
          {others.map((seat) => (
            <Hero key={seat} seat={seat} props={props} />
          ))}
        </ul>
      )}
    </div>
  );
};
