import type { MnemoView } from '@playtypus/games/mnemo/mnemo';

import { isStopped, openIn } from '@playtypus/games/mnemo/rush';
import { specialOf } from '@playtypus/games/mnemo/special';
import { type DeckId, decks } from '@playtypus/pictures/decks';
import { useLocale, useTranslations } from 'next-intl';
import { type CSSProperties, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { css, cx } from 'styled-system/css';

import { sheetOf, signSheetUrl } from '@/ui/sheets';

import type { MatchProps } from '../game-ui';

import { Card } from './Card';
import { placeName, step } from './places';
import { useMoving } from './useMoving';
import { usePeek } from './usePeek';

/** A special card that has done what it does: from then on it's only in the way. */
const isUsed = ({ cards, phase }: MnemoView, index: number): boolean =>
  cards[index]?.finder !== null &&
  specialOf(cards[index]?.face) !== null &&
  !(phase.kind === 'special' && phase.card === index);

/** Whether that's one of the cards `seat` can choose now, whatever for. */
const canChoose = ({ cards, phase }: MnemoView, seat: string | null, index: number): boolean => {
  const card = cards[index];
  if (!card || seat === null) {
    return false;
  }
  switch (phase.kind) {
    case 'turn':
    case 'rush':
      return card.face === null;
    case 'peek':
      return card.face === null && !phase.chosen.includes(index);
    case 'steal':
      return card.finder !== null && card.finder !== seat && specialOf(card.face) === null;
    default:
      return false;
  }
};

/** In real time, who turned over a card that nobody has found yet. */
const openerOf = ({ phase }: MnemoView, index: number): string | null =>
  phase.kind === 'rush'
    ? (phase.tries.find(({ open }) => open.includes(index))?.seat ?? null)
    : null;

/** Whichever of this device's seats can do something now. */
const moverOf = ({ phase, players }: MnemoView, mine: readonly string[]): string | null => {
  if (phase.kind === 'rush') {
    const free = players.filter(({ seat, gone }) => !gone && !isStopped(phase.tries, seat));
    return free.find(({ seat }) => mine.includes(seat))?.seat ?? null;
  }
  return 'seat' in phase && mine.includes(phase.seat) ? phase.seat : null;
};

const useCardLabel = ({ view, players }: MatchProps<MnemoView>) => {
  const t = useTranslations('mnemo.card');
  const special = useTranslations('mnemo.special');
  const locale = useLocale();
  return (index: number, isVeiled: boolean): string => {
    const card = view.cards[index];
    const place = placeName(index, view.columns);
    if (!card || card.face === null || isVeiled) {
      return t('down', { place });
    }
    const what = specialOf(card.face);
    if (what) {
      return t(isUsed(view, index) ? 'used' : 'up', { place, picture: special(`${what}.name`) });
    }
    const picture =
      decks[view.deck as DeckId].pictures.find(({ id }) => id === card.face)?.name[locale] ?? '';
    const finder = players.find(({ id }) => id === card.finder);
    const opener = players.find(({ id }) => id === openerOf(view, index));
    if (finder) {
      return t('found', { place, picture, name: finder.name });
    }
    const up =
      view.group === 'mixed' && card.size !== null
        ? t('upOf', { place, picture, size: card.size })
        : t('up', { place, picture });
    return opener ? t('openBy', { card: up, name: opener.name }) : up;
  };
};

/** A card to look at: on its way, for whoever has asked for nothing to move too, or being chosen. */
const pointedOut = css({
  borderRadius: 'card',
  outline: '4px solid token(colors.strong)',
  outlineOffset: '1px',
});
// Once whatever was open has closed. The rules give it `MOVE_MS` in all.
const under = css({
  zIndex: '2',
  animation: 'glide 1.3s 0.55s ease-in-out forwards, dip 1.3s 0.55s ease-in-out',
});
const over = css({
  zIndex: '3',
  animation: 'glide 1.3s 0.55s ease-in-out forwards, lift 1.3s 0.55s ease-in-out',
});

/** All of them to the middle, and out again: nobody can tell which is which any more. */
const gathering = css({
  zIndex: '2',
  animation: 'gather 1.9s ease-in-out',
});

/** Between the cards, for them and for whatever goes from one place to another. */
const gap = { '--gap': 'clamp(4px, 1.3cqmin, 20px)' } as CSSProperties;

/** The cards: a grid that the arrows go round, with one stop for the tab key. */
export const Board = (props: MatchProps<MnemoView>) => {
  const { view, players, mine, act } = props;
  const t = useTranslations('mnemo');
  const label = useCardLabel(props);
  const moving = useMoving(view);
  const peek = usePeek(props);
  const board = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const { rows, columns, phase } = view;
  const sheet = sheetOf(view.deck);
  useEffect(() => {
    // Every picture before the first card turns over. The same sheet whatever the match has, so it gives nothing away.
    new Image().src = sheet;
    new Image().src = signSheetUrl;
  }, [sheet]);

  const seat = moverOf(view, mine);
  const open = phase.kind === 'rush' ? openIn(phase.tries) : 'open' in phase ? phase.open : [];
  const missed =
    phase.kind === 'rush'
      ? openIn(phase.tries.filter(({ until }) => until !== null))
      : phase.kind === 'miss'
        ? phase.open
        : [];
  /** They've missed, and everybody else goes on. */
  const hasToWait = phase.kind === 'rush' && mine.some((id) => isStopped(phase.tries, id));
  const chosen = 'chosen' in phase ? phase.chosen : [];
  /** To the middle of the board, if it's one of those that change places. */
  const toMiddle = (index: number): CSSProperties | null =>
    phase.kind === 'shuffling' && view.cards[index]?.face === null
      ? ({
          '--across': (columns - 1) / 2 - (index % columns),
          '--down': (rows - 1) / 2 - Math.floor(index / columns),
        } as CSSProperties)
      : null;

  const go = (event: KeyboardEvent, from: number): void => {
    const next = step(event.key, from, view);
    if (next !== null) {
      event.preventDefault();
      setAt(next);
      board.current?.querySelector<HTMLElement>(`[data-place="${next}"]`)?.focus();
    }
  };

  return (
    <div
      ref={board}
      role="grid"
      aria-label={t('board')}
      aria-rowcount={rows}
      aria-colcount={columns}
      style={{
        ...gap,
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        // Neither too wide nor too long for a card, in whatever room there is.
        width: `min(100cqw, ${(100 * columns) / rows}cqh * 1.02)`,
        height: `min(100cqh, ${(100 * rows) / columns}cqw * 1.42)`,
      }}
      className={css({
        display: 'grid',
        gap: 'var(--gap)',
        perspective: '1400px',
      })}
    >
      {Array.from({ length: rows }, (_row, row) => (
        <div key={row} role="row" className={css({ display: 'contents' })}>
          {view.cards.slice(row * columns, (row + 1) * columns).map((card, column) => {
            const index = row * columns + column;
            const isOpen =
              open.includes(index) || (phase.kind === 'special' && phase.card === index);
            const isSpecial = specialOf(card.face) !== null;
            const isVeiled = peek.isVeiled(index);
            const owner = isSpecial ? null : (players.find(({ id }) => id === card.finder) ?? null);
            const canTurn = canChoose(view, seat, index);
            const path = moving.styleOf(index);
            const gather = toMiddle(index);
            const holding = peek.hold(index);
            return (
              <div
                key={column}
                role="gridcell"
                style={path ?? gather ?? undefined}
                className={cx(
                  css({ minW: '0', minH: '0', containerType: 'size' }),
                  path && cx(pointedOut, moving.isOver(index) ? over : under),
                  gather && gathering,
                  (chosen.includes(index) || (phase.kind === 'steal' && canTurn)) && pointedOut,
                )}
              >
                <button
                  type="button"
                  data-place={index}
                  tabIndex={index === at ? 0 : -1}
                  aria-label={label(index, isVeiled)}
                  aria-disabled={!canTurn && !holding}
                  onFocus={() => {
                    setAt(index);
                  }}
                  onClick={() => {
                    if (canTurn && seat !== null) {
                      act(seat, { kind: 'turnOver', card: index });
                    }
                  }}
                  className={cx(
                    css({
                      position: 'relative',
                      display: 'block',
                      w: 'full',
                      h: 'full',
                      borderRadius: 'card',
                      transition: 'transform 0.2s, opacity 0.2s',
                      _focusVisible: { zIndex: '4' },
                    }),
                    canTurn
                      ? css({
                          _active: { transform: 'scale(0.93)' },
                          _hover: { transform: 'translateY(-2px)' },
                        })
                      : css({ cursor: 'default' }),
                    isOpen && css({ transform: 'scale(1.07) rotate(2deg)', zIndex: '3' }),
                    missed.includes(index) && css({ animation: 'shake 0.4s 0.4s' }),
                    hasToWait && !isOpen && css({ opacity: '0.55' }),
                    holding && css({ touchAction: 'none', userSelect: 'none', cursor: 'pointer' }),
                  )}
                  {...holding}
                  onKeyDown={(event) => {
                    holding?.onKeyDown?.(event);
                    go(event, index);
                  }}
                >
                  <Card
                    key={moving.cardIn(index)}
                    deck={view.deck}
                    face={isVeiled ? null : card.face}
                    dots={view.group === 'mixed' ? card.size : null}
                    owner={owner}
                    opener={players.find(({ id }) => id === openerOf(view, index)) ?? null}
                    isUsed={isUsed(view, index)}
                  />
                </button>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};
