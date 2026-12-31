import type { MnemoConfig } from '@playtypus/games/mnemo/config';
import type { Movement } from '@playtypus/games/mnemo/living';
import type { MnemoEvent, MnemoView } from '@playtypus/games/mnemo/mnemo';

import { type DeckId, decks } from '@playtypus/pictures/decks';
import { useLocale, useTranslations } from 'next-intl';

import type { GameUi, MatchProps, Said, Telling } from '../game-ui';

import { Board } from './Board';
import { placeName } from './places';
import { Settings } from './Settings';

// A game's screens are given `unknown`, and what they get is always their own game's.
type Mnemo = MatchProps<MnemoView>;

const useSummary: GameUi['useSummary'] = () => {
  const t = useTranslations('mnemo.summary');
  return (given) => {
    const { group, rows, columns, turnSeconds, living, match } = given as MnemoConfig;
    return [
      t('groups', { group: String(group), rows, columns }),
      turnSeconds === null ? t('noClock') : t('clock', { seconds: turnSeconds }),
      ...(living ? [t(`living.${living.how}`, { every: living.every })] : []),
      ...(match.kind === 'first'
        ? [t('first', { wins: match.wins })]
        : match.rounds > 1
          ? [t(match.by === 'points' ? 'points' : 'rounds', { rounds: match.rounds })]
          : []),
    ].join(', ');
  };
};

/** What's moving, in words: it says where from and where to. */
const useMovement = () => {
  const t = useTranslations('mnemo.moving');
  return (move: Movement, columns: number): string =>
    move.kind === 'swap'
      ? t('swap', {
          one: placeName(move.cards[0], columns),
          other: placeName(move.cards[1], columns),
        })
      : t(move.by === 1 ? 'right' : 'left', { row: move.row + 1 });
};

const useTelling: GameUi['useTelling'] = () => {
  const t = useTranslations('mnemo');
  const movement = useMovement();
  const locale = useLocale();
  return (props): Telling => {
    const { view, players, mine } = props as Mnemo;
    const { phase, group, match } = view;
    const nameOf = (seat: string): string => players.find(({ id }) => id === seat)?.name ?? '';
    // Nobody plays while the board moves.
    const seat = 'seat' in phase && phase.kind !== 'moving' ? phase.seat : null;
    const isMany = !(match.kind === 'rounds' && match.rounds === 1);
    const standings = Object.fromEntries(
      view.players.map((player) => [
        player.seat,
        {
          count:
            match.kind === 'rounds' && match.by === 'points'
              ? player.points +
                (phase.kind === 'roundOver' || phase.kind === 'over' ? 0 : player.round)
              : player.round,
          note: isMany ? t('roundsWon', { wins: player.wins }) : undefined,
          active: player.seat === seat,
          faded: player.gone,
        },
      ]),
    );
    const told = { standings, who: seat, until: null };
    switch (phase.kind) {
      case 'turn': {
        const isMine = mine.includes(phase.seat);
        const opened = phase.open.length;
        // With mixed groups, nobody knows how many to look for until a card says so.
        const size = group === 'mixed' ? view.cards[phase.open[0] ?? -1]?.size : group;
        const mineHint =
          opened === 0
            ? t(mine.length > 1 ? 'hint.firstShared' : 'hint.first')
            : size === 2
              ? t('hint.pair')
              : t('hint.more', { open: opened, group: size ?? 0 });
        const theirHint = size
          ? t('hint.theirs', { group: String(size), count: size })
          : t('hint.choosing');
        return {
          ...told,
          headline: t(isMine ? 'turn.mine' : 'turn.theirs', { name: nameOf(phase.seat) }),
          hint: isMine ? mineHint : theirHint,
          until: phase.until,
        };
      }
      case 'miss':
        return {
          ...told,
          headline: t(mine.includes(phase.seat) ? 'turn.mine' : 'turn.theirs', {
            name: nameOf(phase.seat),
          }),
          hint: t('hint.missed'),
        };
      case 'moving':
        return { ...told, headline: t('moving.title'), hint: movement(phase.move, view.columns) };
      case 'roundOver':
      case 'over': {
        const best = Math.max(
          ...view.players.filter(({ gone }) => !gone).map(({ round }) => round),
        );
        const winners = view.players.filter(({ round, gone }) => !gone && round === best);
        const [first] = winners;
        return {
          ...told,
          who: winners.length === 1 && first ? first.seat : null,
          headline: t('roundWon', {
            names: new Intl.ListFormat(locale).format(winners.map((each) => nameOf(each.seat))),
          }),
          hint: phase.kind === 'over' ? '' : t('nextRound'),
          until: phase.kind === 'over' ? null : phase.until,
        };
      }
    }
  };
};

const useSaid: GameUi['useSaid'] = () => {
  const t = useTranslations('mnemo');
  const movement = useMovement();
  const locale = useLocale();
  return (happened, props): Said => {
    const event = happened as MnemoEvent;
    const { view, players, mine } = props as Mnemo;
    const nameOf = (seat: string): string => players.find(({ id }) => id === seat)?.name ?? '';
    const pictureOf = (face: string | null | undefined): string =>
      decks[view.deck as DeckId].pictures.find(({ id }) => id === face)?.name[locale] ?? '';
    switch (event.kind) {
      case 'dealt':
        return { text: t('said.dealt') };
      case 'turn': {
        const isMine = mine.includes(event.seat);
        return {
          text: t(isMine ? 'turn.mine' : 'turn.theirs', { name: nameOf(event.seat) }),
          tune: isMine ? 'yourTurn' : undefined,
        };
      }
      case 'turnedOver':
        return {
          text: t(view.group === 'mixed' ? 'said.turnedOverOf' : 'said.turnedOver', {
            place: placeName(event.card, view.columns),
            picture: pictureOf(event.face),
            size: event.size,
          }),
          tune: 'turnOver',
        };
      case 'found':
        return {
          text: t('said.found', {
            name: nameOf(event.seat),
            picture: pictureOf(view.cards[event.cards[0] ?? 0]?.face),
          }),
          tune: 'found',
        };
      case 'missed':
        return { text: t('said.missed'), tune: 'missed' };
      case 'moving':
        return { text: movement(event.move, view.columns), tune: 'moving' };
      case 'left':
        return { text: t('said.left', { name: nameOf(event.seat) }) };
      case 'roundOver':
        return {
          text: t('roundWon', {
            names: new Intl.ListFormat(locale).format(event.winners.map(nameOf)),
          }),
        };
      case 'closed':
        return {};
    }
  };
};

export const mnemoUi: GameUi = {
  useSummary,
  Settings: Settings as GameUi['Settings'],
  useTelling,
  useSaid,
  Board: Board as GameUi['Board'],
};
