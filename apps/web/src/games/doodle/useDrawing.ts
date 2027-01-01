import type { DoodleMove, Stroke } from '@playtypus/games/doodle/doodle';

import { useCallback, useEffect, useRef, useState } from 'react';

import { follow } from './line';
import { afterSending, nextToSend, pauseWith } from './send';

export interface Brush {
  readonly colour: number;
  readonly thick: boolean;
}

/**
 * What's being drawn on this device: it's seen here at once, and told to the server little by little. If the
 * connection is lost, what's missing is told when it's back.
 */
export const useDrawing = (
  /** What the server has. When the page opens, it's where it goes on from. */
  strokes: readonly Stroke[],
  send: (move: DoodleMove) => Promise<string | null>,
) => {
  const [mine, setMine] = useState(strokes);
  const [isFull, setFull] = useState(false);
  const latest = useRef({ mine, strokes, send });
  useEffect(() => {
    latest.current = { mine, strokes, send };
  });
  useEffect(() => {
    let theirs = latest.current.strokes;
    let next: ReturnType<typeof setTimeout>;
    let isOver = false;
    // One at a time: until it's known what there is there, there's nothing to compare with.
    const tell = async (): Promise<void> => {
      const said = nextToSend(theirs, latest.current.mine);
      const refused = said && (await latest.current.send(said));
      if (said) {
        theirs = refused === null ? afterSending(theirs, said) : latest.current.strokes;
      }
      if (refused === 'noMoreInk') {
        setFull(true);
        setMine(theirs);
      }
      if (!isOver) {
        next = setTimeout(() => void tell(), pauseWith(theirs));
      }
    };
    next = setTimeout(() => void tell(), pauseWith(theirs));
    return () => {
      isOver = true;
      clearTimeout(next);
    };
  }, []);

  const begin = useCallback((brush: Brush, across: number, down: number) => {
    setMine((all) => [
      ...all,
      {
        // Never one that has been used, even if it was taken back.
        id: Math.max(Date.now() % 1_000_000_000, (all.at(-1)?.id ?? 0) + 1),
        ...brush,
        points: [...follow([], across, down)],
      },
    ]);
  }, []);
  const goOn = useCallback((across: number, down: number) => {
    setMine((all) => {
      const last = all.at(-1);
      const points = last && follow(last.points, across, down);
      return last && points && points !== last.points
        ? [...all.slice(0, -1), { ...last, points: [...points] }]
        : all;
    });
  }, []);
  const undo = useCallback(() => {
    setFull(false);
    setMine((all) => all.slice(0, -1));
  }, []);
  const clear = useCallback(() => {
    setFull(false);
    setMine([]);
  }, []);
  return { mine, isFull, begin, goOn, undo, clear };
};
