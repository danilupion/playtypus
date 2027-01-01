import { type ButtonHTMLAttributes, useEffect, useState } from 'react';

import { holding } from '@/ui/holding';

/** How long it stays for whoever has no finger to hold it down with. */
const SHOWN_MS = 5_000;

/** Something that shows only while it's held down: others are looking at this screen too. */
export const useHold = (): {
  isHeld: boolean;
  /** Whether it has been held and let go. */
  wasHeld: boolean;
  hold: ButtonHTMLAttributes<HTMLButtonElement>;
} => {
  const [held, setHeld] = useState<'no' | 'down' | 'clicked'>('no');
  const [wasHeld, setWasHeld] = useState(false);
  const isHeld = held !== 'no';
  useEffect(() => {
    if (held !== 'clicked') {
      return;
    }
    const timer = setTimeout(() => {
      setHeld('no');
    }, SHOWN_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [held]);
  const show = (how: 'down' | 'clicked') => () => {
    setHeld(how);
    setWasHeld(true);
  };
  return {
    isHeld,
    wasHeld: wasHeld && !isHeld,
    hold: holding({
      press: show('down'),
      letGo: () => {
        setHeld('no');
      },
      click: show('clicked'),
    }),
  };
};
