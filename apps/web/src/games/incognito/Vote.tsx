import type { SeatId } from '@playtypus/engine/game';
import type { IncognitoView } from '@playtypus/games/incognito/incognito';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { css } from 'styled-system/css';

import { useLook } from '@/themes/current';
import { button } from '@/ui/styles';
import { usePictureName } from '@/ui/usePictureName';

import type { MatchProps } from '../game-ui';

import { Given } from './Clues';
import { Everyone, Person } from './People';
import { place } from './place';
import { Buttons, Say, Stage } from './Stage';
import { everyone, still } from './whose';

type Incognito = MatchProps<IncognitoView>;
type Votes = Readonly<Record<SeatId, SeatId | null>>;

export const Vote = ({
  voted,
  votes,
  props,
}: {
  voted: readonly SeatId[];
  votes: Votes;
  props: Incognito;
}) => {
  const t = useTranslations('incognito');
  const locale = useLocale();
  const nameOfPicture = usePictureName();
  const { view, players, mine, act } = props;
  const theirs = still(view, mine);
  const isShared = theirs.length > 1;
  const [me] = theirs;
  // On a shared phone they all point at once, and one of them taps: it's sent when they say so.
  const [pointedAt, setPointedAt] = useState<SeatId | null>(null);
  const nameOf = (seat: SeatId): string => players.find(({ id }) => id === seat)?.name ?? '';
  const mineIs = isShared || me === undefined ? pointedAt : (votes[me] ?? null);
  const suspects = everyone(view).filter((seat) => isShared || seat !== me);

  /** For all who share it, and nobody votes for themselves. */
  const voteFor = (target: SeatId | null): void => {
    for (const seat of theirs) {
      act(seat, { kind: 'vote', for: seat === target ? null : target });
    }
  };
  const said = (seat: SeatId): string => {
    const clues = view.given.flatMap((clue) =>
      clue.seat === seat && clue.picture !== null ? [nameOfPicture(clue.picture)] : [],
    );
    return clues.length > 0
      ? t('clueList', { name: nameOf(seat), clues: new Intl.ListFormat(locale).format(clues) })
      : nameOf(seat);
  };
  return (
    <Stage
      aside={
        me === undefined ? null : isShared ? (
          <>
            <Say>{t('together')}</Say>
            <Buttons>
              <button
                type="button"
                className={button({ look: 'outline' })}
                onClick={() => {
                  voteFor(null);
                }}
              >
                {t('itIsATie')}
              </button>
              <button
                type="button"
                className={button()}
                disabled={pointedAt === null}
                onClick={() => {
                  voteFor(pointedAt);
                }}
              >
                {pointedAt === null ? t('chooseOne') : t('itIs', { name: nameOf(pointedAt) })}
              </button>
            </Buttons>
          </>
        ) : (
          <Say>{mineIs === null ? t('tap') : t('youVoted', { name: nameOf(mineIs) })}</Say>
        )
      }
    >
      <Everyone label={t('suspects')} count={suspects.length}>
        {suspects.map((seat) => {
          const player = players.find(({ id }) => id === seat);
          if (!player) {
            return null;
          }
          const inside = (
            <Person
              player={player}
              isDone={voted.includes(seat)}
              under={
                view.clues === 'pictures' && (
                  <Given
                    view={view}
                    seat={seat}
                    className={css({ w: 'min(2.5rem, 100cqw / 4.4, 22cqh)' })}
                  />
                )
              }
            />
          );
          return me === undefined ? (
            <span key={seat} className={place()}>
              {inside}
            </span>
          ) : (
            <button
              key={seat}
              type="button"
              data-avatar={player.avatar}
              aria-label={said(seat)}
              aria-pressed={mineIs === seat}
              onClick={() => {
                if (isShared) {
                  setPointedAt(seat);
                } else {
                  voteFor(seat);
                }
              }}
              className={place({ isPointedAt: mineIs === seat })}
            >
              {inside}
            </button>
          );
        })}
      </Everyone>
    </Stage>
  );
};

/** Who voted for whom, before anybody knows whether they're right. */
export const Counted = ({
  votes,
  caught,
  props: { view, players },
}: {
  votes: Votes;
  caught: SeatId | null;
  props: Incognito;
}) => {
  const t = useTranslations('incognito');
  const locale = useLocale();
  const { Mark } = useLook();
  const seats = everyone(view);
  return (
    <Stage aside={null}>
      <Everyone
        label={t('haveVoted', { count: seats.length, total: seats.length })}
        count={seats.length}
      >
        {seats.map((seat) => {
          const player = players.find(({ id }) => id === seat);
          const from = players.filter(({ id }) => votes[id] === seat);
          return (
            player && (
              <div
                key={seat}
                role="img"
                data-avatar={player.avatar}
                aria-label={
                  from.length > 0
                    ? t('votes', {
                        name: player.name,
                        names: new Intl.ListFormat(locale).format(from.map(({ name }) => name)),
                      })
                    : t('noVotes', { name: player.name })
                }
                className={place({ isPointedAt: seat === caught })}
              >
                <Person
                  player={player}
                  isDone={false}
                  under={from.map(({ id, avatar }) => (
                    <Mark
                      key={id}
                      avatar={avatar}
                      className={css({
                        w: 'min(1.6rem, (100cqw - 2.5rem) / 4.5)',
                        '@container (max-height: 8rem)': {
                          w: 'min(1.6rem, (56cqw - 1.5rem) / 4.5)',
                        },
                      })}
                    />
                  ))}
                />
              </div>
            )
          );
        })}
      </Everyone>
    </Stage>
  );
};
