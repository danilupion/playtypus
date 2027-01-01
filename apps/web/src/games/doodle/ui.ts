import type { SeatId } from '@playtypus/engine/game';
import type { DoodleConfig } from '@playtypus/games/doodle/config';
import type { DoodleEvent, DoodleView } from '@playtypus/games/doodle/doodle';

import { useTranslations } from 'next-intl';

import { usePictureName } from '@/ui/usePictureName';

import type { GameUi, MatchProps, Said, Telling } from '../game-ui';

import { meIn } from '../me';
import { Board } from './Board';
import { Settings } from './Settings';

type Doodle = MatchProps<DoodleView>;

const useSummary: GameUi['useSummary'] = () => {
  const t = useTranslations('doodle.summary');
  return (given) => {
    const { from, options, seconds, laps } = given as DoodleConfig;
    return [
      t('from', { from }),
      t('options', { options }),
      t('seconds', { seconds }),
      t('laps', { laps }),
    ].join(', ');
  };
};

const useTelling: GameUi['useTelling'] = () => {
  const t = useTranslations('doodle');
  const pictureName = usePictureName();
  return (props): Telling => {
    const { view, players, mine } = props as Doodle;
    const { artist, phase, turn, turns } = view;
    const me = view.players.find(({ seat }) => seat === meIn(view, mine));
    const isMine = me?.seat === artist;
    const name = players.find(({ id }) => id === artist)?.name ?? '';
    const picture = view.picture === null ? '' : pictureName(view.picture);
    const told = {
      who: artist,
      until: phase.until,
      standings: Object.fromEntries(
        view.players.map(({ seat, points, got, gone }) => [
          seat,
          {
            count: points,
            active: seat === artist,
            faded: gone,
            note: got === null ? undefined : t('gain', { points: got }),
          },
        ]),
      ),
    };
    const where = t('choosesHint', { turn, turns });
    switch (phase.kind) {
      case 'choosing':
        return isMine
          ? { ...told, headline: t('choose'), hint: t('chooseHint') }
          : { ...told, headline: t('chooses', { name }), hint: where };
      case 'drawing':
        if (isMine) {
          // The same from before the first line: what's above can't push the sheet from under a finger.
          return { ...told, headline: t('draw', { picture }), hint: t('drawHint') };
        }
        if (!me) {
          return { ...told, headline: t('watching', { name }), hint: where };
        }
        if (me.got !== null) {
          return { ...told, headline: t('got'), hint: t('gotHint', { points: me.got }) };
        }
        if (me.tries === 0) {
          return { ...told, headline: t('out'), hint: t('outHint') };
        }
        return phase.begun
          ? { ...told, headline: t('guess'), hint: t('guessHint', { tries: me.tries }) }
          : { ...told, headline: t('blank', { name }), hint: where };
      case 'told':
        return {
          ...told,
          headline: t('told', { picture }),
          hint: t('toldHint', { count: view.players.filter(({ got }) => got !== null).length }),
        };
      case 'over':
        return { ...told, headline: '', hint: '' };
    }
  };
};

const useSaid: GameUi['useSaid'] = () => {
  const t = useTranslations('doodle.heard');
  const pictureName = usePictureName();
  return (happened, props): Said => {
    const event = happened as DoodleEvent;
    const { view, players, mine } = props as Doodle;
    const nameOf = (seat: SeatId): string => players.find(({ id }) => id === seat)?.name ?? '';
    switch (event.kind) {
      case 'turn':
        return mine.includes(event.artist)
          ? { text: t('mine'), tune: 'yourTurn' }
          : { text: t('turn', { name: nameOf(event.artist) }), tune: 'turnOver' };
      case 'drawing':
        return { text: t('drawing', { name: nameOf(event.artist) }) };
      case 'right': {
        const isMine = mine.includes(event.seat) || mine.includes(view.artist);
        return {
          text: t('right', { name: nameOf(event.seat) }),
          tune: isMine ? 'got' : 'reveal',
        };
      }
      case 'wrong':
        // Each hears of their own.
        return mine.includes(event.seat) ? { text: t('wrong'), tune: 'wrong' } : {};
      case 'told':
        return { text: t('told', { picture: pictureName(event.picture) }), tune: 'found' };
      case 'passed':
        return { text: t('passed', { name: nameOf(event.seat) }) };
      case 'left':
        return { text: t('left', { name: nameOf(event.seat) }) };
    }
  };
};

export const doodleUi: GameUi = {
  useSummary,
  Settings: Settings as GameUi['Settings'],
  useTelling,
  useSaid,
  Board: Board as GameUi['Board'],
};
