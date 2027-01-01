import type { Stroke } from '@playtypus/games/doodle/doodle';

import { SHEET } from '@playtypus/games/doodle/doodle';
import { memo, type PointerEvent, type PropsWithChildren, useRef } from 'react';
import { css, cx } from 'styled-system/css';

import { colours, widthOf } from './colours';
import { pathOf } from './line';
import { useArriving } from './useArriving';

const Line = memo(({ stroke: { colour, thick, points } }: { stroke: Stroke }) => (
  <path
    d={pathOf(points)}
    fill="none"
    stroke={colours[colour]}
    strokeWidth={widthOf(thick)}
    strokeLinecap="round"
    strokeLinejoin="round"
  />
));
Line.displayName = 'Line';

const paper = css({
  position: 'relative',
  w: 'full',
  aspectRatio: '1',
  borderRadius: '24px',
  // Paper is white in every room: the colours are chosen for it.
  bg: '#fff',
  boxShadow: 'inset 0 0 0 3px token(colors.edge)',
  overflow: 'hidden',
});

const Lines = ({ strokes }: { strokes: readonly Stroke[] }) => (
  <svg
    viewBox={`0 0 ${SHEET} ${SHEET}`}
    aria-hidden="true"
    className={css({ display: 'block', w: 'full', h: 'full', pointerEvents: 'none' })}
  >
    {strokes.map((stroke) => (
      <Line key={stroke.id} stroke={stroke} />
    ))}
  </svg>
);

/** What somebody else is drawing, as it arrives. */
export const Seen = ({
  label,
  strokes,
  children,
}: PropsWithChildren<{ label: string; strokes: readonly Stroke[] }>) => {
  const shown = useArriving(strokes);
  return (
    <div className={paper}>
      <div role="img" aria-label={label} className={css({ w: 'full', h: 'full' })}>
        <Lines strokes={shown} />
      </div>
      {children}
    </div>
  );
};

/** Where one draws, with a finger or whatever they have. */
export const Drawn = ({
  label,
  strokes,
  onBegin,
  onGoOn,
}: {
  label: string;
  strokes: readonly Stroke[];
  onBegin: (across: number, down: number) => void;
  onGoOn: (across: number, down: number) => void;
}) => {
  const isDown = useRef(false);
  const where = (
    { clientX, clientY }: { clientX: number; clientY: number },
    sheet: Element,
  ): [number, number] => {
    const { left, top, width } = sheet.getBoundingClientRect();
    return [((clientX - left) / width) * SHEET, ((clientY - top) / width) * SHEET];
  };
  const lift = (): void => {
    isDown.current = false;
  };
  return (
    <div
      role="img"
      aria-label={label}
      data-sheet=""
      className={cx(paper, css({ touchAction: 'none', cursor: 'crosshair', userSelect: 'none' }))}
      onPointerDown={(event) => {
        // The first finger, or the hand that holds the phone would draw too.
        if (event.isPrimary && event.button === 0) {
          event.currentTarget.setPointerCapture(event.pointerId);
          isDown.current = true;
          onBegin(...where(event, event.currentTarget));
        }
      }}
      onPointerMove={(event: PointerEvent<HTMLDivElement>) => {
        if (isDown.current && event.isPrimary) {
          // A quick hand does more between two frames than the last place says.
          const between = event.nativeEvent.getCoalescedEvents();
          for (const each of between.length > 0 ? between : [event.nativeEvent]) {
            onGoOn(...where(each, event.currentTarget));
          }
        }
      }}
      onPointerUp={lift}
      onPointerCancel={lift}
    >
      <Lines strokes={strokes} />
    </div>
  );
};
