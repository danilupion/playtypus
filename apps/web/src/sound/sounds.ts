'use client';

import { useSyncExternalStore } from 'react';

/** Made as they're played, so there's nothing to download: each is a few notes [Hz, when, how long], in seconds. */
const tunes = {
  turnOver: {
    wave: 'triangle',
    volume: 0.12,
    notes: [
      [520, 0, 0.06],
      [700, 0.04, 0.06],
    ],
  },
  found: {
    wave: 'triangle',
    volume: 0.2,
    notes: [
      [660, 0.3, 0.12],
      [880, 0.4, 0.22],
    ],
  },
  missed: {
    wave: 'sine',
    volume: 0.2,
    notes: [
      [260, 0.35, 0.14],
      [200, 0.47, 0.22],
    ],
  },
  // The same two, at once: nothing has to turn over first.
  got: {
    wave: 'triangle',
    volume: 0.2,
    notes: [
      [660, 0, 0.07],
      [990, 0.06, 0.07],
      [1320, 0.12, 0.2],
    ],
  },
  wrong: {
    wave: 'sine',
    volume: 0.2,
    notes: [
      [260, 0, 0.12],
      [200, 0.1, 0.22],
    ],
  },
  moving: {
    wave: 'sine',
    volume: 0.12,
    notes: [
      [300, 0.55, 0.3],
      [360, 0.85, 0.3],
      [300, 1.15, 0.3],
      [360, 1.45, 0.35],
    ],
  },
  special: {
    wave: 'triangle',
    volume: 0.16,
    notes: [
      [520, 0.2, 0.1],
      [660, 0.3, 0.1],
      [780, 0.4, 0.1],
      [1040, 0.5, 0.3],
    ],
  },
  bomb: {
    wave: 'square',
    volume: 0.12,
    notes: [
      [180, 0.3, 0.12],
      [120, 0.42, 0.16],
      [70, 0.58, 0.5],
    ],
  },
  leak: {
    wave: 'sawtooth',
    volume: 0.06,
    notes: [
      [520, 0, 0.14],
      [390, 0.16, 0.14],
      [520, 0.32, 0.14],
    ],
  },
  yourTurn: {
    wave: 'sine',
    volume: 0.18,
    notes: [
      [780, 0, 0.1],
      [1040, 0.1, 0.18],
    ],
  },
  nudge: {
    wave: 'square',
    volume: 0.07,
    notes: [
      [880, 0, 0.08],
      [880, 0.14, 0.08],
      [880, 0.28, 0.12],
    ],
  },
  react: {
    wave: 'sine',
    volume: 0.1,
    notes: [
      [900, 0, 0.05],
      [1300, 0.05, 0.07],
    ],
  },
  reveal: {
    wave: 'triangle',
    volume: 0.2,
    notes: [
      [330, 0, 0.09],
      [440, 0.09, 0.09],
      [660, 0.18, 0.2],
    ],
  },
  out: {
    wave: 'sine',
    volume: 0.18,
    notes: [
      [440, 0.1, 0.12],
      [330, 0.22, 0.12],
      [220, 0.34, 0.3],
    ],
  },
  win: {
    wave: 'triangle',
    volume: 0.22,
    notes: [
      [523, 0, 0.13],
      [659, 0.12, 0.13],
      [784, 0.24, 0.13],
      [1047, 0.36, 0.45],
    ],
  },
} as const satisfies Record<
  string,
  { wave: OscillatorType; volume: number; notes: readonly (readonly [number, number, number])[] }
>;
export type Tune = keyof typeof tunes;

const KEY = 'muted';
let context: AudioContext | null = null;
let muted: boolean | null = null;
const listeners = new Set<() => void>();

const isMuted = (): boolean => {
  if (muted === null) {
    try {
      muted = localStorage.getItem(KEY) === 'yes';
    } catch {
      // No storage, in some private windows: it's only not remembered.
      muted = false;
    }
  }
  return muted;
};

export const setMuted = (value: boolean): void => {
  muted = value;
  try {
    localStorage.setItem(KEY, value ? 'yes' : 'no');
  } catch {
    // The same.
  }
  for (const listener of listeners) {
    listener();
  }
};

export const useMuted = (): boolean =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    isMuted,
    () => false,
  );

/** Browsers let a page sound only once it's been touched: this is for the first touch. */
export const wakeSounds = (): void => {
  context ??= new AudioContext();
  if (context.state === 'suspended') {
    context.resume().catch(() => undefined);
  }
};

export const play = (tune: Tune): void => {
  if (isMuted() || !context || context.state !== 'running') {
    return;
  }
  const { wave, volume, notes } = tunes[tune];
  const start = context.currentTime;
  for (const [pitch, after, length] of notes) {
    const oscillator = new OscillatorNode(context, { type: wave, frequency: pitch });
    const gain = new GainNode(context, { gain: 0 });
    // In and out softly: a note that starts at once clicks.
    gain.gain.setValueAtTime(0, start + after);
    gain.gain.linearRampToValueAtTime(volume, start + after + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + after + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start + after);
    oscillator.stop(start + after + length + 0.02);
  }
};
