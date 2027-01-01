import type { SeatId } from '@playtypus/engine/game';
import type { IncognitoConfig } from '@playtypus/games/incognito/config';
import type { IncognitoEvent, IncognitoView } from '@playtypus/games/incognito/incognito';

import { gainOf } from '@playtypus/games/incognito/incognito';
import { useTranslations } from 'next-intl';

import { usePictureName } from '@/ui/usePictureName';

import type { GameUi, MatchProps, Said, Telling } from '../game-ui';

import { Board } from './Board';
import { Settings } from './Settings';
import { everyone, lookers, still } from './whose';

type Incognito = MatchProps<IncognitoView>;

const useSummary: GameUi['useSummary'] = () => {
  const t = useTranslations('incognito.summary');
  return (given) => {
    const { clues, laps, rounds, seconds } = given as IncognitoConfig;
    return [
      t(clues),
      t('laps', { laps }),
      t('rounds', { rounds }),
      ...(seconds === null ? [] : [t('seconds', { seconds })]),
    ].join(', ');
  };
};

const useTelling: GameUi['useTelling'] = () => {
  const t = useTranslations('incognito');
  return (props): Telling => {
    const { view, players, mine } = props as Incognito;
    const { phase, round, rounds } = view;
    const nameOf = (seat: SeatId | null | undefined): string =>
      players.find(({ id }) => id === seat)?.name ?? '';
    const theirs = still(view, mine);
    const [me = null] = theirs;
    const isShared = theirs.length > 1;
    const total = everyone(view).length;
    const it = view.incognito;
    const told = {
      who: null,
      until: 'until' in phase ? phase.until : null,
      standings: Object.fromEntries(
        view.players.map(({ seat, points, gone }) => [seat, { count: points, faded: gone }]),
      ),
    };
    switch (phase.kind) {
      case 'looking': {
        const [now, then] = lookers(view, mine);
        const where = t('round', { round, rounds });
        if (now === undefined) {
          const count = phase.seen.length;
          return { ...told, headline: t('looking'), hint: t('haveLooked', { count, total }) };
        }
        // Who doesn't know it isn't said here, where it's big and everyone can read it.
        return isShared
          ? {
              ...told,
              who: now,
              headline: t('onlyOne', { name: nameOf(now) }),
              hint: then === undefined ? where : t('thenPass', { name: nameOf(then) }),
            }
          : { ...told, who: now, headline: t('dontTell'), hint: t('oneOfYou') };
      }
      case 'clue': {
        const name = nameOf(phase.seat);
        const lap = view.laps > 1 ? t('lap', { lap: phase.lap }) : '';
        if (view.clues === 'aloud') {
          return {
            ...told,
            who: phase.seat,
            headline: t('oneWord', { name }),
            hint: [t('aloud'), lap].filter(Boolean).join(' · '),
          };
        }
        return theirs.includes(phase.seat)
          ? { ...told, who: phase.seat, headline: t('yourClue', { name }), hint: t('whichOne') }
          : { ...told, who: phase.seat, headline: t('choosing', { name }), hint: lap };
      }
      case 'vote':
        return {
          ...told,
          who: isShared ? null : me,
          headline: t('vote'),
          hint: t('haveVoted', { count: phase.voted.length, total }),
        };
      case 'counted':
        return phase.caught === null
          ? { ...told, until: null, headline: t('tie'), hint: t('nobodyCaught') }
          : {
              ...told,
              until: null,
              who: phase.caught,
              headline: t('caught', { name: nameOf(phase.caught) }),
              hint: t('areYouRight'),
            };
      case 'lastChance': {
        const isMe = it !== null && theirs.includes(it);
        return {
          ...told,
          who: it,
          headline: t(isMe ? 'itWasYou' : 'itWas', { name: nameOf(it) }),
          hint: t(isMe ? 'whatIsIt' : 'theyGuess'),
        };
      }
      case 'told':
      case 'over':
        return {
          ...told,
          until: null,
          who: it,
          ...(phase.outcome === null
            ? {
                headline: t('gone'),
                hint: view.players.some(({ seat, gone }) => seat === it && gone)
                  ? t('goneHint', { name: nameOf(it) })
                  : t('tooFew'),
              }
            : {
                headline: t(phase.outcome, { name: nameOf(it) }),
                hint: t(`${phase.outcome}Hint`),
              }),
        };
    }
  };
};

const useSaid: GameUi['useSaid'] = () => {
  const t = useTranslations('incognito.heard');
  const pictureName = usePictureName();
  return (happened, props): Said => {
    const event = happened as IncognitoEvent;
    const { players, mine } = props as Incognito;
    const nameOf = (seat: SeatId | null): string =>
      players.find(({ id }) => id === seat)?.name ?? '';
    switch (event.kind) {
      case 'round':
        // The same for everyone: a sound can't say who it is.
        return { text: event.round > 1 ? t('round') : undefined, tune: 'yourTurn' };
      case 'turn':
        return mine.includes(event.seat)
          ? { text: t('yours', { name: nameOf(event.seat) }), tune: 'yourTurn' }
          : { text: t('turn', { name: nameOf(event.seat) }) };
      case 'clue':
        return {
          text:
            event.picture === null
              ? t('said', { name: nameOf(event.seat) })
              : t('clue', { name: nameOf(event.seat), picture: pictureName(event.picture) }),
          tune: 'turnOver',
        };
      case 'vote':
        return { text: t('vote'), tune: 'yourTurn' };
      case 'voted':
        return { tune: 'turnOver' };
      case 'counted':
        return {
          text: event.caught === null ? t('tie') : t('caught', { name: nameOf(event.caught) }),
          tune: 'special',
        };
      case 'lastChance':
        return { tune: mine.includes(event.seat) ? 'yourTurn' : undefined };
      case 'told': {
        const won = mine.some((seat) => gainOf(event.outcome, seat === event.incognito) > 0);
        return {
          text: t('told', {
            name: nameOf(event.incognito),
            picture: pictureName(event.secret),
          }),
          tune: won ? 'got' : 'reveal',
        };
      }
      case 'left':
        return { text: t('left', { name: nameOf(event.seat) }) };
    }
  };
};

export const incognitoUi: GameUi = {
  useSummary,
  Settings: Settings as GameUi['Settings'],
  useTelling,
  useSaid,
  Board: Board as GameUi['Board'],
  // What there is to press is on the board, and the points are told with each secret.
  Foot: () => null,
};
