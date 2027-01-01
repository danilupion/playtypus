import type { SeatId } from '@playtypus/engine/game';
import type { IncognitoView } from '@playtypus/games/incognito/incognito';

import { useTranslations } from 'next-intl';
import { css } from 'styled-system/css';

import { Clue } from '@/ui/Sprite';
import { button, hidden } from '@/ui/styles';
import { usePictureName } from '@/ui/usePictureName';

import type { MatchProps } from '../game-ui';

import { Choose } from './Choose';
import { Face } from './Face';
import { LookAgain } from './Secret';
import { Buttons, Say, Stage } from './Stage';
import { everyone, nextOf, still } from './whose';

type Turn = Extract<IncognitoView['phase'], { kind: 'clue' }>;

/** The pictures somebody has given so far. */
export const Given = ({
  view,
  seat,
  className,
}: {
  view: IncognitoView;
  seat: SeatId;
  className: string;
}) => {
  const nameOf = usePictureName();
  return view.given.flatMap((clue, index) =>
    clue.seat === seat && clue.picture !== null
      ? [
          <span key={index} data-clue={clue.picture} className={css({ display: 'block' })}>
            <Clue clue={clue.picture} className={className} />
            <span className={hidden}>{nameOf(clue.picture)}</span>
          </span>,
        ]
      : [],
  );
};

/** Everyone in their order: who has given a clue, whose turn it is, and who's next. */
const Turns = ({ turn, props: { view, players } }: { turn: Turn; props: Clues }) => {
  const t = useTranslations('incognito');
  const next = nextOf(view, turn);
  const said = (seat: SeatId): string => {
    if (seat === turn.seat) {
      return t('now');
    }
    const theirs = view.given.filter((clue) => clue.seat === seat)[turn.lap - 1];
    return theirs
      ? theirs.isGiven
        ? view.clues === 'aloud'
          ? t('done')
          : ''
        : t('none')
      : seat === next
        ? t('next')
        : '';
  };
  return (
    <ol
      aria-label={t('order')}
      className={css({
        w: 'full',
        maxW: 'xl',
        display: 'grid',
        gap: '2',
        gridAutoRows: 'minmax(2.75rem, 4.5rem)',
        h: 'full',
        alignContent: 'safe center',
      })}
    >
      {everyone(view).map((id) => {
        const player = players.find((each) => each.id === id);
        const isNow = id === turn.seat;
        return (
          player && (
            <li
              key={id}
              data-avatar={player.avatar}
              aria-current={isNow ? 'step' : undefined}
              className={css(
                {
                  display: 'flex',
                  alignItems: 'center',
                  gap: '2.5',
                  px: '3',
                  borderRadius: '18px',
                  bg: 'soft',
                  minW: '0',
                },
                isNow && { bg: 'var(--mark)', boxShadow: 'inset 0 0 0 3px token(colors.ink)' },
              )}
            >
              <Face player={player} className={css({ w: '11', my: '-1' })} />
              <b
                className={css({
                  flex: '1',
                  minW: '3rem',
                  truncate: true,
                  fontWeight: '800',
                  fontSize: { base: 'lg', _wide: 'xl' },
                })}
              >
                {player.name}
              </b>
              <Given view={view} seat={id} className={css({ w: '9' })} />
              <span className={css({ fontSize: 'sm', fontWeight: '700', textAlign: 'right' })}>
                {said(id)}
              </span>
            </li>
          )
        );
      })}
    </ol>
  );
};

/** The same in little room, for whoever has to choose. */
const SoFar = ({ view, players }: Clues) => {
  const t = useTranslations('incognito');
  return (
    <ul
      aria-label={t('soFar')}
      className={css({ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '1.5' })}
    >
      {everyone(view)
        .filter((id) => view.given.some(({ seat, picture }) => seat === id && picture !== null))
        .map((id) => {
          const player = players.find((each) => each.id === id);
          return (
            player && (
              <li
                key={id}
                className={css({
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1',
                  pr: '2',
                  borderRadius: '14px',
                  bg: 'soft',
                })}
              >
                <Face player={player} className={css({ w: '9' })} />
                <span className={hidden}>{player.name}</span>
                <Given view={view} seat={id} className={css({ w: '7' })} />
              </li>
            )
          );
        })}
    </ul>
  );
};

type Clues = MatchProps<IncognitoView>;

/** A word that everyone hears, or a picture: one after another. */
export const Clues = ({ turn, props }: { turn: Turn; props: Clues }) => {
  const t = useTranslations('incognito');
  const { view, players, mine, act } = props;
  const theirs = still(view, mine);
  const isMine = theirs.includes(turn.seat);
  // On a shared phone only whoever has it in their hands may look.
  const looker = isMine ? turn.seat : theirs.length === 1 ? theirs[0] : undefined;
  const again = looker !== undefined && (
    <LookAgain key={looker} secret={view.cards[looker] ?? null} deck={view.deck} />
  );
  const name = players.find(({ id }) => id === turn.seat)?.name ?? '';

  if (isMine && view.clues === 'pictures') {
    return (
      <Choose
        key={`${turn.seat} ${turn.lap}`}
        kind="clue"
        label={t('offer')}
        pictures={turn.offer}
        above={<SoFar {...props} />}
        beside={again}
        confirm={() => t('give')}
        onChoose={(picture) => {
          act(turn.seat, { kind: 'clue', picture });
        }}
      />
    );
  }
  return (
    <Stage
      aside={
        <>
          {view.clues === 'aloud' && <Say>{t('rule')}</Say>}
          <Buttons>
            {again}
            {isMine && (
              <button
                type="button"
                className={button()}
                onClick={() => {
                  act(turn.seat, { kind: 'said' });
                }}
              >
                {theirs.length > 1 ? t('saidBy', { name }) : t('said')}
              </button>
            )}
          </Buttons>
        </>
      }
    >
      <Turns turn={turn} props={props} />
    </Stage>
  );
};
