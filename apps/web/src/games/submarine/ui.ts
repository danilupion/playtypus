import type { SeatId } from '@playtypus/engine/game';
import type { SubmarineConfig } from '@playtypus/games/submarine/config';
import type { SubmarineEvent, SubmarineView } from '@playtypus/games/submarine/submarine';

import { useLocale, useTranslations } from 'next-intl';

import { usePictureName } from '@/ui/usePictureName';

import type { GameUi, MatchProps, Said, Telling } from '../game-ui';

import { meIn } from '../me';
import { Board, Ending } from './Board';
import { Water } from './Hull';
import { Settings } from './Settings';

type Submarine = MatchProps<SubmarineView>;

const useSummary: GameUi['useSummary'] = () => {
  const t = useTranslations('submarine.summary');
  return (given) => {
    const { controls, dials, pace, depths } = given as SubmarineConfig;
    return [
      t('controls', { controls }),
      ...(dials ? [] : [t('simple')]),
      t(pace),
      t('depths', { depths }),
    ].join(', ');
  };
};

const useTelling: GameUi['useTelling'] = () => {
  const t = useTranslations('submarine');
  const locale = useLocale();
  return (props): Telling => {
    const { view, players, mine } = props as Submarine;
    const { phase, depth, depths, asleep } = view;
    const me = meIn(view, mine);
    const where = t('depth', { depth, depths });
    const told = { who: me, until: null, standings: {} };
    if (phase.kind === 'ready') {
      return {
        ...told,
        headline: where,
        hint: t(me === null ? 'watching' : 'look'),
        until: phase.until,
      };
    }
    if (me === null) {
      return { ...told, headline: where, hint: t('watching') };
    }
    if (asleep.includes(me)) {
      return { ...told, headline: t('awake'), hint: t('awakeHint') };
    }
    if (view.jammed[me] !== undefined) {
      return { ...told, headline: t('jammed'), hint: t('jammedHint') };
    }
    const names = players.filter(({ id }) => asleep.includes(id)).map(({ name }) => name);
    return {
      ...told,
      headline: t('shout'),
      hint:
        names.length > 0
          ? t('without', { names: new Intl.ListFormat(locale).format(names) })
          : where,
    };
  };
};

const useSaid: GameUi['useSaid'] = () => {
  const t = useTranslations('submarine.heard');
  const locale = useLocale();
  const pictureName = usePictureName();
  return (happened, props): Said => {
    const event = happened as SubmarineEvent;
    const { view, players, mine } = props as Submarine;
    const nameOf = (seat: SeatId): string => players.find(({ id }) => id === seat)?.name ?? '';
    switch (event.kind) {
      case 'depth': {
        const me = meIn(view, mine);
        const controls = (me === null ? undefined : view.panels[me]) ?? [];
        return {
          text: t('depth', {
            depth: event.depth,
            controls: new Intl.ListFormat(locale).format(
              controls.map(({ picture }) => pictureName(picture)),
            ),
          }),
          tune: event.depth > 1 ? 'special' : 'yourTurn',
        };
      }
      case 'done':
        // Each hears of what they did, and of what was done for them.
        return mine.includes(event.for)
          ? { tune: 'got' }
          : mine.includes(event.by)
            ? { tune: 'turnOver' }
            : {};
      case 'jammed':
        return mine.includes(event.seat) ? { tune: 'wrong' } : {};
      case 'leak':
        return { text: t('leak'), tune: 'leak' };
      case 'asleep':
        return { text: t('asleep', { name: nameOf(event.seat) }) };
      case 'left':
        return { text: t('left', { name: nameOf(event.seat) }) };
      default:
        return {};
    }
  };
};

const useVerdict = () => {
  const t = useTranslations('submarine');
  return (props: MatchProps): string => {
    const { phase } = (props as Submarine).view;
    const won = phase.kind === 'over' ? phase.won : null;
    return t(won === null ? 'ended' : won ? 'won' : 'sank');
  };
};

export const submarineUi: GameUi = {
  useSummary,
  Settings: Settings as GameUi['Settings'],
  useTelling,
  useSaid,
  Board: Board as GameUi['Board'],
  Behind: Water as GameUi['Board'],
  // Nobody has points of their own.
  Foot: () => null,
  together: { useVerdict, Ending: Ending as GameUi['Board'] },
};
