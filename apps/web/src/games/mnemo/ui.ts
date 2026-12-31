import type { MnemoConfig } from '@playtypus/games/mnemo/config';
import type { Movement } from '@playtypus/games/mnemo/living';
import type { MnemoEvent, MnemoView } from '@playtypus/games/mnemo/mnemo';

import { specialsOf } from '@playtypus/games/mnemo/config';
import { isStopped } from '@playtypus/games/mnemo/rush';
import { type Special, specialOf } from '@playtypus/games/mnemo/special';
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
    const config = given as MnemoConfig;
    const { group, rows, columns, turnSeconds, living, realTime, match } = config;
    const special = specialsOf(config).length;
    return [
      t('groups', { group: String(group), rows, columns }),
      realTime
        ? t('realTime')
        : turnSeconds === null
          ? t('noClock')
          : t('clock', { seconds: turnSeconds }),
      ...(living ? [t(`living.${living.how}`, { every: living.every })] : []),
      ...(special > 0 ? [t('special', { count: special })] : []),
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

/** What a special card does this time, in words. */
const useWork = () => {
  const t = useTranslations('mnemo.special');
  return (
    { view, players }: Pick<Mnemo, 'view' | 'players'>,
    special: Special,
    seat: string,
  ): string => {
    const nameOf = (id: string | undefined): string =>
      players.find((player) => player.id === id)?.name ?? '';
    const found = view.cards.filter(({ face, finder }) => finder !== null && !specialOf(face));
    const there = view.players.filter((player) => !player.gone).map((player) => player.seat);
    const values = {
      name: nameOf(seat),
      next: nameOf(there[(there.indexOf(seat) + 1) % there.length]),
    };
    const open = 'open' in view.phase ? view.phase.open : [];
    switch (special) {
      case 'bomb':
        return t(found.some(({ finder }) => finder === seat) ? 'bomb.now' : 'bomb.nothing', values);
      case 'joker':
        return t(
          open.some((index) => !specialOf(view.cards[index]?.face)) ? 'joker.now' : 'joker.alone',
          values,
        );
      case 'steal':
        return t(
          found.some(({ finder }) => finder !== seat) ? 'steal.now' : 'steal.nothing',
          values,
        );
      default:
        return t(`${special}.now`, values);
    }
  };
};

const useTelling: GameUi['useTelling'] = () => {
  const t = useTranslations('mnemo');
  const movement = useMovement();
  const work = useWork();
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
          note: player.misses
            ? t('misses')
            : isMany
              ? t('roundsWon', { wins: player.wins })
              : undefined,
          active: player.seat === seat,
          faded: player.gone,
        },
      ]),
    );
    const told = { standings, who: seat, until: null };
    switch (phase.kind) {
      case 'turn': {
        const isMine = mine.includes(phase.seat);
        const pictures = phase.open.filter((index) => !specialOf(view.cards[index]?.face));
        const opened = pictures.length;
        const hasJoker = opened < phase.open.length;
        // With mixed groups, nobody knows how many to look for until a card says so.
        const size = group === 'mixed' ? view.cards[pictures[0] ?? -1]?.size : group;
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
          hint: hasJoker ? t('hint.joker') : isMine ? mineHint : theirHint,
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
      case 'special': {
        const special = specialOf(view.cards[phase.card]?.face) ?? 'bomb';
        return {
          ...told,
          headline: t('special.title', { special: t(`special.${special}.name`) }),
          hint: work({ view, players }, special, phase.seat),
        };
      }
      case 'peek':
      case 'steal': {
        const isMine = mine.includes(phase.seat);
        const more = phase.kind === 'peek' && phase.chosen.length > 0;
        return {
          ...told,
          headline: t(isMine ? 'turn.mine' : 'turn.theirs', { name: nameOf(phase.seat) }),
          hint: t(
            phase.kind === 'steal'
              ? `steal.${isMine ? 'mine' : 'theirs'}`
              : `peek.${isMine ? (more ? 'more' : 'mine') : 'theirs'}`,
          ),
          until: phase.until,
        };
      }
      case 'peeking': {
        const isMine = mine.includes(phase.seat);
        const isShared = mine.length > 1;
        const name = nameOf(phase.seat);
        return {
          ...told,
          headline: isMine
            ? t(isShared ? 'peek.onlyYou' : 'peek.look', { name })
            : t('peek.looking', { name }),
          hint: isMine
            ? t(isShared ? 'peek.hold' : 'peek.quick')
            : t('peek.where', {
                places: new Intl.ListFormat(locale).format(
                  phase.chosen.map((index) => placeName(index, view.columns)),
                ),
              }),
        };
      }
      case 'ready':
        return {
          ...told,
          headline: t('rush.ready'),
          hint: t('rush.how'),
          until: phase.until,
        };
      case 'rush': {
        const me = view.players.find(({ seat, gone }) => !gone && mine.includes(seat))?.seat;
        if (me === undefined) {
          return { ...told, headline: t('rush.title'), hint: t('rush.how') };
        }
        const opened = phase.tries.find((each) => each.seat === me)?.open ?? [];
        const size = view.cards[opened[0] ?? -1]?.size ?? 0;
        const next =
          size === 2 ? t('hint.pair') : t('hint.more', { open: opened.length, group: size });
        return isStopped(phase.tries, me)
          ? { ...told, who: me, headline: t('rush.stopped'), hint: t('rush.wait') }
          : {
              ...told,
              who: me,
              headline: t('rush.title'),
              hint: opened.length === 0 ? t('rush.first') : next,
            };
      }
      case 'shuffling':
        return { ...told, headline: t('shuffling.title'), hint: t('shuffling.text') };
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
  const work = useWork();
  const locale = useLocale();
  return (happened, props): Said => {
    const event = happened as MnemoEvent;
    const { view, players, mine } = props as Mnemo;
    const nameOf = (seat: string): string => players.find(({ id }) => id === seat)?.name ?? '';
    const pictureOf = (face: string | null | undefined): string =>
      decks[view.deck as DeckId].pictures.find(({ id }) => id === face)?.name[locale] ?? '';
    const seenAs = (face: string | null | undefined): string => {
      const special = specialOf(face);
      return special ? t(`special.${special}.name`) : pictureOf(face);
    };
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
      case 'go':
        return { text: t('rush.title'), tune: 'yourTurn' };
      case 'missed':
        // Where everyone plays at once, each hears of their own.
        return view.phase.kind === 'rush' && mine.length > 0 && !mine.includes(event.seat)
          ? {}
          : { text: t('said.missed'), tune: 'missed' };
      case 'moving':
        return { text: movement(event.move, view.columns), tune: 'moving' };
      case 'special':
        return {
          text: t('said.special', {
            place: placeName(event.card, view.columns),
            special: t(`special.${event.special}.name`),
            text: work({ view, players }, event.special, event.seat),
          }),
          tune: event.special === 'bomb' ? 'bomb' : 'special',
        };
      case 'peeking':
        return {
          // On a phone of one's own, what they see is said too: to nobody else.
          text:
            mine.includes(event.seat) && mine.length === 1
              ? event.cards
                  .map((card) =>
                    t('said.turnedOver', {
                      place: placeName(card, view.columns),
                      picture: seenAs(view.cards[card]?.face),
                    }),
                  )
                  .join(' ')
              : t('peek.looking', { name: nameOf(event.seat) }),
        };
      case 'lost':
        return { text: t('said.lost', { name: nameOf(event.seat) }) };
      case 'stolen':
        return {
          text: t('said.stolen', {
            name: nameOf(event.seat),
            picture: pictureOf(view.cards[event.cards[0] ?? 0]?.face),
            from: nameOf(event.from),
          }),
          tune: 'found',
        };
      case 'skipped':
        return { text: t('said.skipped', { name: nameOf(event.seat) }) };
      case 'shuffling':
        return { text: t('shuffling.text'), tune: 'moving' };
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
