import type {
  KnockoutConfig,
  KnockoutEvent,
  KnockoutView,
} from '@playtypus/games/knockout/knockout';

import { useLocale, useTranslations } from 'next-intl';

import type { GameUi, MatchProps, Said, Telling } from '../game-ui';

import { Board } from './Board';
import { Foot } from './Foot';
import { Settings } from './Settings';
import { isOut, tableOf } from './tables';

type Knockout = MatchProps<KnockoutView>;

const useSummary: GameUi['useSummary'] = () => {
  const t = useTranslations('knockout.summary');
  return (given) => {
    const { hands, meet } = given as KnockoutConfig;
    return `${t(hands)}, ${t(meet)}`;
  };
};

const useTelling: GameUi['useTelling'] = () => {
  const t = useTranslations('knockout');
  const locale = useLocale();
  return (props): Telling => {
    const { view, players, mine } = props as Knockout;
    const { phase } = view;
    const nameOf = (seat: string | undefined): string =>
      players.find(({ id }) => id === seat)?.name ?? '';
    const list = (seats: readonly string[]): string =>
      new Intl.ListFormat(locale).format(seats.map(nameOf));
    const [me = null] = mine;
    const told = { who: me, standings: {}, until: null };
    const still = view.seats.filter((seat) => !isOut(view, seat));

    if (phase.kind === 'throw') {
      const missing = view.tables
        .flatMap(({ seats }) => seats)
        .filter((seat) => !phase.thrown.includes(seat)).length;
      const waiting = t('waiting', { count: missing });
      const hand = me === null ? undefined : phase.mine[me];
      const table = me === null ? undefined : tableOf(view, me);
      const against =
        table?.seats.length === 2 ? table.seats.find((seat) => seat !== me) : undefined;
      if (me === null) {
        return { ...told, headline: t('watching'), hint: waiting, until: phase.until };
      }
      if (isOut(view, me)) {
        return { ...told, headline: t('out'), hint: waiting, until: phase.until };
      }
      if (view.resting === me) {
        return { ...told, headline: t('resting'), hint: waiting, until: phase.until };
      }
      return {
        ...told,
        headline: hand
          ? t('chosen', { hand: t(`hands.${hand}`) })
          : t('choose', { name: nameOf(me) }),
        hint: hand
          ? waiting
          : against === undefined
            ? t('everyone', { count: still.length })
            : t('against', { name: nameOf(against) }),
        until: phase.until,
      };
    }

    const lost = phase.outcomes.flatMap((outcome) => outcome.lost);
    const fell = lost.filter((seat) => isOut(view, seat));
    // Two who are left, at the best of three: the one who didn't lose has a point.
    const [only] = view.tables;
    const winner =
      view.tables.length === 1 && only?.seats.length === 2 && lost.length === 1
        ? only.seats.find((seat) => seat !== lost[0])
        : undefined;
    return {
      ...told,
      headline: t('reveal'),
      hint: phase.outcomes.some(({ byChance }) => byChance)
        ? t('chance')
        : fell.length > 0
          ? t('lost', { names: list(fell), count: fell.length })
          : winner === undefined
            ? lost.length === 0
              ? t('draw')
              : ''
            : t('point', { name: nameOf(winner) }),
    };
  };
};

const useSaid: GameUi['useSaid'] = () => {
  const t = useTranslations('knockout');
  const locale = useLocale();
  return (happened, props): Said => {
    const event = happened as KnockoutEvent;
    const { view, players, mine } = props as Knockout;
    const nameOf = (seat: string): string => players.find(({ id }) => id === seat)?.name ?? '';
    switch (event.kind) {
      case 'tables': {
        const mineToPlay = mine.some((seat) => tableOf(view, seat) !== undefined);
        return { tune: mineToPlay ? 'yourTurn' : undefined };
      }
      case 'thrown':
        return { tune: 'turnOver' };
      case 'revealed': {
        const outcomes = view.phase.kind === 'throw' ? [] : view.phase.outcomes;
        return {
          text: outcomes
            .flatMap(({ hands }) => Object.entries(hands))
            .map(([seat, hand]) =>
              t('showed', { name: nameOf(seat), hand: hand ? t(`hands.${hand}`) : t('nothing') }),
            )
            .join(' '),
          tune: 'reveal',
        };
      }
      case 'out':
        return {
          text: t('lost', {
            names: new Intl.ListFormat(locale).format(event.seats.map(nameOf)),
            count: event.seats.length,
          }),
          tune: event.seats.some((seat) => mine.includes(seat)) ? 'out' : undefined,
        };
      case 'left':
        return { text: t('lost', { names: nameOf(event.seat), count: 1 }) };
    }
  };
};

export const knockoutUi: GameUi = {
  useSummary,
  Settings: Settings as GameUi['Settings'],
  useTelling,
  useSaid,
  Board: Board as GameUi['Board'],
  Foot: Foot as NonNullable<GameUi['Foot']>,
};
