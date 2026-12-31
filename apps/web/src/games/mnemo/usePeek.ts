import type { MnemoView } from '@playtypus/games/mnemo/mnemo';
import type { ButtonHTMLAttributes } from 'react';

import { LOOK_MS } from '@playtypus/games/mnemo/special';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import type { MatchProps } from '../game-ui';

/** Less than this isn't holding a finger down: they can try again. */
const TAP_MS = 400;

export interface Peek {
  /** Whether a card this device could show must stay face down: others are looking at this screen too. */
  readonly isVeiled: (index: number) => boolean;
  /** For the cards being peeked at, on a shared phone: they show while a finger, or a key, is down on one of them. */
  readonly hold: (index: number) => ButtonHTMLAttributes<HTMLButtonElement> | null;
}

/**
 * Peeking, for whoever's turn it is: three seconds. On a phone of one's own they begin at once; on a shared one, when
 * they hold a finger down, and they end when it's lifted. The rules only know that it's over when they're told.
 */
export const usePeek = ({ view, mine, act }: MatchProps<MnemoView>): Peek => {
  const { phase } = view;
  const peeker = phase.kind === 'peeking' && mine.includes(phase.seat) ? phase.seat : null;
  const isShared = mine.length > 1;
  const [isHeld, setHeld] = useState(false);
  /** Which card the finger is on, and since when. */
  const finger = useRef<{ on: number; since: number } | null>(null);
  if (peeker === null && isHeld) {
    setHeld(false);
  }

  const done = useEffectEvent(() => {
    if (peeker !== null) {
      act(peeker, { kind: 'seen' });
    }
  });
  const isLooking = peeker !== null && (!isShared || isHeld);
  useEffect(() => {
    if (!isLooking) {
      return;
    }
    const timer = setTimeout(() => {
      done();
    }, LOOK_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [isLooking]);

  const press = (on: number): void => {
    finger.current = { on, since: performance.now() };
    setHeld(true);
  };
  const release = (on: number): void => {
    // The other card loses the focus when this one is touched, and that isn't letting go.
    if (finger.current?.on !== on) {
      return;
    }
    const isTap = performance.now() - finger.current.since < TAP_MS;
    finger.current = null;
    setHeld(false);
    if (!isTap && peeker !== null) {
      act(peeker, { kind: 'seen' });
    }
  };
  const isPeeked = (index: number): boolean =>
    phase.kind === 'peeking' && phase.chosen.includes(index);

  return {
    isVeiled: (index) => isPeeked(index) && isShared && !isHeld,
    hold: (index) => {
      if (peeker === null || !isShared || !isPeeked(index)) {
        return null;
      }
      const letGo = (): void => {
        release(index);
      };
      return {
        onPointerDown: (event) => {
          // So that a finger that slips off the card is still holding it.
          event.currentTarget.setPointerCapture(event.pointerId);
          press(index);
        },
        onPointerUp: letGo,
        onPointerCancel: letGo,
        onKeyDown: (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            // A key that's held down says so over and over.
            if (!event.repeat) {
              press(index);
            }
          }
        },
        onKeyUp: (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            letGo();
          }
        },
        onBlur: letGo,
        // A screen reader's click has no finger to hold down: it shows them for as long as anybody gets.
        onClick: (event) => {
          if (event.detail === 0) {
            setHeld(true);
          }
        },
        onContextMenu: (event) => {
          event.preventDefault();
        },
      };
    },
  };
};
