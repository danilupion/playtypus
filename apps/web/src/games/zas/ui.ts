import type { ZasConfig } from '@playtypus/games/zas/config';
import type { ZasEvent, ZasView } from '@playtypus/games/zas/zas';

import { useLocale, useTranslations } from 'next-intl';

import { usePictureName } from '@/ui/usePictureName';

import type { GameUi, MatchProps, Said, Telling } from '../game-ui';

import { Board } from './Board';
import { Settings } from './Settings';

type Zas = MatchProps<ZasView>;

const useSummary: GameUi['useSummary'] = () => {
  const t = useTranslations('zas.summary');
  return (given) => {
    const { pictures, cards, look } = given as ZasConfig;
    return [
      t('pictures', { pictures }),
      ...(look === 'messy' ? [t('messy')] : []),
      t('cards', { cards }),
    ].join(', ');
  };
};

const useTelling: GameUi['useTelling'] = () => {
  const t = useTranslations('zas');
  return (props): Telling => {
    const { view, players, mine } = props as Zas;
    const { phase } = view;
    const winner = phase.kind === 'won' ? phase.seat : null;
    const me = view.players.find(({ seat, gone }) => !gone && mine.includes(seat))?.seat ?? null;
    const told = {
      who: me,
      until: null,
      standings: Object.fromEntries(
        view.players.map(({ seat, won, gone }) => [
          seat,
          { count: won, active: seat === winner, faded: gone },
        ]),
      ),
    };
    switch (phase.kind) {
      case 'ready':
        return {
          ...told,
          headline: t('ready'),
          hint: t(me === null ? 'watchingHint' : 'readyHint'),
          until: phase.until,
        };
      case 'looking': {
        if (me === null) {
          return { ...told, headline: t('watching'), hint: t('watchingHint') };
        }
        return phase.stopped.some(({ seat }) => seat === me)
          ? { ...told, headline: t('stopped'), hint: t('wait') }
          : { ...told, headline: t('look'), hint: t('lookHint') };
      }
      case 'won':
        return phase.seat === me
          ? { ...told, headline: t('mine'), hint: t('next') }
          : {
              ...told,
              who: phase.seat,
              headline: t('theirs', {
                name: players.find(({ id }) => id === phase.seat)?.name ?? '',
              }),
              // A long name takes two lines, and the cards mustn't move from under anybody's finger.
              hint: '',
            };
      case 'over':
        return { ...told, headline: '', hint: '' };
    }
  };
};

const useSaid: GameUi['useSaid'] = () => {
  const t = useTranslations('zas.said');
  const locale = useLocale();
  const nameOf = usePictureName();
  return (happened, props): Said => {
    const event = happened as ZasEvent;
    const { view, players, mine } = props as Zas;
    const name = 'seat' in event ? (players.find(({ id }) => id === event.seat)?.name ?? '') : '';
    switch (event.kind) {
      case 'dealt':
        return {
          text: t('dealt', {
            pictures: new Intl.ListFormat(locale).format(
              (view.middle ?? []).map(({ picture }) => nameOf(picture)),
            ),
          }),
          tune: event.turn === 1 ? 'yourTurn' : 'turnOver',
        };
      case 'won':
        return mine.includes(event.seat)
          ? { text: t('mine', { picture: nameOf(event.picture) }), tune: 'got' }
          : { text: t('theirs', { name, picture: nameOf(event.picture) }), tune: 'reveal' };
      case 'missed':
        // Each hears of their own.
        return mine.includes(event.seat)
          ? { text: t('missed', { picture: nameOf(event.picture) }), tune: 'wrong' }
          : {};
      case 'left':
        return { text: t('left', { name }) };
    }
  };
};

export const zasUi: GameUi = {
  useSummary,
  Settings: Settings as GameUi['Settings'],
  useTelling,
  useSaid,
  Board: Board as GameUi['Board'],
};
