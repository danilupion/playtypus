import type { SeatId } from '@playtypus/engine/game';
import type { IncognitoView } from '@playtypus/games/incognito/incognito';

import { useTranslations } from 'next-intl';
import { css } from 'styled-system/css';

import { button } from '@/ui/styles';

import type { MatchProps } from '../game-ui';

import { Face } from './Face';
import { Everyone, Person } from './People';
import { place } from './place';
import { HoldCard, Secret } from './Secret';
import { Buttons, Say, Stage } from './Stage';
import { useHold } from './useHold';
import { everyone, lookers, still } from './whose';

/** Who has looked, and who hasn't. */
const Looked = ({ view, players }: MatchProps<IncognitoView>) => {
  const t = useTranslations('incognito');
  const seen = view.phase.kind === 'looking' ? view.phase.seen : [];
  return (
    <ul
      aria-label={t('looked')}
      className={css({ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '1 2' })}
    >
      {everyone(view).map((id) => {
        const player = players.find((each) => each.id === id);
        return (
          player && (
            <li
              key={id}
              className={css({
                w: '14',
                display: 'grid',
                justifyItems: 'center',
                fontSize: 'xs',
                fontWeight: '800',
              })}
            >
              <Face player={player} isDone={seen.includes(id)} className={css({ w: '10' })} />
              <span className={css({ maxW: 'full', truncate: true })}>{player.name}</span>
            </li>
          )
        );
      })}
    </ul>
  );
};

const Advice = ({ secret }: { secret: string | null }) => {
  const t = useTranslations('incognito');
  return <Say>{t(secret === null ? 'undercoverAdvice' : 'advice')}</Say>;
};

/** On a phone of one's own it's face up until they've seen it. */
const Own = ({ seat, props }: { seat: SeatId; props: MatchProps<IncognitoView> }) => {
  const t = useTranslations('incognito');
  const { view, act } = props;
  const secret = view.cards[seat] ?? null;
  return (
    <Stage
      aside={
        <>
          <Advice secret={secret} />
          <Buttons>
            <button
              type="button"
              className={button()}
              onClick={() => {
                act(seat, { kind: 'seen' });
              }}
            >
              {t('seen')}
            </button>
          </Buttons>
        </>
      }
    >
      <Secret secret={secret} deck={view.deck} />
    </Stage>
  );
};

/** On a shared one, each holds the card down, lets it go, and passes the phone. */
const Shared = ({ seat, props }: { seat: SeatId; props: MatchProps<IncognitoView> }) => {
  const t = useTranslations('incognito');
  const { view, players, act } = props;
  const held = useHold();
  const secret = view.cards[seat] ?? null;
  return (
    <Stage
      aside={
        <>
          {held.isHeld ? <Advice secret={secret} /> : <Say>{t('keep')}</Say>}
          <Looked {...props} />
          <Buttons>
            <button
              type="button"
              className={button()}
              disabled={!held.wasHeld}
              onClick={() => {
                act(seat, { kind: 'seen' });
              }}
            >
              {t('seenBy', { name: players.find(({ id }) => id === seat)?.name ?? '' })}
            </button>
          </Buttons>
        </>
      }
    >
      <HoldCard secret={secret} deck={view.deck} held={held} />
    </Stage>
  );
};

export const Looking = (props: MatchProps<IncognitoView>) => {
  const t = useTranslations('incognito');
  const { view, players, mine } = props;
  const [seat] = lookers(view, mine);
  if (seat === undefined) {
    const seats = everyone(view);
    const seen = view.phase.kind === 'looking' ? view.phase.seen : [];
    return (
      <Stage aside={null}>
        <Everyone label={t('looked')} count={seats.length}>
          {seats.map((id) => {
            const player = players.find((each) => each.id === id);
            return (
              player && (
                <span key={id} className={place()}>
                  <Person player={player} isDone={seen.includes(id)} />
                </span>
              )
            );
          })}
        </Everyone>
      </Stage>
    );
  }
  // The next one's card begins face down, whatever the one before did with theirs.
  return still(view, mine).length > 1 ? (
    <Shared key={seat} seat={seat} props={props} />
  ) : (
    <Own seat={seat} props={props} />
  );
};
