import type { SubmarineView } from '@playtypus/games/submarine/submarine';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { css } from 'styled-system/css';

import { clueSheetUrl } from '@/ui/sheets';
import { button } from '@/ui/styles';

import type { MatchProps } from '../game-ui';

import { meIn } from '../me';
import { Crew, Gauge, Outside } from './Hull';
import { Panel } from './Panel';
import { SUBMARINE } from './picture';
import { Shout } from './Shout';

/** What to shout, and under it, or beside it, what the others may be shouting about. */
export const Board = ({ view, players, mine, act, comesAt }: MatchProps<SubmarineView>) => {
  const t = useTranslations('submarine');
  useEffect(() => {
    for (const url of [clueSheetUrl, SUBMARINE]) {
      new Image().src = url;
    }
  }, []);
  const me = meIn(view, mine);
  const controls = me === null ? undefined : view.panels[me];
  const order = me === null ? undefined : view.orders[me];
  const isWorking = view.phase.kind === 'working';
  const isAsleep = me !== null && view.asleep.includes(me);
  const isSunk = view.phase.kind === 'over' && view.phase.won === false;
  return (
    <div
      className={css({
        w: '100cqw',
        h: '100cqh',
        display: 'grid',
        gap: '2.5',
        // What there is to shout has always the same place, so that the controls don't move.
        gridTemplate: 'auto 29cqh minmax(0, 1fr) / minmax(0, 1fr)',
        '@container (min-aspect-ratio: 1/1)': {
          gridTemplate: 'auto minmax(0, 1fr) / minmax(0, 2fr) minmax(0, 3fr)',
          '& > :first-child': { gridColumn: '1 / -1' },
        },
      })}
    >
      <div className={css({ display: 'flex', alignItems: 'center', gap: '2' })}>
        <Gauge view={view} />
        {controls && <Crew view={view} players={players} isSmall />}
      </div>
      <div
        className={css({
          containerType: 'size',
          minH: '0',
          display: 'grid',
          placeItems: 'center',
        })}
      >
        {isWorking && order ? (
          <Shout key={`${order.picture} ${String(order.since)}`} order={order} comesAt={comesAt} />
        ) : isWorking && isAsleep ? (
          <button
            type="button"
            className={button({ size: 'big' })}
            onClick={() => {
              act(me, { kind: 'here' });
            }}
          >
            {t('here')}
          </button>
        ) : (
          <Outside isSunk={isSunk} className={css({ w: 'min(90cqw, 130cqh)', h: '92cqh' })} />
        )}
      </div>
      {me !== null && controls ? (
        <div className={css({ minH: '0', overflowY: 'auto' })}>
          <Panel
            controls={controls}
            jammed={view.jammed[me] ?? null}
            {...(isWorking && {
              onMove: (move) => {
                act(me, move);
              },
            })}
          />
        </div>
      ) : (
        <div className={css({ display: 'grid', placeItems: 'center' })}>
          <div className={css({ p: '3', borderRadius: '24px', bg: 'page' })}>
            <Crew view={view} players={players} />
          </div>
        </div>
      )}
    </div>
  );
};

/** How far they got, all of them. */
export const Ending = ({ view, players }: MatchProps<SubmarineView>) => {
  const t = useTranslations('submarine');
  const isWon = view.phase.kind === 'over' && view.phase.won === true;
  return (
    <div
      className={css({ display: 'grid', justifyItems: 'center', gap: '3', textAlign: 'center' })}
    >
      <Outside isSunk={!isWon} className={css({ w: 'min(60%, 15rem)', h: 'auto' })} />
      <p className={css({ fontWeight: '800', fontSize: 'lg' })}>
        {t('depth', { depth: view.depth, depths: view.depths })}
      </p>
      <p>
        {t('obeyed', { count: view.obeyed })} · {t('leaks', { count: view.leaks })}
      </p>
      <Crew view={view} players={players} />
    </div>
  );
};
