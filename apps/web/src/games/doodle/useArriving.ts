import type { Stroke } from '@playtypus/games/doodle/doodle';

import { useEffect, useRef, useState } from 'react';

/** What arrives all at once is drawn in about as long as it took to draw. */
const WITHIN_MS = 250;

const count = (strokes: readonly Stroke[]): number =>
  strokes.reduce((sum, { points }) => sum + points.length / 2, 0);

/** The first so many points of a drawing. */
const firstOf = (strokes: readonly Stroke[], many: number): readonly Stroke[] => {
  let left = many;
  return strokes.flatMap((stroke) => {
    const points = stroke.points.slice(0, Math.max(0, left) * 2);
    left -= stroke.points.length / 2;
    return points.length === 0
      ? []
      : [points.length < stroke.points.length ? { ...stroke, points } : stroke];
  });
};

/** A drawing that somebody else is making, as if their hand were seen. What there was when the page opened is there. */
export const useArriving = (strokes: readonly Stroke[]): readonly Stroke[] => {
  const all = count(strokes);
  const [shown, setShown] = useState(all);
  const now = useRef(all);
  useEffect(() => {
    let frame = 0;
    // What's been taken back goes at once.
    const from = Math.min(now.current, all);
    let began: number | null = null;
    const step = (time: number): void => {
      began ??= time;
      const share = Math.min(1, (time - began) / WITHIN_MS);
      now.current = from + Math.round((all - from) * share);
      setShown(now.current);
      if (share < 1) {
        frame = requestAnimationFrame(step);
      }
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [all]);
  return shown >= all ? strokes : firstOf(strokes, shown);
};
