import type { DoodleMove, DoodleView } from '@playtypus/games/doodle/doodle';

import { deckWith } from '@playtypus/pictures/decks';
import { useTranslations } from 'next-intl';
import { type PropsWithChildren, type ReactNode, useEffect, useState } from 'react';
import { css } from 'styled-system/css';

import { useRoom } from '@/room/context';
import { useLook } from '@/themes/current';
import { clueSheetUrl, sheetOf } from '@/ui/sheets';

import type { MatchProps } from '../game-ui';

import { meIn } from '../me';
import { Answer, Choosing } from './Choosing';
import { Options } from './Options';
import { Drawn, Seen } from './Sheet';
import { Tools } from './Tools';
import { type Brush, useDrawing } from './useDrawing';

/** The sheet, as big as can be, and under it, or beside it, what goes with it. */
const Desk = ({ beside, children }: PropsWithChildren<{ beside: ReactNode }>) => (
  <div
    className={css({
      '--sheet': 'min(100cqw, 66cqh)',
      w: '100cqw',
      h: '100cqh',
      display: 'grid',
      justifyContent: 'center',
      justifyItems: 'center',
      gap: '2.5',
      gridTemplate: 'var(--sheet) minmax(0, 1fr) / minmax(0, 1fr)',
      '@container (min-aspect-ratio: 1/1)': {
        '--sheet': 'min(100cqh, 60cqw)',
        alignContent: 'center',
        gridTemplate: 'var(--sheet) / var(--sheet) minmax(0, 26rem)',
      },
    })}
  >
    <div className={css({ w: 'var(--sheet)' })}>{children}</div>
    <div
      className={css({
        w: 'full',
        minH: '0',
        maxW: '54rem',
        maxH: '24rem',
        '@container (min-aspect-ratio: 1/1)': { maxH: 'none' },
      })}
    >
      {beside}
    </div>
  </div>
);

const Mine = ({
  view,
  label,
  picture,
  seat,
}: {
  view: DoodleView;
  label: string;
  picture: string;
  seat: string;
}) => {
  const t = useTranslations('doodle');
  const { tryTo, tell } = useRoom();
  const [brush, setBrush] = useState<Brush>({ colour: 0, thick: false });
  const { mine, isFull, begin, goOn, undo, clear } = useDrawing(
    view.strokes,
    async (move: DoodleMove) => tryTo({ kind: 'move', seat, move }),
  );
  useEffect(() => {
    if (isFull) {
      tell(t('full'));
    }
  }, [isFull, tell, t]);
  return (
    <Desk
      beside={
        <Tools
          picture={picture}
          brush={brush}
          isBlank={mine.length === 0}
          onBrush={setBrush}
          onUndo={undo}
          onClear={clear}
        />
      }
    >
      <Drawn
        label={label}
        strokes={mine}
        onBegin={(across, down) => {
          begin(brush, across, down);
        }}
        onGoOn={goOn}
      />
    </Desk>
  );
};

/** Somebody draws, and the rest look and say what it is. */
export const Board = ({ view, players, mine, act }: MatchProps<DoodleView>) => {
  const t = useTranslations('doodle');
  const { Mark } = useLook();
  const { artist, offer, options, phase, picture, strokes, turn, wrong } = view;
  const [any] = options;
  useEffect(() => {
    // The others would be known by which one was asked for: it's the one for all these.
    const sheet = any === undefined ? undefined : deckWith(any)?.id;
    new Image().src = sheet === undefined ? clueSheetUrl : sheetOf(sheet);
  }, [any]);
  const me = meIn(view, mine);
  const player = players.find(({ id }) => id === artist);
  const label = t('sheet', { name: player?.name ?? '' });
  const isMine = me !== null && me === artist;

  if (phase.kind === 'choosing' && isMine) {
    return (
      <Choosing
        offer={offer}
        onChoose={(chosen) => {
          act(me, { kind: 'choose', picture: chosen });
        }}
        onPass={() => {
          act(me, { kind: 'pass' });
        }}
      />
    );
  }
  if (phase.kind === 'drawing' && isMine && picture !== null) {
    return <Mine key={turn} view={view} label={label} picture={picture} seat={me} />;
  }
  const own = view.players.find(({ seat }) => seat === me);
  const canGuess =
    phase.kind === 'drawing' && own !== undefined && own.got === null && own.tries > 0;
  const isWaiting = phase.kind === 'choosing' || (phase.kind === 'drawing' && !phase.begun);
  return (
    <Desk
      beside={
        options.length > 0 && (
          <Options
            options={options}
            wrong={wrong}
            right={picture}
            {...(canGuess && {
              onGuess: (guessed) => {
                act(own.seat, { kind: 'guess', picture: guessed, turn });
              },
            })}
          />
        )
      }
    >
      <Seen key={turn} label={label} strokes={strokes}>
        {isWaiting && player && (
          <span
            className={css({
              position: 'absolute',
              inset: '0',
              display: 'grid',
              placeItems: 'center',
            })}
          >
            <Mark
              avatar={player.avatar}
              className={css({ w: '40%', animation: 'bob 2.4s ease-in-out infinite' })}
            />
          </span>
        )}
        {phase.kind === 'told' && picture !== null && <Answer picture={picture} />}
      </Seen>
    </Desk>
  );
};
