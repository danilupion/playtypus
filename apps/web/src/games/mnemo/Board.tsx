import type { MnemoView } from '@playtypus/games/mnemo/mnemo';

import { type DeckId, decks } from '@playtypus/pictures/decks';
import { useLocale, useTranslations } from 'next-intl';
import { type CSSProperties, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { css, cx } from 'styled-system/css';

import { sheetOf } from '@/ui/sheets';

import type { MatchProps } from '../game-ui';

import { Card } from './Card';
import { placeName, step } from './places';
import { useMoving } from './useMoving';

const useCardLabel = ({ view, players }: MatchProps<MnemoView>) => {
  const t = useTranslations('mnemo.card');
  const locale = useLocale();
  return (index: number): string => {
    const card = view.cards[index];
    const place = placeName(index, view.columns);
    if (!card || card.face === null) {
      return t('down', { place });
    }
    const picture =
      decks[view.deck as DeckId].pictures.find(({ id }) => id === card.face)?.name[locale] ?? '';
    const finder = players.find(({ id }) => id === card.finder);
    if (finder) {
      return t('found', { place, picture, name: finder.name });
    }
    return view.group === 'mixed' && card.size !== null
      ? t('upOf', { place, picture, size: card.size })
      : t('up', { place, picture });
  };
};

/** A card on its way: it's pointed out too, for whoever has asked for nothing to move. */
const onItsWay = css({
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

/** Between the cards, for them and for whatever goes from one place to another. */
const gap = { '--gap': 'clamp(4px, 1.3cqmin, 20px)' } as CSSProperties;

/** The cards: a grid that the arrows go round, with one stop for the tab key. */
export const Board = (props: MatchProps<MnemoView>) => {
  const { view, players, mine, act } = props;
  const t = useTranslations('mnemo');
  const label = useCardLabel(props);
  const moving = useMoving(view);
  const board = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const { rows, columns, phase } = view;
  const sheet = sheetOf(view.deck);
  useEffect(() => {
    // Every picture before the first card turns over. The same sheet whatever the match has, so it gives nothing away.
    new Image().src = sheet;
  }, [sheet]);

  const turn = phase.kind === 'turn' && mine.includes(phase.seat) ? phase.seat : null;
  const open = 'open' in phase ? phase.open : [];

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
            const isOpen = open.includes(index);
            const owner = players.find(({ id }) => id === card.finder) ?? null;
            const canTurn = turn !== null && card.face === null;
            const path = moving.styleOf(index);
            return (
              <div
                key={column}
                role="gridcell"
                style={path ?? undefined}
                className={cx(
                  css({ minW: '0', minH: '0', containerType: 'size' }),
                  path && cx(onItsWay, moving.isOver(index) ? over : under),
                )}
              >
                <button
                  type="button"
                  data-place={index}
                  tabIndex={index === at ? 0 : -1}
                  aria-label={label(index)}
                  aria-disabled={!canTurn}
                  onFocus={() => {
                    setAt(index);
                  }}
                  onKeyDown={(event) => {
                    go(event, index);
                  }}
                  onClick={() => {
                    if (canTurn) {
                      act(turn, { kind: 'turnOver', card: index });
                    }
                  }}
                  className={cx(
                    css({
                      position: 'relative',
                      display: 'block',
                      w: 'full',
                      h: 'full',
                      borderRadius: 'card',
                      transition: 'transform 0.2s',
                      _focusVisible: { zIndex: '4' },
                    }),
                    canTurn
                      ? css({
                          _active: { transform: 'scale(0.93)' },
                          _hover: { transform: 'translateY(-2px)' },
                        })
                      : css({ cursor: 'default' }),
                    isOpen && css({ transform: 'scale(1.07) rotate(2deg)', zIndex: '3' }),
                    isOpen && phase.kind === 'miss' && css({ animation: 'shake 0.4s 0.4s' }),
                  )}
                >
                  <Card
                    key={moving.cardIn(index)}
                    deck={view.deck}
                    face={card.face}
                    dots={view.group === 'mixed' ? card.size : null}
                    owner={owner}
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
